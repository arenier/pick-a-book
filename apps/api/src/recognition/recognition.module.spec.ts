import { Inject } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { GetShelfScanUseCase } from '@pick-a-book/recognition-application';
import { InMemoryShelfScanRepository } from '@pick-a-book/recognition-application/testing';
import { describe, expect, it } from 'vitest';

import { loadEnvironment } from '../config/environment';
import { UnusedDatabaseModule } from '../database/testing/unused-database.module';
import { RecognitionModule } from './recognition.module';
import { anInMemoryPhotoStorage } from './testing/in-memory-photo-storage';

/** What the orchestration is handed by importing the recognition module. */
class Orchestrator {
  constructor(@Inject(GetShelfScanUseCase) readonly getShelfScan: GetShelfScanUseCase) {}
}

const environment = loadEnvironment({
  DATABASE_URL: 'postgresql://user:secret@localhost:5433/db',
  BUCKET_NAME: 'pick-a-book-photos',
  NODE_ENV: 'test',
});

describe('RecognitionModule', () => {
  // The orchestration reads a scan's books through it (specs/003-bibliographic-reconciliation).
  it('exports the reading of a scan to the modules that import it', async () => {
    const testing = await Test.createTestingModule({
      imports: [UnusedDatabaseModule, RecognitionModule.withEnvironment(environment)],
      providers: [Orchestrator],
    })
      .overrideProvider('ShelfScanArchive')
      .useValue({
        storage: anInMemoryPhotoStorage(),
        repository: new InMemoryShelfScanRepository(),
      })
      .compile();

    expect(testing.get(Orchestrator).getShelfScan).toBeInstanceOf(GetShelfScanUseCase);
  });
});
