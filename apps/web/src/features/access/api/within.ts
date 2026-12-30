/** The result of `work`, unless `signal` fires first: some waits of the browser have no end. */
export async function within<T>(signal: AbortSignal | undefined, work: Promise<T>): Promise<T> {
  if (signal === undefined) {
    return work;
  }

  return Promise.race([
    work,
    new Promise<never>((_resolve, reject) => {
      const giveUp = () => {
        reject(new Error('Given up on after a timeout'));
      };
      if (signal.aborted) {
        giveUp();
      }
      signal.addEventListener('abort', giveUp, { once: true });
    }),
  ]);
}
