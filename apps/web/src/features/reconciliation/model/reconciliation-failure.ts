/**
 * Why a reconciliation could not be read: a kind, never a sentence — the screen words it
 * (ADR 0011). Each one the user meets differently: a connection to check, a minute to wait, or a
 * retry later. In every case the books show as « non vérifiés » (FR-008).
 */
export type ReconciliationFailure = 'offline' | 'rate_limited' | 'unexpected';
