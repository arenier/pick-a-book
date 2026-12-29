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
import type { Sending } from './use-sending';

export interface ContentProps extends Pick<
  PhotoUploadScreenProps,
  'initialPhoto' | 'onPhotoChange'
> {
  readonly route: Route;
  readonly api: Pick<BoundApi, 'history' | 'books'>;
  readonly upload: Sending;
  readonly signOut: SignOutControls;
}

/**
 * The application itself, for a device that may see it: the screen of the route, and the navigation
 * between them, since no slice imports another (ADR 0002).
 */
export function Content(props: ContentProps) {
  const { route, api, upload, initialPhoto, onPhotoChange, signOut } = props;
  const reconciledBooks = useReconciledBooks(api.books);

  return (
    <>
      <Navigation route={route} />
      {/* It stays, unseen, for as long as a photo is on its way: drawn afresh, it would offer that photo
          again. */}
      {(route.name === 'upload' || upload.isSending) && (
        <div hidden={route.name !== 'upload'}>
          <PhotoUploadScreen
            submit={upload.submit}
            renderResult={reconciledBooks.afterScan}
            initialPhoto={initialPhoto}
            onPhotoChange={onPhotoChange}
          />
        </div>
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
