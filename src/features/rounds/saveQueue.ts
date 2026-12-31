/**
 * Serialises saves of one value: while a send is in flight, newer values wait and only the latest
 * is sent afterwards. Guarantees the server ends with the last thing the person did, in order.
 */
export function createSaveQueue<T>(send: (value: T, done: () => void) => void) {
  let inFlight = false;
  let latest: T | undefined;
  let queued = false;
  const kick = (): void => {
    if (inFlight || !queued) return;
    queued = false;
    inFlight = true;
    const value = latest as T;
    send(value, () => {
      inFlight = false;
      kick();
    });
  };
  return {
    push(value: T): void {
      latest = value;
      queued = true;
      kick();
    },
    get busy(): boolean {
      return inFlight || queued;
    },
  };
}
