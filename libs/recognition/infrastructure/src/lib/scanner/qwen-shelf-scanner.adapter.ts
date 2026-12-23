import { ShelfScanFailed } from '@pick-a-book/recognition-domain';
import type { DetectedBook, ShelfPhoto, ShelfScannerPort } from '@pick-a-book/recognition-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';
import { z } from 'zod';

import { DEFAULT_SCAN_TIMEOUT_MS, scanTimedOut, signalAfter } from './scan-deadline.js';
import { SHELF_SCAN_JSON_SCHEMA, SHELF_SCAN_PROMPT } from './shelf-scan-prompt.js';
import { toDetectedBooks } from './shelf-scan-response.js';

const DEFAULT_BASE_URL = 'https://openrouter.ai/api/v1';
// qwen2.5-vl-72b, not qwen3-vl-235b: the 235B was unusable on dense shelves in the bench —
// it returned 0 books on half the photos and truncated its JSON on others, where the 72B stays
// stable (issue #10). The 72B is the OCR-focused line; the 235B a general model with vision.
const DEFAULT_MODEL = 'qwen/qwen2.5-vl-72b-instruct';
// Enough head-room for a full dense shelf (~100 spines) so a legitimate long list is not cut
// off mid-JSON. It does not tame a runaway repetition — that still hits the cap and fails, which
// is the right outcome — it only stops truncating honest answers (issue #10).
const DEFAULT_MAX_TOKENS = 8192;

export interface QwenConfiguration {
  readonly apiKey: string;
  /** The exact catalogue reference is picked at bench time — it moves too fast to freeze. */
  readonly model?: string;
  /**
   * Any OpenAI-compatible endpoint. Pointing this at a local Ollama is how the prompt gets
   * iterated on for free; the numbers of the decision still come from the hosted model, which
   * is a different weight class from a quantised local one (issue #10).
   */
  readonly baseUrl?: string;
  /** Completion-token ceiling. Overridable, but the default already fits a full shelf. */
  readonly maxTokens?: number;
  /** How long the whole answer is waited for. */
  readonly timeoutMs?: number;
}

/** The slice of the chat-completions envelope this adapter depends on, and nothing more. */
const chatEnvelopeSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).nonempty(),
});

/**
 * Reads a shelf photo with Qwen3-VL through an OpenAI-compatible endpoint (ADR 0005).
 *
 * The second of the two adapters the V1 benches. OpenRouter rather than DashScope: the
 * latter wants an Alibaba Cloud account with identity verification even on its free tier —
 * a relationship with a new cloud provider to save a few cents a month (issue #10).
 *
 * Being an OpenAI-compatible client is the point, not an implementation detail: the same
 * class serves OpenRouter and a local Ollama, so trying another host is configuration.
 */
export class QwenShelfScannerAdapter implements ShelfScannerPort {
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly maxTokens: number;

  constructor(
    private readonly configuration: QwenConfiguration,
    private readonly transport: typeof globalThis.fetch = globalThis.fetch,
    private readonly timeout: (ms: number) => AbortSignal = signalAfter,
  ) {
    this.model = configuration.model ?? DEFAULT_MODEL;
    this.baseUrl = configuration.baseUrl ?? DEFAULT_BASE_URL;
    this.timeoutMs = configuration.timeoutMs ?? DEFAULT_SCAN_TIMEOUT_MS;
    this.maxTokens = configuration.maxTokens ?? DEFAULT_MAX_TOKENS;
  }

  async scan(photo: ShelfPhoto): Promise<Result<DetectedBook[], ShelfScanFailed>> {
    // One deadline for the whole exchange: the body is read under it too.
    const signal = this.timeout(this.timeoutMs);
    const posted = await this.post(photo, signal);
    if (!posted.ok) {
      return posted;
    }
    const json = await this.readJson(posted.value, signal);
    if (!json.ok) {
      return json;
    }

    const envelope = chatEnvelopeSchema.safeParse(json.value);
    if (!envelope.success) {
      return err(
        new ShelfScanFailed(`Qwen returned an unusable envelope (${envelope.error.message})`, {
          cause: envelope.error,
        }),
      );
    }

    return toDetectedBooks(envelope.data.choices[0].message.content);
  }

  private async post(
    photo: ShelfPhoto,
    signal: AbortSignal,
  ): Promise<Result<Response, ShelfScanFailed>> {
    const url = `${this.baseUrl}/chat/completions`;

    let response: Response;
    try {
      response = await this.transport(url, {
        method: 'POST',
        signal,
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.configuration.apiKey}`,
        },
        body: JSON.stringify(this.requestBody(photo)),
      });
    } catch (cause) {
      if (signal.aborted) {
        return err(scanTimedOut('Qwen', this.timeoutMs, cause));
      }
      return err(new ShelfScanFailed(`Qwen is unreachable (${describe(cause)})`, { cause }));
    }

    if (!response.ok) {
      return err(
        new ShelfScanFailed(`Qwen answered ${response.status} (${await readText(response)})`),
      );
    }

    return ok(response);
  }

  private async readJson(
    response: Response,
    signal: AbortSignal,
  ): Promise<Result<unknown, ShelfScanFailed>> {
    try {
      return ok(await response.json());
    } catch (cause) {
      if (signal.aborted) {
        return err(scanTimedOut('Qwen', this.timeoutMs, cause));
      }
      return err(new ShelfScanFailed(`Qwen did not answer JSON (${describe(cause)})`, { cause }));
    }
  }

  private requestBody(photo: ShelfPhoto): object {
    const dataUrl = `data:${photo.mediaType};base64,${Buffer.from(photo.bytes).toString('base64')}`;

    return {
      model: this.model,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: SHELF_SCAN_PROMPT },
            { type: 'image_url', image_url: { url: dataUrl } },
          ],
        },
      ],
      // Schema-constrained decoding, the OpenAI-compatible way: the same contract Gemini
      // decodes against (`SHELF_SCAN_JSON_SCHEMA`), held over the model's grammar. Plain
      // `json_object` let dense shelves truncate the JSON and emit empty author/title fields
      // (issue #10) — constraining decoding to the schema removes that failure mode. The
      // answer is still validated downstream.
      //
      // `strict: false` on purpose: OpenAI strict mode demands every property sit in the
      // schema's `required`, which would force `author` back to mandatory — the opposite of
      // the 2026-09-04 amendment. The schema still pins the shape (what tamed the runaway),
      // it just no longer forbids an optional field.
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'shelf_scan', strict: false, schema: SHELF_SCAN_JSON_SCHEMA },
      },
      max_tokens: this.maxTokens,
      temperature: 0,
    };
  }
}

/** Best effort: the body is only used to make the failure message legible. */
async function readText(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, 200);
  } catch {
    return 'body unavailable';
  }
}

function describe(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}
