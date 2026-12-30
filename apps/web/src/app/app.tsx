import { useMessages } from '@pick-a-book/shared-i18n';

import { AccessGate } from './access-gate';
import type { LeaveFor } from './use-session-actions';

/** A page still there after that did not leave: the network dropped, or the user stopped it. */
const LEAVING_TIMEOUT_MS = 10_000;

const leaveInThisTab: LeaveFor = async (address) => {
  window.location.assign(address);
  await new Promise((resolve) => {
    setTimeout(resolve, LEAVING_TIMEOUT_MS);
  });
};

export interface AppProps {
  /** Leaves the page for another address; injected by the specs, the browser's otherwise. */
  readonly leaveFor?: LeaveFor;
}

/** Frontend shell: the frame of every screen, sign-in included (ADR 0002). */
export function App({ leaveFor = leaveInThisTab }: AppProps) {
  const { t } = useMessages('shell');

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
      <p className="text-muted-foreground">{t('tagline')}</p>
      <AccessGate leaveFor={leaveFor} />
    </main>
  );
}

export default App;
