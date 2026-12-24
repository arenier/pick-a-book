import type { Provider } from '@nestjs/common';
import {
  GetBookDetailsUseCase,
  GetShelfReconciliationUseCase,
  ReconcileDetectedBooksUseCase,
} from '@pick-a-book/bibliography-application';
import { GetShelfScanUseCase } from '@pick-a-book/recognition-application';

import { GetShelfPhotoBookDetailsUseCase } from './get-shelf-photo-book-details.use-case';
import { GetShelfPhotoReconciliationUseCase } from './get-shelf-photo-reconciliation.use-case';
import { ReconcileShelfPhotoUseCase } from './reconcile-shelf-photo.use-case';

/** The use cases that cross the contexts, each over the use cases those export (ADR 0003). */
export const ORCHESTRATION_USE_CASES: Provider[] = [
  {
    provide: ReconcileShelfPhotoUseCase,
    useFactory: (recognition: GetShelfScanUseCase, bibliography: ReconcileDetectedBooksUseCase) =>
      new ReconcileShelfPhotoUseCase(recognition, bibliography),
    inject: [GetShelfScanUseCase, ReconcileDetectedBooksUseCase],
  },
  {
    provide: GetShelfPhotoReconciliationUseCase,
    useFactory: (recognition: GetShelfScanUseCase, bibliography: GetShelfReconciliationUseCase) =>
      new GetShelfPhotoReconciliationUseCase(recognition, bibliography),
    inject: [GetShelfScanUseCase, GetShelfReconciliationUseCase],
  },
  {
    provide: GetShelfPhotoBookDetailsUseCase,
    useFactory: (recognition: GetShelfScanUseCase, bibliography: GetBookDetailsUseCase) =>
      new GetShelfPhotoBookDetailsUseCase(recognition, bibliography),
    inject: [GetShelfScanUseCase, GetBookDetailsUseCase],
  },
];
