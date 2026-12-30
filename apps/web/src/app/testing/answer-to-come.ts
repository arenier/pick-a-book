/** An answer a spec holds back, to see the screen while it is waited for. */
export function anAnswerToCome<T>(): {
  readonly promise: Promise<T>;
  readonly arrive: (answer: T) => void;
} {
  const waiting: ((answer: T) => void)[] = [];
  const promise = new Promise<T>((resolve) => {
    waiting.push(resolve);
  });

  return {
    promise,
    arrive: (answer) => {
      waiting.forEach((resolve) => {
        resolve(answer);
      });
    },
  };
}
