export const isValidCheckoutEmail = (value: unknown): value is string =>
  typeof value === "string" &&
  value.trim().length <= 254 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export const normalizeCheckoutEmail = (value: string) => value.trim().toLowerCase();
