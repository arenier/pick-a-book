import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';
import { romanValue } from './roman-numeral.js';

/** The same bound as recognition's `BookTitle`: a read title never exceeds it. */
const TITLE_MAX_LENGTH = 500;

/** Mentions in parentheses: a publisher, a collection, an edition code — or a volume. */
const PARENTHESISED = /\(([^)]*)\)/gu;

/** Where a read title splits into segments, a typographic dash included (research.md §5.1). */
const SEGMENT_SEPARATOR = /\s+[-–—:/]\s+/u;

/**
 * Where a read author splits into names. The dash only when spaced: « D. Pennac - J. Ferrandez »
 * names two people, « Jean-Paul Sartre » one.
 */
const NAME_SEPARATOR = /\s+[-–—]\s+|\s*\/\s*|\s+et\s+|\s*&\s*|\s*,\s*/u;

/** « tome 3 », « T2 », « vol. 4 », « n° 5 ». */
const VOLUME_MARKER = /(?:^|\s)(?:tome|t\.?|vol\.?|volume|n°|no\.?)\s*(\d+)(?=\s|$)/iu;

/** « tome IV », « T. II »: a word of its own, or « Ti Jean » would be a volume 1. */
const ROMAN_VOLUME_MARKER = /(?:^|\s)(?:tome|t|vol|volume)(?:\.\s*|\s+)([ivx]+)(?=\s|$)/iu;

/** « 2e », « 3ème », « 1er » — at the end of a segment, where a volume is written. */
const VOLUME_ORDINAL = /(?:^|\s)(\d+)\s*(?:e|ème|eme|er|nd|nde)$/iu;

const LONE_NUMBER = /^\d+$/u;

/** One way to read a title: the segments to find in a record, and the volume to compare. */
export interface TitleReading {
  readonly segments: readonly string[];
  readonly volume: number | undefined;
}

const spacesNormalised = (raw: string) => raw.trim().replaceAll(/\s+/gu, ' ');

/**
 * What recognition read off a spine, and its decomposition for the matching rule
 * (specs/003-bibliographic-reconciliation/research.md §5.1).
 *
 * The volume mention is extracted and kept, never thrown away: it is compared with the record's
 * number, and dropping it would point « Éternels (tome 3) » at volume 1.
 */
export class ReadBook {
  private constructor(
    /** The title as read, spaces normalised. */
    readonly title: string,
    /** The author as read, or `undefined` when none was read — never an empty string. */
    readonly author: string | undefined,
    /** The title without its mentions, split where a spine joins a series and a volume. */
    readonly segments: readonly string[],
    readonly volume: number | undefined,
    /**
     * The other reading of a title whose number may be its own, not a volume: « 2001 : l'odyssée de
     * l'espace », « Vol 714 pour Sydney ». `undefined` when the title mentions no number outside
     * parentheses.
     */
    readonly numberKept: TitleReading | undefined,
    /** One entry per person named in the author; empty when no author was read. */
    readonly names: readonly string[],
  ) {}

  static of(rawTitle: string, rawAuthor?: string): Result<ReadBook, InvalidValue> {
    const title = spacesNormalised(rawTitle);
    if (title.length === 0) {
      return err(new InvalidValue('ReadBook: the title read cannot be empty'));
    }
    if (title.length > TITLE_MAX_LENGTH) {
      return err(
        new InvalidValue(
          `ReadBook: title too long (${title.length} characters, ${TITLE_MAX_LENGTH} at most)`,
        ),
      );
    }

    const author = rawAuthor === undefined ? undefined : spacesNormalised(rawAuthor);
    if (author?.length === 0) {
      return err(new InvalidValue('ReadBook: an author read cannot be empty'));
    }

    const { segments, volume, numberKept } = decomposeTitle(title);
    const names = author === undefined ? [] : author.split(NAME_SEPARATOR).filter(Boolean);

    return ok(new ReadBook(title, author, segments, volume, numberKept, names));
  }

  /** The title without its mentions, its segments joined: what a whole-title query asks for. */
  get titleWithoutMentions(): string {
    return this.segments.join(' ');
  }
}

function decomposeTitle(
  title: string,
): TitleReading & { readonly numberKept: TitleReading | undefined } {
  let volumeInParentheses: number | undefined;
  for (const [, inside = ''] of title.matchAll(PARENTHESISED)) {
    volumeInParentheses ??= volumeMention(inside.trim())?.volume;
  }

  const written = spacesNormalised(title.replaceAll(PARENTHESISED, ' '))
    .split(SEGMENT_SEPARATOR)
    .map((segment) => segment.trim());
  const segments: string[] = [];
  let volumeInTitle: number | undefined;
  for (const segment of written) {
    const mention = volumeMention(segment);
    volumeInTitle ??= mention?.volume;
    const rest = mention === undefined ? segment : mention.rest;
    if (mention === undefined || rest.length > 0) {
      segments.push(rest);
    }
  }

  // A title that is nothing but a number (« 1984 ») is a title, not a volume of nothing.
  if (segments.length === 0) {
    return {
      segments: [spacesNormalised(title.replaceAll(PARENTHESISED, ' '))],
      volume: undefined,
      numberKept: undefined,
    };
  }
  return {
    segments,
    volume: volumeInParentheses ?? volumeInTitle,
    numberKept:
      volumeInTitle === undefined ? undefined : { segments: written, volume: volumeInParentheses },
  };
}

/** The volume a segment mentions, and what remains of the segment once the mention is out. */
function volumeMention(segment: string): { volume: number; rest: string } | undefined {
  if (LONE_NUMBER.test(segment)) {
    return { volume: Number(segment), rest: '' };
  }
  for (const pattern of [VOLUME_MARKER, ROMAN_VOLUME_MARKER, VOLUME_ORDINAL]) {
    const [mention, written = ''] = pattern.exec(segment) ?? [];
    const volume = LONE_NUMBER.test(written) ? Number(written) : romanValue(written);
    if (mention !== undefined && volume !== undefined) {
      return { volume, rest: spacesNormalised(segment.replace(mention, ' ')) };
    }
  }
  return undefined;
}
