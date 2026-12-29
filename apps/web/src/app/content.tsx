import { useMessages } from '@pick-a-book/shared-i18n';
import { buttonVariants, cn } from '@pick-a-book/shared-ui';

import { AccessScreen } from '../features/access/ui/access-screen';
import type { SignOutControls } from '../features/access/ui/use-sign-out';
import {
  PhotoUploadScreen,
  type PhotoUploadScreenProps,
} from '../features/photo-upload/ui/photo-upload-screen';
import { UploadHistory } from '../features/upload-history/ui/upload-history';
import type { BoundApi } from './bound-api';
import { hrefFor, type Route } from './routes';
import { useReconciledBooks } from './use-reconciled-books';

export interface ContentProps extends Pick<
  PhotoUploadScreenProps,
  'initialPhoto' | 'onPhotoChange'
> {
  readonly route: Route;
  readonly api: BoundApi;
  readonly signOut: SignOutControls;
}

/**
 * The application itself, for a device that may see it: the screen of the route, and the navigation
 * between them, since no slice imports another (ADR 0002).
 */
export function Content({ route, api, initialPhoto, onPhotoChange, signOut }: ContentProps) {
  const reconciledBooks = useReconciledBooks(api.books);

  return (
    <>
      <Navigation route={route} />
      {route.name === 'upload' && (
        <PhotoUploadScreen
          {...api.upload}
          renderResult={reconciledBooks.afterScan}
          initialPhoto={initialPhoto}
          onPhotoChange={onPhotoChange}
        />
      )}
      {/* One element for both routes: the history must outlive a move from the list to an upload
          and back, which two elements at two places in the tree would not
          (specs/002-upload-history, research.md §3). */}
      {(route.name === 'history' || route.name === 'entry') && (
        <UploadHistory
          {...api.history}
          entryId={route.name === 'entry' ? route.id : undefined}
          renderBooks={reconciledBooks.onOpen}
        />
      )}
      {route.name === 'access' ? <AccessScreen {...signOut} /> : <AccessLink />}
    </>
  );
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

/** At the foot of the page, away from the navigation: closing an access is rare. */
function AccessLink() {
  const { t } = useMessages('shell');

  return (
    <a
      className="inline-flex min-h-11 items-center self-center px-4 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
      href={hrefFor({ name: 'access' })}
    >
      {t('nav.access')}
    </a>
  );
}
