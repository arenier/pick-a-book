/** Settles once the caller gives up: the silence of a scripted double. */
export async function aborted(signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return;
  }
  await new Promise((resolve) => {
    signal.addEventListener('abort', resolve, { once: true });
  });
}
