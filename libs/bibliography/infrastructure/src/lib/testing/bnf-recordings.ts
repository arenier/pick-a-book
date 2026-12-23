import { readFile } from 'node:fs/promises';

/**
 * The BnF responses recorded in `bnf/fixtures/`, by the URL that was asked (provenance in
 * `bnf/fixtures/README.md`). An adapter that builds another URL finds no recording.
 */
export const RECORDINGS = {
  'percy-title-and-author':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22Percy+Jackson+La+Mer+des+Monstres%22+and+bib.author+all+%22Rick+Riordan%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'percy-segment':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22La+Mer+des+Monstres%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'lunes-17':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%2217+lunes%22+and+bib.author+all+%22Kami+Garcia%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'lunes-18':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%2218+lunes%22+and+bib.author+all+%22Kami+Garcia%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  eternels:
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22%C3%89ternels%22+and+bib.author+all+%22Alyson+No%C3%ABl%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'aswany-title-and-author':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22L%27Immeuble+Yacoubian%22+and+bib.author+all+%22Alaa+El+Aswany%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'aswany-title-only':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22L%27Immeuble+Yacoubian%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'aswany-authority':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=aut.recordid+any+%2214623756%22&recordSchema=unimarcXchange&maximumRecords=1',
  pavots:
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22Le+Myst%C3%A8re+des+pavots+blancs%22+and+bib.author+all+%22Nancy+Springer%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'pennac-ferrandez':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22L%27%C5%92il+du+loup%22+and+bib.author+all+%22Pennac%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'exercices-de-style':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22Exercices+de+style%22+and+bib.author+all+%22Raymond+Queneau%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'misspelt-title-and-author':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22Le+Petit+Prinse%22+and+bib.author+all+%22Antoine+de+Saint-Exup%C3%A9ry%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'misspelt-author-only':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.author+all+%22Antoine+de+Saint-Exup%C3%A9ry%22+and+bib.doctype+any+%22a%22&recordSchema=dublincore&maximumRecords=100',
  'permuted-title-and-author':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22Les+Mis%C3%A9rables%22+and+bib.author+all+%22Gustave+Flaubert%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'permuted-title-only':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22Les+Mis%C3%A9rables%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'fabricated-title-and-author':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22Le+Jardin+des+horloges+muettes%22+and+bib.author+all+%22Claire+Vauthier%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'fabricated-title-only':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22Le+Jardin+des+horloges+muettes%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'peste-novel-and-manga':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22La+Peste%22+and+bib.author+all+%22Albert+Camus%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'odyssee-2001':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22l%27odyss%C3%A9e+de+l%27espace%22+and+bib.author+all+%22Arthur+Clarke%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'multilingual-author-only':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.author+all+%22Jean-Paul+Sartre%22+and+bib.doctype+any+%22a%22&recordSchema=dublincore&maximumRecords=100',
  'eternels-3':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22%C3%89ternels+3%22+and+bib.author+all+%22Alyson+No%C3%ABl%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'hollow-city':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22Hollow+City%22+and+bib.author+all+%22Riggs%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'question-mark':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22Qui+es-tu+Alaska+%3F%22+and+bib.author+all+%22John+Green%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
  'initials-author-only':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.author+all+%22Rowling%22+and+bib.doctype+any+%22a%22&recordSchema=dublincore&maximumRecords=100',
  'record-by-ark':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.persistentid+any+%22ark%3A%2F12148%2Fcb46889296x%22&recordSchema=unimarcXchange&maximumRecords=1',
  'empty-term-diagnostic':
    'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.title+all+%22%22+and+bib.doctype+any+%22a%22&recordSchema=unimarcXchange&maximumRecords=20',
} as const;

export type RecordingName = keyof typeof RECORDINGS;

const RECORDING_NAMES = Object.keys(RECORDINGS).filter(
  (name): name is RecordingName => name in RECORDINGS,
);

/** The body the BnF answered for a recording. */
export async function recorded(name: RecordingName): Promise<string> {
  return readFile(new URL(`../bnf/fixtures/${name}.xml`, import.meta.url), 'utf8');
}

/** A recording without its records, the count it announces left as it was. */
export const withoutRecords = (xml: string) =>
  xml.replace(/<srw:records>[\s\S]*<\/srw:records>/u, '<srw:records/>');

/**
 * A `fetch` that answers each recorded URL with its recording, and anything else with a 404 the
 * adapter cannot read as records. It keeps every request it received.
 */
export class RecordedBnf {
  readonly requests: { url: string; init: RequestInit | undefined }[] = [];

  readonly fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    this.requests.push({ url, init });
    const name = RECORDING_NAMES.find((candidate) => RECORDINGS[candidate] === url);
    if (name === undefined) {
      return new Response('no recording for this URL', { status: 404 });
    }
    return new Response(await recorded(name), {
      status: 200,
      headers: { 'Content-Type': 'application/xml' },
    });
  };
}
