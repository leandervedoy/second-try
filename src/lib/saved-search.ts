// How many searches one person can keep.
export const MAX_SAVED_SEARCHES = 20;

type Terms = { q?: string | undefined; category?: string | undefined; conditions?: string[] | undefined; minPrice?: number | undefined; maxPrice?: number | undefined; availableOnly?: boolean | undefined; sort?: string | undefined };

/** A search is worth saving only when it narrows the shop: sorting alone, or nothing at all, is not a search. */
export function hasSearchTerms(terms: Terms): boolean {
  return Boolean(terms.q?.trim() || terms.category || terms.conditions?.length || terms.minPrice !== undefined || terms.maxPrice !== undefined || terms.availableOnly);
}
