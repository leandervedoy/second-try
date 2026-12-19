import { queryOptions, useQuery } from "@tanstack/react-query";
import { useHydrated } from "@tanstack/react-router";
import type { z } from "zod/v4";

import { supabase } from "@/integrations/supabase/client";

import { CATEGORIES, CONDITIONS, LISTING_SORTS, type Listing as ListingSchema, type SavedSearch as SavedSearchSchema, type SellRequest as SellRequestSchema } from "./api-schemas/vedoy";
import { kr, SORT_LABELS } from "./site-copy";

// The website's way to data: the same operations the phone app calls (src/routes/api/public), so both always
// follow the same rules. Browser only; pages call these from queries and event handlers, never from a loader.

export type Listing = z.infer<typeof ListingSchema>;
export type SavedSearch = z.infer<typeof SavedSearchSchema>;
export type SellRequest = z.infer<typeof SellRequestSchema>;
export type Category = (typeof CATEGORIES)[number];
export type Sort = (typeof LISTING_SORTS)[number];

/** What the shop is narrowed by; a missing key means "not set". */
export type ShopSearch = { q?: string; category?: string; conditions?: string[]; minPrice?: number; maxPrice?: number; availableOnly?: boolean; sort?: Sort };

// Equal to API_VERSION in src/routes/api/public/version.ts: the website always speaks the current contract.
const API_VERSION = "1";

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function call<T>(method: "GET" | "POST" | "DELETE", path: string, input?: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const headers: Record<string, string> = { "API-Version": API_VERSION };
  if (data.session) headers["Authorization"] = `Bearer ${data.session.access_token}`;
  let url = `/api/public/${path}`;
  const init: RequestInit = { method, headers };
  if (input !== undefined) {
    if (method === "POST") {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(input);
    } else {
      url += `?input=${encodeURIComponent(JSON.stringify(input))}`;
    }
  }
  const response = await fetch(url, init);
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = body && typeof body === "object" && "error" in body && typeof body.error === "string" ? body.error : "Request failed";
    throw new ApiError(response.status, message);
  }
  return browserLinks(body) as T;
}

// Photo links are signed by the server with the storage address it uses itself. Where the browser reaches the same
// storage at another address (a draft preview), the links are pointed there; elsewhere the two are equal.
const STORAGE_LINK = /^https?:\/\/[^/]+(?:\/[^?]*?)?\/storage\/v1\//;

function browserLinks(value: unknown): unknown {
  const base = String(import.meta.env["VITE_SUPABASE_URL"] ?? "").replace(/\/+$/, "");
  if (!base) return value;
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") return STORAGE_LINK.test(v) ? v.replace(STORAGE_LINK, `${base}/storage/v1/`) : v;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, inner]) => [k, walk(inner)]));
    return v;
  };
  return walk(value);
}

type Listings = { listings: Listing[] };

export const api = {
  listListings: (input: ShopSearch & { ids?: string[]; exclude?: string; limit?: number }) => call<Listings>("GET", "listings", input),
  getListing: (id: string) => call<Listing>("GET", `listings/${id}`),
  listFavorites: () => call<Listings>("GET", "favorites"),
  setFavorite: (input: { listingId: string; saved: boolean }) => call<{ saved: boolean }>("POST", "favorites", input),
  listMyReservations: () => call<Listings>("GET", "reservations"),
  reserveListing: (input: { listingId: string }) => call<{ reserved: boolean }>("POST", "reservations", input),
  placeBid: (input: { listingId: string; amount: number }) => call<{ result: "placed" | "too_low" | "closed"; listing: Listing }>("POST", "bids", input),
  listSavedSearches: () => call<{ searches: SavedSearch[] }>("GET", "saved-searches"),
  saveSearch: (input: ShopSearch & { name: string }) => call<SavedSearch>("POST", "saved-searches", input),
  removeSavedSearch: (id: string) => call<{ removed: boolean }>("DELETE", "saved-searches", { id }),
  listMySellRequests: () => call<{ requests: SellRequest[] }>("GET", "sell-requests"),
  createSellRequest: (input: { title: string; category: Category; condition: (typeof CONDITIONS)[number]; description: string; askingPrice: number | null; imagePath: string | null; extraImagePaths: string[] }) =>
    call<SellRequest>("POST", "sell-requests", input),
  createPhotoUpload: (contentType: "image/jpeg" | "image/png" | "image/webp") => call<{ path: string; uploadUrl: string }>("POST", "photo-uploads", { contentType }),
  suggestCondition: (input: { title: string; category: Category; description: string; imagePaths: string[] }) => call<{ condition: (typeof CONDITIONS)[number]; reason: string }>("POST", "condition-suggestions", input),
  getMe: () => call<{ isStaff: boolean }>("GET", "me"),
  deleteAccount: () => call<{ deleted: boolean }>("DELETE", "me"),
};

/** Uploads one chosen photo to Vedoy's storage and returns where it was saved. */
export async function uploadPhoto(file: File): Promise<string> {
  const type = file.type === "image/png" || file.type === "image/webp" ? file.type : "image/jpeg";
  const { path, uploadUrl } = await api.createPhotoUpload(type);
  const response = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": type }, body: file });
  if (!response.ok) throw new Error("upload failed");
  return path;
}

// Who is signed in. The root layout keeps this current when someone signs in or out.
export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: async () => (await supabase.auth.getSession()).data.session,
  staleTime: Infinity,
});

export function useSession() {
  const { data, isPending } = useQuery(sessionQuery);
  // The server never knows who is signed in, so the first render in the browser must not either.
  const hydrated = useHydrated();
  return { session: hydrated ? (data ?? null) : null, loading: !hydrated || isPending };
}

export function toShopSearch(saved: SavedSearch): ShopSearch {
  return {
    ...(saved.q ? { q: saved.q } : {}),
    ...(saved.category ? { category: saved.category } : {}),
    ...(saved.conditions.length > 0 ? { conditions: saved.conditions } : {}),
    ...(saved.minPrice != null ? { minPrice: saved.minPrice } : {}),
    ...(saved.maxPrice != null ? { maxPrice: saved.maxPrice } : {}),
    ...(saved.availableOnly ? { availableOnly: true } : {}),
    ...(saved.sort !== "newest" ? { sort: saved.sort } : {}),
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
  const sort = search.sort && search.sort !== "newest" ? SORT_LABELS.find((s) => s.value === search.sort)?.label : null;
  return [search.q ? `“${search.q}”` : null, search.category, search.conditions?.join(", "), price, search.availableOnly ? "not reserved" : null, sort].filter(Boolean).join(" · ");
}

// The shop page's address-bar fields, shared by every link that opens the shop narrowed down.
export type ShopUrl = { q?: string; category?: string; cond?: string[]; min?: number; max?: number; avail?: boolean; sort?: string };

export function toShopUrl(search: ShopSearch): ShopUrl {
  return {
    ...(search.q ? { q: search.q } : {}),
    ...(search.category ? { category: search.category } : {}),
    ...(search.conditions?.length ? { cond: search.conditions } : {}),
    ...(search.minPrice !== undefined ? { min: search.minPrice } : {}),
    ...(search.maxPrice !== undefined ? { max: search.maxPrice } : {}),
    ...(search.availableOnly ? { avail: true } : {}),
    ...(search.sort && search.sort !== "newest" ? { sort: search.sort } : {}),
  };
}

const price = (value: number | undefined) => (value !== undefined && Number.isFinite(value) ? Math.min(1_000_000, Math.max(0, Math.round(value))) : undefined);

/** Reads the address-bar fields, dropping anything the shop does not know. */
export function fromShopUrl(url: ShopUrl): ShopSearch {
  const q = url.q?.trim().slice(0, 80);
  const conditions = CONDITIONS.filter((c) => url.cond?.includes(c));
  const min = price(url.min);
  const max = price(url.max);
  const sort = LISTING_SORTS.find((s) => s === url.sort);
  return {
    ...(q ? { q } : {}),
    ...(CATEGORIES.some((c) => c === url.category) && url.category ? { category: url.category } : {}),
    ...(conditions.length > 0 ? { conditions } : {}),
    ...(min !== undefined ? { minPrice: min } : {}),
    ...(max !== undefined ? { maxPrice: max } : {}),
    ...(url.avail ? { availableOnly: true } : {}),
    ...(sort && sort !== "newest" ? { sort } : {}),
  };
}

// Recently viewed items: kept in this browser only, newest first.
const RECENT_KEY = "vedoy.recent";

export function readRecent(): string[] {
  try {
    const ids: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string").slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function markViewed(id: string) {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...readRecent().filter((other) => other !== id)].slice(0, 8)));
  } catch {
    // Private windows can refuse storage; the list is a convenience only.
  }
}
