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
export const marcRecord = z.object({ id: z.string(), datafield: z.array(datafield).default([]) });

export type MarcRecord = z.infer<typeof marcRecord>;
export type Subfield = z.infer<typeof subfield>;

export function parsedXml(xml: string): unknown {
  try {
    const parsed: unknown = parser.parse(xml);
    return parsed;
  } catch {
    // Not XML: the schema refuses `undefined` like any answer off the contract.
    return undefined;
  }
}

/** The catalogue marks the words its sort skips with control characters: never shown. */
export function cleaned(text: string): string {
  return text.replaceAll(/[\u0088\u0089\u0098\u009C]/gu, '').trim();
}

/** The texts of a subfield, in every zone of that tag, cleaned and never blank. */
export function valuesIn(record: MarcRecord, tag: string, code: string): string[] {
  return record.datafield
    .filter((field) => field.tag === tag)
    .flatMap((field) => field.subfield.filter((sub) => sub.code === code))
    .map((sub) => cleaned(sub['#text'] ?? ''))
    .filter((value) => value.length > 0);
}

/**
 * The record cut down to the first zone of `tag` that holds `code`: subfields that qualify each
 * other are read in one zone, never put together from two.
 */
export function firstZoneWith(record: MarcRecord, tag: string, code: string): MarcRecord {
  const zones = record.datafield.map((field) => ({ id: record.id, datafield: [field] }));
  return (
    zones.find((zone) => valuesIn(zone, tag, code).length > 0) ?? { id: record.id, datafield: [] }
  );
}

const keptRecord = z.object({ record: z.tuple([marcRecord]) });

/** One record as it was kept, out of the answer that held it; `undefined` when it does not parse. */
export function readKeptRecord(raw: string): MarcRecord | undefined {
  const parsed = keptRecord.safeParse(parsedXml(raw));
  return parsed.success ? parsed.data.record[0] : undefined;
}
