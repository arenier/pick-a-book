/** Below the queue of pending connections of macOS (128), past which it resets the next ones. */
const AT_ONCE = 100;

/** Sends `count` requests, a hundred at once, and answers the last response. */
export async function repeat(count: number, send: () => Promise<Response>): Promise<Response> {
  const size = Math.min(count, AT_ONCE);
  const responses = await Promise.all(Array.from({ length: size }, async () => send()));

  return count > size ? repeat(count - size, send) : (responses[size - 1] ?? send());
}
