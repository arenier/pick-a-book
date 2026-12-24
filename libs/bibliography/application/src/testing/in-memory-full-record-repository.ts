import type {
  CatalogRecord,
  CatalogRecordId,
  FullRecordRepositoryPort,
} from '@pick-a-book/bibliography-domain';

/** The full records in memory, with the real adapter's rule: the first one saved is kept. */
export class InMemoryFullRecordRepository implements FullRecordRepositoryPort {
  readonly records = new Map<string, CatalogRecord>();

  async find(id: CatalogRecordId): Promise<CatalogRecord | undefined> {
    return this.records.get(id.value);
  }

  async save(record: CatalogRecord): Promise<void> {
    if (!this.records.has(record.id.value)) {
      this.records.set(record.id.value, record);
    }
  }
}
