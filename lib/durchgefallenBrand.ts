export const DURCHGEFALLEN_TITLE = 'Knallhart durchgefallen';

export function isDurchgefallenRound(slug: string): boolean {
  return /^knallhart-durchgefallen(?:-\d{4})?$/.test(slug);
}
