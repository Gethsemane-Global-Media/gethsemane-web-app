/** A random key that marks one thing someone sends, so sending it twice saves it once. */
export const newKey = (): string =>
  crypto.randomUUID?.() ??
  // Older phones don't have randomUUID.
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (digit) =>
    (Number(digit) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(digit) / 4)))).toString(16)
  );
