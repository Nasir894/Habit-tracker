/** Unique enough for things that never leave this phone. */
export function newId(): string {
  const part = () => Math.random().toString(36).slice(2, 10).padEnd(8, "0");
  return `${Date.now().toString(36)}${part()}${part()}`;
}
