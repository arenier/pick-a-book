import { describe, expect, it } from 'vitest';

import { ScriptedBibliographicCatalog } from '../testing/index.js';
import {
  aCatalogRecord,
  aReconciliation,
  examinedOf,
  queriesOf,
  reconcile,
  statusesOf,
  summariesOf,
} from './testing/reconciling.js';

const PESTE = { position: 0, title: 'La Peste', author: 'Albert Camus' };
const laPeste = aCatalogRecord('ark:/12148/cbpeste', 'La peste', ['Camus, Albert']);

const TITLE_AND_AUTHOR = { title: 'La Peste', author: 'Albert Camus' };
const AUTHOR_ONLY = { author: 'Albert Camus' };
const TITLE_ONLY = { title: 'La Peste' };

describe('ReconcileDetectedBooksUseCase, the order of the cascade (research.md §5)', () => {
  it('confirms on title and author, and asks nothing more', async () => {
    const catalog = new ScriptedBibliographicCatalog().answers(TITLE_AND_AUTHOR, [laPeste]);
    const { useCase } = aReconciliation({ catalog });

    const reconciliation = await reconcile(useCase, [PESTE]);

    expect(statusesOf(reconciliation)).toStrictEqual(['confirmed']);
    expect(queriesOf(catalog)).toStrictEqual([['full', 20, 'La Peste', 'Albert Camus']]);
  });

  it('asks the author alone, in the light format, when title and author find nothing', async () => {
    const catalog = new ScriptedBibliographicCatalog().answers(AUTHOR_ONLY, [laPeste]);
    const { useCase } = aReconciliation({ catalog });

    const reconciliation = await reconcile(useCase, [PESTE]);

    expect(statusesOf(reconciliation)).toStrictEqual(['confirmed']);
    expect(queriesOf(catalog)).toStrictEqual([
      ['full', 20, 'La Peste', 'Albert Camus'],
      ['light', 100, '', 'Albert Camus'],
    ]);
  });

  it('asks the title alone once both author steps find nothing', async () => {
    const catalog = new ScriptedBibliographicCatalog().answers(TITLE_ONLY, [laPeste]);
    const { useCase } = aReconciliation({ catalog });

    const reconciliation = await reconcile(useCase, [PESTE]);

    expect(statusesOf(reconciliation)).toStrictEqual(['confirmed']);
    expect(queriesOf(catalog)).toStrictEqual([
      ['full', 20, 'La Peste', 'Albert Camus'],
      ['light', 100, '', 'Albert Camus'],
      ['full', 20, 'La Peste', ''],
    ]);
  });
});

describe('ReconcileDetectedBooksUseCase, the author asked', () => {
  it('skips both author steps when no author was read', async () => {
    const catalog = new ScriptedBibliographicCatalog().answers(TITLE_ONLY, [laPeste]);
    const { useCase } = aReconciliation({ catalog });

    await reconcile(useCase, [{ position: 0, title: 'La Peste' }]);

    expect(queriesOf(catalog)).toStrictEqual([['full', 20, 'La Peste', '']]);
  });

  it('asks the first person named when the spine names several', async () => {
    const catalog = new ScriptedBibliographicCatalog();
    const { useCase } = aReconciliation({ catalog });

    await reconcile(useCase, [
      { position: 0, title: 'Le Grand Rex', author: 'Pennac - Ferrandez' },
    ]);

    expect(queriesOf(catalog).slice(0, 2)).toStrictEqual([
      ['full', 20, 'Le Grand Rex', 'Pennac'],
      ['light', 100, '', 'Pennac'],
    ]);
  });
});

describe('ReconcileDetectedBooksUseCase, the segments of a title', () => {
  const PERCY = { position: 0, title: 'Percy Jackson - La Mer des Monstres' };
  const merDesMonstres = aCatalogRecord(
    'ark:/12148/cbmer',
    'La mer des monstres',
    ['Riordan, Rick'],
    { series: 'Percy Jackson' },
  );

  it('asks each segment alone once the whole title finds nothing', async () => {
    const catalog = new ScriptedBibliographicCatalog();
    const { useCase } = aReconciliation({ catalog });

    await reconcile(useCase, [PERCY]);

    expect(queriesOf(catalog)).toStrictEqual([
      ['full', 20, 'Percy Jackson La Mer des Monstres', ''],
      ['full', 20, 'Percy Jackson', ''],
      ['full', 20, 'La Mer des Monstres', ''],
    ]);
  });

  it('records the segment step when a segment finds the book', async () => {
    const catalog = new ScriptedBibliographicCatalog().answers({ title: 'La Mer des Monstres' }, [
      merDesMonstres,
    ]);
    const { useCase, repository } = aReconciliation({ catalog });

    const reconciliation = await reconcile(useCase, [PERCY]);

    expect(statusesOf(reconciliation)).toStrictEqual(['confirmed']);
    expect(summariesOf(repository).map((summary) => summary.step)).toStrictEqual(['segment']);
  });

  it('asks no segment for a title of one segment', async () => {
    const catalog = new ScriptedBibliographicCatalog();
    const { useCase } = aReconciliation({ catalog });

    await reconcile(useCase, [{ position: 0, title: 'La Peste' }]);

    expect(catalog.queries).toHaveLength(1);
  });
});

describe('ReconcileDetectedBooksUseCase, a title that opens with a number', () => {
  it('asks the number too, which may be the title itself', async () => {
    const orwell = aCatalogRecord('ark:/12148/cb1984', '1984', ['Orwell, George'], {
      collection: 'Folio',
    });
    const catalog = new ScriptedBibliographicCatalog().answers({ title: '1984' }, [orwell]);
    const { useCase } = aReconciliation({ catalog });

    const reconciliation = await reconcile(useCase, [{ position: 0, title: '1984 - Folio' }]);

    expect(statusesOf(reconciliation)).toStrictEqual(['confirmed']);
    expect(queriesOf(catalog)).toStrictEqual([
      ['full', 20, 'Folio', ''],
      ['full', 20, '1984', ''],
    ]);
  });

  it('asks nothing for a number that follows the title', async () => {
    const catalog = new ScriptedBibliographicCatalog();
    const { useCase } = aReconciliation({ catalog });

    await reconcile(useCase, [{ position: 0, title: 'Percy Jackson - 2' }]);

    expect(queriesOf(catalog)).toStrictEqual([['full', 20, 'Percy Jackson', '']]);
  });
});

describe('ReconcileDetectedBooksUseCase, a title that ends with a number', () => {
  const NOEL = { position: 0, title: 'Éternels 3', author: 'Alyson Noël' };

  // The catalogue indexes the volume of a series with its title: asked as written, the page holds
  // the volume read, and « Charly 9 » is not lost among the books titled « Charly ».
  it('asks the title as written, then without the number it may not own', async () => {
    const catalog = new ScriptedBibliographicCatalog();
    const { useCase } = aReconciliation({ catalog });

    await reconcile(useCase, [NOEL]);

    expect(queriesOf(catalog)).toStrictEqual([
      ['full', 20, 'Éternels 3', 'Alyson Noël'],
      ['full', 20, 'Éternels', 'Alyson Noël'],
      ['light', 100, '', 'Alyson Noël'],
      ['full', 20, 'Éternels 3', ''],
      ['full', 20, 'Éternels', ''],
    ]);
  });

  it('asks nothing more once the title as written finds the book', async () => {
    const third = aCatalogRecord('ark:/12148/cb3', 'Le pays des ombres', ['Noël, Alyson'], {
      series: 'Éternels',
      volume: 3,
    });
    const catalog = new ScriptedBibliographicCatalog().answers(
      { title: 'Éternels 3', author: 'Alyson Noël' },
      [third],
    );
    const { useCase } = aReconciliation({ catalog });

    const reconciliation = await reconcile(useCase, [NOEL]);

    expect(statusesOf(reconciliation)).toStrictEqual(['confirmed']);
    expect(catalog.queries).toHaveLength(1);
  });
});

describe('ReconcileDetectedBooksUseCase, a title written in parentheses', () => {
  it('asks what they hold', async () => {
    const catalog = new ScriptedBibliographicCatalog();
    const { useCase } = aReconciliation({ catalog });

    await reconcile(useCase, [{ position: 0, title: '(La Peste)' }]);

    expect(queriesOf(catalog)).toStrictEqual([['full', 20, 'La Peste', '']]);
  });
});

describe('ReconcileDetectedBooksUseCase, where the cascade stops', () => {
  const twoWorks = [
    aCatalogRecord('ark:/12148/cbplace1', 'La place', ['Ernaux, Annie']),
    aCatalogRecord('ark:/12148/cbplace2', 'La place', ['Ernaux, Annie'], { volume: 2 }),
  ];

  it('stops at the first step that finds the book ambiguous', async () => {
    const catalog = new ScriptedBibliographicCatalog().answers(
      { title: 'La Place', author: 'Annie Ernaux' },
      twoWorks,
    );
    const { useCase, repository } = aReconciliation({ catalog });

    const reconciliation = await reconcile(useCase, [
      { position: 0, title: 'La Place', author: 'Annie Ernaux' },
    ]);

    expect(statusesOf(reconciliation)).toStrictEqual(['ambiguous']);
    expect(catalog.queries).toHaveLength(1);
    expect(summariesOf(repository).map((summary) => summary.step)).toStrictEqual([
      'title_and_author',
    ]);
  });

  it('finds the book not found once every step found nothing, with no step and a zero score', async () => {
    const catalog = new ScriptedBibliographicCatalog();
    const { useCase, repository } = aReconciliation({ catalog });

    const reconciliation = await reconcile(useCase, [PESTE]);

    expect(statusesOf(reconciliation)).toStrictEqual(['not_found']);
    expect(catalog.queries).toHaveLength(3);
    expect(summariesOf(repository)).toStrictEqual([
      { position: 0, verdict: 'not_found', step: null, score: 0, catalog: 'scripted' },
    ]);
  });

  it('records the catalogue and the score of the step that found the book', async () => {
    const catalog = new ScriptedBibliographicCatalog({ name: 'bnf' }).answers(AUTHOR_ONLY, [
      laPeste,
    ]);
    const { useCase, repository } = aReconciliation({ catalog });

    await reconcile(useCase, [PESTE]);

    expect(summariesOf(repository)).toStrictEqual([
      { position: 0, verdict: 'confirmed', step: 'author_only', score: 0.95, catalog: 'bnf' },
    ]);
  });
});

describe('ReconcileDetectedBooksUseCase, the records kept of a book not found (SC-007)', () => {
  it('keeps the best three of the whole cascade, each once', async () => {
    const camus = ['Camus, Albert'];
    const chute = aCatalogRecord('ark:/12148/cbchute', 'La chute', camus);
    const reste = aCatalogRecord('ark:/12148/cbreste', 'Le reste', camus);
    const loin = aCatalogRecord('ark:/12148/cbloin', 'Loin de tout', ['Martin, Paul']);
    const autre = aCatalogRecord('ark:/12148/cbautre', 'Autre chose', ['Martin, Paul']);
    const catalog = new ScriptedBibliographicCatalog()
      .answers(TITLE_AND_AUTHOR, [reste])
      .answers(AUTHOR_ONLY, [chute, reste])
      .answers(TITLE_ONLY, [autre, loin]);
    const { useCase, repository } = aReconciliation({ catalog });

    await reconcile(useCase, [PESTE]);

    expect(examinedOf(repository)).toStrictEqual([
      ['ark:/12148/cbreste', 1],
      ['ark:/12148/cbchute', 2],
      ['ark:/12148/cbloin', 3],
    ]);
  });
});
