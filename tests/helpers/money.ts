/** Parse UI/API money strings such as `$19.99` or `-$4.50`. */
export function parseUsd(text: string): number {
  return Number(text.replace(/[^0-9.-]+/g, ''));
}

export function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}