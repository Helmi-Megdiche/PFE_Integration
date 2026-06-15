/** Must match backend ALLOWED_INTERESTS in child.validator.ts */
export const PFE_INTEREST_OPTIONS = [
  'sports',
  'art',
  'reading',
  'family',
  'brain',
] as const;

export type PfeInterest = (typeof PFE_INTEREST_OPTIONS)[number];

export function isPfeInterest(value: string): value is PfeInterest {
  return (PFE_INTEREST_OPTIONS as readonly string[]).includes(value);
}

export function normalizePfeInterests(values: string[]): PfeInterest[] {
  return values.filter(isPfeInterest);
}
