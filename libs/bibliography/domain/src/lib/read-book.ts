import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';
import { romanValue } from './roman-numeral.js';

/** The same bound as recognition's `BookTitle`: a read title never exceeds it. */
const TITLE_MAX_LENGTH = 500;

/** Mentions in parentheses: a publisher, a collection, an edition code — or a volume. */
const PARENTHESISED = /\(([^)]*)\)/gu;

/** Where a read title splits into segments, a typographic dash included (research.md §5.1). */
const SEGMENT_SEPARATOR = /\s+[-–—:/]\s+|:\s+/u;

/**
 * Where a read author splits into names. The dash only when spaced: « D. Pennac - J. Ferrandez »
 * names two people, « Jean-Paul Sartre » one.
 */
const NAME_SEPARATOR = /\s+[-–—]\s+|\s*\/\s*|\s+et\s+|\s*&\s*|\s*,\s*/u;

/** « tome 3 », « T2 », « vol. 4 », « n° 5 ». */
const VOLUME_MARKER = /(?:^|\s)(?:tome|t\.?|vol\.?|volume|n°|no\.?)\s*(\d+)[.,]?(?=\s|$)/iu;

/** « tome IV », « T. II »: a word of its own, or « Ti Jean » would be a volume 1. */
const ROMAN_VOLUME_MARKER = /(?:^|\s)(?:tome|t|vol|volume)(?:\.\s*|\s+)([ivx]+)[.,]?(?=\s|$)/iu;

/** « 2e », « 3ème », « 1er » — at the end of a segment, where a volume is written. */
const VOLUME_ORDINAL = /(?:^|\s)(\d+)\s*(?:e|ᵉ|ème|eme|er|nd|nde)$/iu;

/** « Folio n° 822 »: beside a title that is only a number, the rank of a book in its collection. */
const COLLECTION_NUMBER = /(?:^|\s)(?:n°|no\.?)\s*\d/iu;

const LONE_NUMBER = /^\d+$/u;

/** What parentheses hold when it is a volume: « (2) », « (II) » — « (1495) » numbers a collection. */
const LONE_VOLUME = /^(?:\d{1,2}|[ivx]+)$/iu;

/** « Olivier Rameau 6 », « 1. Nathalie »: a volume written with no word that says so. */
const GUESSED_VOLUMES = [
  /^(?<rest>.*\S)\s+\/?(?<volume>\d{1,2})$/u,
  /^(?<volume>\d{1,2})\.\s+(?<rest>\S.*)$/u,
];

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
    /** Whether nothing says that the number is a volume: « Éternels 3 », but also « Charly 9 ». */
    readonly isVolumeGuessed: boolean,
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

    const { segments, volume, numberKept, isVolumeGuessed } = decomposeTitle(title);
    const names = author === undefined ? [] : author.split(NAME_SEPARATOR).filter(Boolean);

    return ok(new ReadBook(title, author, segments, volume, numberKept, isVolumeGuessed, names));
  }

  /** The title without its mentions, its segments joined: what a whole-title query asks for. */
  get titleWithoutMentions(): string {
    return this.segments.join(' ');
  }
}

interface TitleDecomposition extends TitleReading {
  readonly numberKept: TitleReading | undefined;
  readonly isVolumeGuessed: boolean;
}

function decomposeTitle(title: string): TitleDecomposition {
  const mentions = [...title.matchAll(PARENTHESISED)].map(([, inside = '']) => inside.trim());
  const volumeInParentheses = firstVolumeIn(mentions);
  const whole = withoutParentheses(title);

  const written = whole.split(SEGMENT_SEPARATOR).map((segment) => segment.trim());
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

  // A title that is nothing but a number (« 1984 ») is a title, not a volume of nothing. A volume
  // beside it stays one: « 1984 (tome 2) », but neither « 1984 (Folio n° 822) » nor « (14) ».
  if (segments.length === 0) {
    const beside = mentions.filter((inside) => inside !== whole && !COLLECTION_NUMBER.test(inside));
    return {
      segments: [whole],
      volume: firstVolumeIn(beside),
      numberKept: undefined,
      isVolumeGuessed: false,
    };
  }
  const volume = volumeInParentheses ?? volumeInTitle;
  if (volume === undefined) {
    return withGuessedVolume(segments);
  }
  return {
    segments,
    volume,
    numberKept:
      volumeInTitle === undefined ? undefined : { segments: written, volume: volumeInParentheses },
    isVolumeGuessed: false,
  };
}

/** The title without what its parentheses hold — or with it, when they hold the whole title. */
function withoutParentheses(title: string): string {
  const outside = spacesNormalised(title.replaceAll(PARENTHESISED, ' '));
  const everything = spacesNormalised(title.replaceAll(/[()]/gu, ' '));
  return outside || everything || title;
}

function firstVolumeIn(mentions: readonly string[]): number | undefined {
  return mentions.map((inside) => volumeInside(inside)).find((volume) => volume !== undefined);
}

/** The volume a mention in parentheses is, or holds. */
function volumeInside(inside: string): number | undefined {
  if (LONE_VOLUME.test(inside)) {
    return LONE_NUMBER.test(inside) ? Number(inside) : romanValue(inside);
  }
  return LONE_NUMBER.test(inside) ? undefined : volumeMention(inside)?.volume;
}

/**
 * The reading of a title that marks no volume: the first number a segment ends or opens with may
 * be one. Two digits at most: « Fahrenheit 451 » is no volume.
 */
function withGuessedVolume(written: readonly string[]): TitleDecomposition {
  for (const [index, segment] of written.entries()) {
    for (const pattern of GUESSED_VOLUMES) {
      const guessed = pattern.exec(segment)?.groups;
      if (guessed !== undefined) {
        return {
          segments: written.with(index, guessed['rest']),
          volume: Number(guessed['volume']),
          numberKept: { segments: written, volume: undefined },
          isVolumeGuessed: true,
        };
      }
    }
  }
  return { segments: written, volume: undefined, numberKept: undefined, isVolumeGuessed: false };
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
