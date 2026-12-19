import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import type { ListSavedSearchesOutput } from "./api.gen";
import { kr, LISTING_SORTS, type ListingSort } from "./vedoy";

export type SavedSearch = ListSavedSearchesOutput["searches"][number];
/** What the shop is narrowed by; a missing key means "not set". */
export type ShopSearch = { q?: string; category?: string; conditions?: string[]; minPrice?: number; maxPrice?: number; availableOnly?: boolean; sort?: ListingSort };

export function toShopSearch(saved: SavedSearch): ShopSearch {
  return {
    ...(saved.q ? { q: saved.q } : {}),
    ...(saved.category ? { category: saved.category } : {}),
    ...(saved.conditions.length > 0 ? { conditions: saved.conditions } : {}),
    ...(saved.minPrice != null ? { minPrice: saved.minPrice } : {}),
    ...(saved.maxPrice != null ? { maxPrice: saved.maxPrice } : {}),
    ...(saved.availableOnly ? { availableOnly: true } : {}),
    ...(saved.sort === "price_asc" || saved.sort === "price_desc" ? { sort: saved.sort } : {}),
  };
}

/** A search in a few words: "iphone · Phones · Used · up to 3 000 kr". */
export function searchSummary(search: ShopSearch): string {
  const price =
    search.minPrice !== undefined && search.maxPrice !== undefined
      ? `${kr(search.minPrice)}–${kr(search.maxPrice)}`
      : search.minPrice !== undefined
        ? `from ${kr(search.minPrice)}`
        : search.maxPrice !== undefined
          ? `up to ${kr(search.maxPrice)}`
          : null;
  const sort = search.sort && search.sort !== "newest" ? LISTING_SORTS.find((s) => s.value === search.sort)?.label : null;
  return [search.q ? `“${search.q}”` : null, search.category, search.conditions?.join(", "), price, search.availableOnly ? "not reserved" : null, sort].filter(Boolean).join(" · ");
}

// A saved search opened from the Saved tab waits here until the shop shows and takes it.
let pending: ShopSearch | null = null;
export function openSearchInShop(search: ShopSearch) {
  pending = search;
}
export function takePendingSearch(): ShopSearch | null {
  const search = pending;
  pending = null;
  return search;
}

// Recently viewed items: kept on this phone only, newest first.
const KEY = "vedoy.recent";
const MAX_RECENT = 8;
let recent: readonly string[] = [];
const listeners = new Set<() => void>();

function setRecent(ids: readonly string[]) {
  recent = ids;
  for (const notify of listeners) notify();
}

AsyncStorage.getItem(KEY)
  .then((value) => {
    const ids: unknown = value ? JSON.parse(value) : [];
    if (Array.isArray(ids)) setRecent(ids.filter((id): id is string => typeof id === "string").slice(0, MAX_RECENT));
  })
  .catch(() => {});

export function markViewed(id: string) {
  if (recent[0] === id) return;
  setRecent([id, ...recent.filter((other) => other !== id)].slice(0, MAX_RECENT));
  AsyncStorage.setItem(KEY, JSON.stringify(recent)).catch(() => {});
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}
const read = () => recent;

export function useRecentlyViewed(): readonly string[] {
  return useSyncExternalStore(subscribe, read, read);
}
