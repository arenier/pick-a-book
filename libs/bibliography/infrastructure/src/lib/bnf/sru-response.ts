import {
  CatalogRecord,
  CatalogUnavailable,
  type CatalogFormat,
  type CatalogQuery,
  type CatalogRecordFields,
  type AuthorRole,
  type RecordContext,
} from '@pick-a-book/bibliography-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';
import { XMLParser } from 'fast-xml-parser';
import { z } from 'zod';

/** The elements that may repeat: read as arrays even when the answer holds one. */
const REPEATED = new Set([
  'record',
  'datafield',
  'subfield',
  'title',
  'creator',
  'contributor',
  'publisher',
  'description',
]);

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  isArray: (name) => REPEATED.has(name),
});

// Narrow schemas: only what the adapter reads (adapters.md). Anything else is ignored.
const subfield = z.object({ code: z.string(), '#text': z.string().optional() });
const datafield = z.object({ tag: z.string(), subfield: z.array(subfield).default([]) });
const marcRecord = z.object({ id: z.string(), datafield: z.array(datafield).default([]) });
/** A bare text, or one marked with its language: a multilingual record writes `xml:lang`. */
const dublinCoreText = z.union([
  z.string(),
  z.object({ '#text': z.string().default('') }).transform((marked) => marked['#text']),
]);
const texts = z.array(dublinCoreText).default([]);
const dublinCore = z.object({
  title: texts,
  creator: texts,
  contributor: texts,
  publisher: texts,
  description: texts,
});

const sruResponse = <Data extends z.ZodType>(data: Data) =>
  z.object({
    searchRetrieveResponse: z.object({
      numberOfRecords: z.string().regex(/^\d+$/u).transform(Number),
      // A refused request answers 200 with zero records and this block: no proof of an absence.
      diagnostics: z.never().optional(),
      records: z
        .union([
          z.literal(''),
          z.object({
            record: z.array(z.object({ recordIdentifier: z.string(), recordData: data })),
          }),
        ])
        .optional(),
    }),
  });

const unimarcResponse = sruResponse(z.object({ record: z.tuple([marcRecord]) }));
const dublinCoreResponse = sruResponse(z.object({ dc: dublinCore }));

type MarcRecord = z.infer<typeof marcRecord>;
type DublinCore = z.infer<typeof dublinCore>;

/** Each record as the answer wrote it, kept with the attempt (research.md §8). */
const RAW_RECORD = {
  full: /<mxc:record\b[\s\S]*?<\/mxc:record>/gu,
  light: /<oai_dc:dc\b[\s\S]*?<\/oai_dc:dc>/gu,
} as const satisfies Record<CatalogFormat, RegExp>;

const invalid = () => err(new CatalogUnavailable('invalid_response'));

/**
 * The records of an SRU answer, in UNIMARC (`full`) or Dublin Core (`light`). All or nothing: an
 * answer that does not parse, or one record the domain refuses, makes the whole page
 * `invalid_response` — keeping the rest would deliver a truncated page as if it were whole. So does
 * a page short of the records it announces: read as an empty one, it would prove an absence.
 */
export function readSearchResponse(
  xml: string,
  { format, maxRecords }: Pick<CatalogQuery, 'format' | 'maxRecords'>,
): Result<CatalogRecord[], CatalogUnavailable> {
  const fields =
    format === 'full' ? unimarcFields(xml, maxRecords) : dublinCoreFields(xml, maxRecords);
  if (fields === undefined) {
    return invalid();
  }
  const raws = [...xml.matchAll(RAW_RECORD[format])].map((match) => match[0]);
  if (raws.length !== fields.length) {
    return invalid();
  }

  const records: CatalogRecord[] = [];
  for (const [index, read] of fields.entries()) {
    const record = CatalogRecord.of({ ...read, raw: raws[index] ?? '' });
    if (!record.ok) {
      return invalid();
    }
    records.push(record.value);
  }
  return ok(records);
}

/** The rejected forms (4xx zones) of the one authority record an answer holds, if any. */
export function readAuthorityResponse(xml: string): Result<string[], CatalogUnavailable> {
  const parsed = unimarcResponse.safeParse(parsedXml(xml));
  if (!parsed.success) {
    return invalid();
  }
  const found = wholePageOf(parsed.data, 1);
  if (found === undefined) {
    return invalid();
  }
  const records = found.map(({ recordData }) => recordData.record[0]);
  return ok(
    records.flatMap((record) =>
      record.datafield
        .filter((field) => field.tag.startsWith('4'))
        .flatMap((field) => nameOf(field.subfield) ?? []),
    ),
  );
}

type Read = Omit<CatalogRecordFields, 'raw'>;

function unimarcFields(xml: string, maxRecords: number): Read[] | undefined {
  const parsed = unimarcResponse.safeParse(parsedXml(xml));
  if (!parsed.success) {
    return undefined;
  }
  return wholePageOf(parsed.data, maxRecords)?.map(({ recordData }) =>
    fromUnimarc(recordData.record[0]),
  );
}

function dublinCoreFields(xml: string, maxRecords: number): Read[] | undefined {
  const parsed = dublinCoreResponse.safeParse(parsedXml(xml));
  if (!parsed.success) {
    return undefined;
  }
  return wholePageOf(parsed.data, maxRecords)?.map(({ recordIdentifier, recordData }) =>
    fromDublinCore(recordIdentifier, recordData.dc),
  );
}

function parsedXml(xml: string): unknown {
  try {
    const parsed: unknown = parser.parse(xml);
    return parsed;
  } catch {
    // Not XML: the schema refuses `undefined` like any answer off the contract.
    return undefined;
  }
}

/** The records of a page, or `undefined` when it holds fewer or more than its count calls for. */
function wholePageOf<Item>(
  response: {
    searchRetrieveResponse: {
      numberOfRecords: number;
      records?: '' | { record: Item[] } | undefined;
    };
  },
  maxRecords: number,
): Item[] | undefined {
  const { numberOfRecords, records } = response.searchRetrieveResponse;
  const held = records === undefined || records === '' ? [] : records.record;
  return held.length === Math.min(numberOfRecords, maxRecords) ? held : undefined;
}

/** The authors' zones: 700 and 701 name the main authors, 702 the others (UNIMARC). */
const AUTHOR_ROLES = { '700': 'main', '701': 'main', '702': 'secondary' } as const;

const isAuthorZone = (tag: string): tag is keyof typeof AUTHOR_ROLES => tag in AUTHOR_ROLES;

function fromUnimarc(record: MarcRecord): Read {
  const first = (tag: string, code: string) =>
    record.datafield
      .filter((field) => field.tag === tag)
      .flatMap((field) => field.subfield.filter((sub) => sub.code === code))
      .map((sub) => cleaned(sub['#text'] ?? ''))
      .find((value) => value.length > 0);

  const authors = record.datafield.flatMap((field) => {
    if (!isAuthorZone(field.tag)) {
      return [];
    }
    const name = nameOf(field.subfield);
    const authorityId = field.subfield.find((sub) => sub.code === '3')?.['#text'];
    return name === undefined ? [] : [{ name, role: AUTHOR_ROLES[field.tag], authorityId }];
  });

  return {
    id: record.id,
    title: first('200', 'a') ?? '',
    titleComplement: first('200', 'e'),
    authors,
    context: contextOf({
      // A volume of a series is linked in 461; some records name it in the title instead.
      series: first('461', 't') ?? first('200', 'i'),
      isSeriesFromTitle: first('461', 't') === undefined ? true : undefined,
      volume: integerIn(first('461', 'v') ?? first('200', 'h')),
      collection: first('225', 'a') ?? first('410', 't'),
      publisher: first('210', 'c') ?? first('214', 'c'),
    }),
    format: 'unimarc',
  };
}

/** « (2e éd.) », « ([Nouv. éd. augm.]) »: the author follows, with no « / » between them. */
const EDITION_MENTION = /\s+\([^()]*(?<!\p{L})[eé]d(?:it\p{L}+)?(?!\p{L})[^()]*\)/iu;

/**
 * A Dublin Core record, the few fields the author-only step reads over 100 records: the title
 * without its statement of responsibility, the creators as main authors.
 */
function fromDublinCore(id: string, record: DublinCore): Read {
  const statement = (record.title.at(0) ?? '').split(' / ').at(0) ?? '';
  const parts = (statement.split(EDITION_MENTION).at(0) ?? '').split(' : ');
  const title = parts.at(0) ?? '';
  const complement = parts.at(1);
  const author = (role: AuthorRole) => (named: string) => ({
    name: personOf(named),
    role,
  });
  const collection = record.description
    .find((description) => description.startsWith('Collection : '))
    ?.slice('Collection : '.length)
    .split(' ; ')[0];
  return {
    id,
    title: cleaned(title),
    titleComplement: complement === undefined ? undefined : cleaned(complement),
    authors: [
      ...record.creator.map(author('main')),
      ...record.contributor.map(author('secondary')),
    ],
    context: contextOf({
      collection,
      publisher: record.publisher.at(0)?.split(' (')[0],
    }),
    format: 'dublin-core',
  };
}

/** « Surname, First names » from the subfields $a and $b of a name zone. */
function nameOf(subfields: readonly z.infer<typeof subfield>[]): string | undefined {
  const part = (code: string) =>
    cleaned(subfields.find((sub) => sub.code === code)?.['#text'] ?? '');
  const surname = part('a');
  const forenames = part('b');
  if (surname.length === 0) {
    return undefined;
  }
  return forenames.length === 0 ? surname : `${surname}, ${forenames}`;
}

/**
 * « Saint-Exupéry, Antoine de (1900-1944). Auteur du texte » → « Saint-Exupéry, Antoine de ». The
 * role is a word: a capital alone is an initial, « Rowling, J. K. ».
 */
function personOf(statement: string): string {
  return cleaned(statement.split(' (')[0]?.split(/\.\s+\p{Lu}\p{Ll}/u)[0] ?? statement);
}

/** The catalogue marks the words its sort skips with control characters: never shown. */
function cleaned(text: string): string {
  return text.replaceAll(/[\u0088\u0089\u0098\u009C]/gu, '').trim();
}

function integerIn(text: string | undefined): number | undefined {
  const digits = text?.match(/\d+/u)?.[0];
  return digits === undefined ? undefined : Number(digits);
}

/** A context without the keys the record does not fill. */
function contextOf(read: {
  [Key in keyof RecordContext]: RecordContext[Key] | undefined;
}): RecordContext {
  const { series, isSeriesFromTitle, volume, collection, publisher } = read;
  return {
    ...(series === undefined ? {} : { series }),
    ...(series === undefined || isSeriesFromTitle === undefined ? {} : { isSeriesFromTitle }),
    ...(volume === undefined ? {} : { volume }),
    ...(collection === undefined ? {} : { collection }),
    ...(publisher === undefined ? {} : { publisher }),
  };
}
