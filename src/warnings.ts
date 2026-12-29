/** Stable names for warnings, listed in SPEC.md §7. Messages can change; these cannot. */
export type WarningCode =
  | 'UNKNOWN_FIELD'
  | 'INVALID_FIELD_VALUE'
  | 'EXTRA_BLOCK'
  | 'UNKNOWN_COLOR'
  | 'UNKNOWN_DECORATION'
  | 'DEVICE_DETAIL'
  | 'UNLISTED_DEVICE'
  | 'UNKNOWN_RIBBON'
  | 'UNKNOWN_BRANCH'
  | 'ROW_TOO_LONG'
  | 'TOO_MANY_DEVICES'
  | 'DISPLAY'
  | 'NO_PRECEDENCE'
  | 'OUT_OF_ORDER'
  | 'DUPLICATE_AWARD'
  | 'GROUP_LIMIT'
  | 'INVALID_REGISTRY_ENTRY'
  | 'UNKNOWN_COLLECTION_PART';

export type WarningHandler = (message: string, code: WarningCode) => void;

const toConsole: WarningHandler = message => console.warn(`[rackspec] ${message}`);
let handler = toConsole;

/** Report a problem that does not stop rendering. */
export function warn(code: WarningCode, message: string): void {
  handler(message, code);
}

/** Run `fn` (synchronously) with its warnings sent to `onWarning`, if one is given. */
export function withWarnings<T>(onWarning: WarningHandler | undefined, fn: () => T): T {
  if (!onWarning) return fn();
  const previous = handler;
  handler = (message, code) => {
    // A handler can warn too, and that goes to the one before it
    const current = handler;
    handler = previous;
    try {
      onWarning(message, code);
    } finally {
      handler = current;
    }
  };
  try {
    return fn();
  } finally {
    handler = previous;
  }
}
