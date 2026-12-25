import type { NodeEnvironment } from './environment';

/**
 * Provider selection (ADR 0005).
 *
 * The V1 builds two adapters and settles between them on real photos, so the provider is a
 * runtime choice rather than a hardcoded one. `stub` is the default outside production: it
 * calls nothing, and lets the API boot — and the frontend be worked on — without a key or a
 * bill. Production refuses it.
 *
 * Modelled as a discriminated union rather than a provider plus a bag of optional keys:
 * `stub` genuinely has no key, and the two real providers have exactly one each. A shape
 * that allows a provider without its key would push the check down to the adapter, which is
 * one request too late.
 */
export type ShelfScannerProvider = 'gemini' | 'qwen' | 'stub';

export type ShelfScannerConfiguration =
  | { readonly provider: 'stub' }
  | { readonly provider: 'gemini'; readonly apiKey: string }
  | { readonly provider: 'qwen'; readonly apiKey: string };

const SHELF_SCANNER_PROVIDERS: readonly ShelfScannerProvider[] = ['gemini', 'qwen', 'stub'];

/**
 * The environment variable each provider reads its key from.
 *
 * Qwen goes through OpenRouter rather than DashScope: DashScope requires an Alibaba Cloud
 * account with identity verification even on its free tier, which is a lot of relationship
 * for a few cents a month (issue #10).
 */
const PROVIDER_KEY_VARIABLES = {
  gemini: 'GEMINI_API_KEY',
  qwen: 'OPENROUTER_API_KEY',
} as const;

/**
 * The scanner to read the shelves with: required in production, `stub` when unset elsewhere. The
 * stub answers every photo with the same made-up books, which nothing on the screen tells from a
 * real reading: production refuses it rather than serving them.
 */
export function readShelfScanner(
  read: (name: string) => string | undefined,
  nodeEnv: NodeEnvironment,
  problems: string[],
): ShelfScannerConfiguration {
  const configured = read('SHELF_SCANNER_PROVIDER');
  if (configured === undefined && nodeEnv === 'production') {
    problems.push('SHELF_SCANNER_PROVIDER is required in production and is not set');
    // The fallback never escapes: a non-empty `problems` throws before the caller returns.
    return { provider: 'stub' };
  }

  const raw = configured ?? 'stub';
  if (!isShelfScannerProvider(raw)) {
    problems.push(
      `SHELF_SCANNER_PROVIDER is "${raw}" — expected one of ${SHELF_SCANNER_PROVIDERS.join(', ')}`,
    );
    // The fallback never escapes: a non-empty `problems` throws before the caller returns.
    return { provider: 'stub' };
  }

  if (raw === 'stub') {
    if (nodeEnv === 'production') {
      problems.push(
        'SHELF_SCANNER_PROVIDER must be "gemini" or "qwen" in production — it is "stub"',
      );
    }
    return { provider: 'stub' };
  }

  const variable = PROVIDER_KEY_VARIABLES[raw];
  const apiKey = read(variable);
  if (apiKey === undefined) {
    problems.push(`${variable} is required and is not set (SHELF_SCANNER_PROVIDER=${raw})`);
    return { provider: 'stub' };
  }

  return { provider: raw, apiKey };
}

function isShelfScannerProvider(value: string): value is ShelfScannerProvider {
  return SHELF_SCANNER_PROVIDERS.some((candidate) => candidate === value);
}
