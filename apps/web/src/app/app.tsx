import { useMessages } from '@pick-a-book/shared-i18n';
import { buttonVariants, cn } from '@pick-a-book/shared-ui';

import type { SucceededScan } from '../features/photo-upload/model/upload-state';
import { PhotoUploadScreen } from '../features/photo-upload/ui/photo-upload-screen';
import { ReconciledBookList } from '../features/reconciliation/ui/reconciled-book-list';
import type { RenderBooks } from '../features/upload-history/ui/detail/loaded-entry';
import { UploadHistory } from '../features/upload-history/ui/upload-history';
import { hrefFor, type Route } from './routes';
import { useHashRoute } from './use-hash-route';

/**
 * Frontend shell: mounts the feature slices (ADR 0002) and carries the navigation between them,
 * since no slice imports another. The screen is read from the fragment of the URL
 * (specs/002-upload-history, research.md §2).
 */
export function App() {
  const { t } = useMessages('shell');
  const route = useHashRoute();

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
      <p className="text-muted-foreground">{t('tagline')}</p>
      <Navigation route={route} />
      {route.name === 'upload' && <PhotoUploadScreen renderResult={reconciliationAfterScan} />}
      {/* One element for both routes: the history must outlive a move from the list to an upload
          and back, which two elements at two places in the tree would not (research.md §3). */}
      {route.name !== 'upload' && (
        <UploadHistory entryId={entryIdOf(route)} renderBooks={reconciliationOnOpen} />
      )}
    </main>
  );
}

/**
 * The books of a photo just analysed, reconciled against the catalogue
 * (specs/003-bibliographic-reconciliation): no slice imports another, so the shell hands the
 * reconciliation to the upload screen and to the detail of an upload.
 */
function reconciliationAfterScan({ scanId, books }: SucceededScan) {
  return <ReconciledBookList scanId={scanId} books={books} mode="after-scan" />;
}

/**
 * On opening an upload, what was kept is read first. That covers an analysis run again from the
 * detail too: its books were never searched, so they are reconciled right after the read.
 */
const reconciliationOnOpen: RenderBooks = ({ id, books }) => (
  <ReconciledBookList scanId={id} books={books} mode="on-open" />
);

/** The upload a route names, if it names one: the list has none. */
function entryIdOf(route: Route): string | undefined {
  return route.name === 'entry' ? route.id : undefined;
}

/** One link to the other side: the history from the upload screen, a new photo from anywhere else. */
function Navigation({ route }: { readonly route: Route }) {
  const { t } = useMessages('shell');
  const target: Route = route.name === 'upload' ? { name: 'history' } : { name: 'upload' };

  return (
    <nav>
      <a className={cn(buttonVariants({ variant: 'outline' }), 'w-full')} href={hrefFor(target)}>
        {route.name === 'upload' ? t('nav.history') : t('nav.newPhoto')}
      </a>
    </nav>
  );
}

export default App;
