export type WarningHandler = (message: string) => void;

const toConsole: WarningHandler = message => console.warn(`[rackspec] ${message}`);
let handler = toConsole;

/** Report a problem that does not stop rendering. */
export function warn(message: string): void {
  handler(message);
}

/** Run `fn` (synchronously) with its warnings sent to `onWarning`, if one is given. */
export function withWarnings<T>(onWarning: WarningHandler | undefined, fn: () => T): T {
  if (!onWarning) return fn();
  const previous = handler;
  handler = onWarning;
  try {
    return fn();
  } finally {
    handler = previous;
  }
}
