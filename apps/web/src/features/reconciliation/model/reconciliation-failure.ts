/**
 * Why a reconciliation, or the card of a book, could not be read: a kind, never a sentence — the screen words it
 * (ADR 0011). Each one the user meets differently: a connection to check, a minute to wait, or a
 * retry later. Without its
 * reconciliation a book shows as « non vérifié » (FR-008); without its card, it stays confirmed.
 */
export type ReconciliationFailure = 'offline' | 'rate_limited' | 'unexpected';
