import { type DynamicModule, Module } from '@nestjs/common';

import { BibliographyModule } from '../bibliography/bibliography.module';
import type { Environment } from '../config/environment';
import { RecognitionModule } from '../recognition/recognition.module';
import { ORCHESTRATION_USE_CASES } from './orchestration-use-cases';
import { ShelfPhotoBookController } from './shelf-photo-book.controller';
import { ShelfPhotoReconciliationController } from './shelf-photo-reconciliation.controller';

/**
 * Where the contexts meet (ADR 0003): the only module that imports more than one of them. It
 * holds the use cases that cross them and the routes those serve, and no rule of its own.
 *
 * It builds each context's module, once: `AppModule` imports the contexts through it, and their
 * own routes come with them. Built a second time elsewhere, a context would register its
 * controllers and open its clients twice.
 */
@Module({})
export class OrchestrationModule {
  static withEnvironment(environment: Environment): DynamicModule {
    return {
      module: OrchestrationModule,
      imports: [
        RecognitionModule.withEnvironment(environment),
        BibliographyModule.withEnvironment(environment),
      ],
      controllers: [ShelfPhotoReconciliationController, ShelfPhotoBookController],
      providers: ORCHESTRATION_USE_CASES,
    };
  }
}
