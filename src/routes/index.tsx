import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, Check, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ListingCard, ListingGrid, ListingGridSkeleton, LoadFailed } from "@/components/site/ListingCard";
import { Input } from "@/components/ui/input";
import { CATEGORIES, CONDITIONS } from "@/lib/api-schemas/vedoy";
import { hasSearchTerms } from "@/lib/saved-search";
import { api, ApiError, fromShopUrl, readRecent, searchSummary, toShopUrl, useSession, type ShopUrl } from "@/lib/site-api";
import { SORT_LABELS } from "@/lib/site-copy";
import { cn } from "@/lib/utils";

const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);
const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined);

export const Route = createFileRoute("/")({
  // Search, category and filters live in the address bar, so a narrowed shop can be shared and bookmarked.
  validateSearch: (search: Record<string, unknown>): ShopUrl => {
    const q = text(search["q"]);
    const category = text(search["category"]);
    const raw = search["cond"];
    const cond = Array.isArray(raw) ? raw.filter((c): c is string => typeof c === "string") : [];
    const min = number(search["min"]);
    const max = number(search["max"]);
    const sort = text(search["sort"]);
    return {
      ...(q ? { q } : {}),
      ...(category ? { category } : {}),
      ...(cond.length > 0 ? { cond } : {}),
      ...(min !== undefined ? { min } : {}),
      ...(max !== undefined ? { max } : {}),
      ...(search["avail"] === true ? { avail: true } : {}),
      ...(sort ? { sort } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Second Try by Vedoy — used tech, cleaned and tested" },
      { name: "description", content: "Shop used phones, laptops, cameras and more. Every item is cleaned, tested and sold by Vedoy. Prices in kroner." },
      { property: "og:title", content: "Second Try by Vedoy — used tech, cleaned and tested" },
      { property: "og:description", content: "Shop used phones, laptops, cameras and more. Every item is cleaned, tested and sold by Vedoy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Shop,
});

const pill = "min-h-10 rounded-full px-4 text-[15px] font-semibold transition-colors";
const digits = (value: string) => (value.replace(/\D/g, "") ? Number(value.replace(/\D/g, "")) : undefined);

function Shop() {
  const url = Route.useSearch();
  const navigate = Route.useNavigate();
  const { session } = useSession();
  const search = fromShopUrl(url);
  const key = JSON.stringify(search);
  const userId = session?.user.id ?? null;

  const [query, setQuery] = useState(search.q ?? "");
  const [from, setFrom] = useState(search.minPrice !== undefined ? String(search.minPrice) : "");
  const [to, setTo] = useState(search.maxPrice !== undefined ? String(search.maxPrice) : "");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  useEffect(() => setRecentIds(readRecent()), []);

  function change(next: ShopUrl) {
    void navigate({ to: ".", search: next, replace: true });
  }
  const set = (changes: Parameters<typeof fromShopUrl>[0]) => change(toShopUrl(fromShopUrl({ ...url, ...changes })));

  // A search opened from elsewhere (a saved search, the back button) fills the boxes. Each box follows only its own
  // field, so ticking a filter never undoes what is being typed.
  useEffect(() => setQuery((current) => (current.trim() === (search.q ?? "") ? current : (search.q ?? ""))), [search.q]);
  useEffect(() => setFrom((current) => (digits(current) === search.minPrice ? current : search.minPrice !== undefined ? String(search.minPrice) : "")), [search.minPrice]);
  useEffect(() => setTo((current) => (digits(current) === search.maxPrice ? current : search.maxPrice !== undefined ? String(search.maxPrice) : "")), [search.maxPrice]);

  // Typing narrows the shop after a short pause.
  useEffect(() => {
    const q = query.trim();
    const min = digits(from);
    const max = digits(to);
    if (q === (search.q ?? "") && min === search.minPrice && max === search.maxPrice) return;
    const timer = setTimeout(() => {
      const { q: _q, min: _min, max: _max, ...rest } = url;
      change(toShopUrl(fromShopUrl({ ...rest, ...(q ? { q } : {}), ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}) })));
    }, 300);
    return () => clearTimeout(timer);
  }, [query, from, to, key]); // eslint-disable-line react-hooks/exhaustive-deps

  const listings = useQuery({ queryKey: ["listings", search, userId], queryFn: () => api.listListings(search), placeholderData: keepPreviousData });
  const recent = useQuery({ queryKey: ["listings", "recent", recentIds, userId], queryFn: () => api.listListings({ ids: recentIds }), enabled: recentIds.length > 0 });
  const recentItems = [...(recent.data?.listings ?? [])].sort((a, b) => recentIds.indexOf(a.id) - recentIds.indexOf(b.id)).slice(0, 4);

  const items = listings.data?.listings ?? [];
  const narrowed = hasSearchTerms(search);
  const filterCount = (search.sort ? 1 : 0) + (search.conditions ? 1 : 0) + (search.availableOnly ? 1 : 0) + (search.minPrice !== undefined || search.maxPrice !== undefined ? 1 : 0);

  const save = useMutation({
    mutationFn: () => api.saveSearch({ ...search, name: (search.q || search.category || search.conditions?.join(", ") || "My search").slice(0, 60) }),
    onSuccess: () => {
      setSavedKey(key);
      toast("Search saved. You'll find it under Saved.");
    },
    onError: (error) => toast(error instanceof ApiError && error.status === 409 ? "You have 20 saved searches. Remove one under Saved first." : "We couldn't save that search. Try again."),
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <h1 className="sr-only">Second Try by Vedoy: the shop</h1>
      <div className="flex gap-2">
        <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search phones, laptops, cameras…" aria-label="Search the shop" maxLength={80} className="h-12 rounded-xl border-transparent bg-muted px-4 text-base md:text-base" />
        <button
          type="button"
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((open) => !open)}
          className={cn("flex h-12 shrink-0 items-center gap-2 rounded-xl px-4 text-[15px] font-semibold lg:hidden", filtersOpen || filterCount > 0 ? "bg-primary text-primary-foreground" : "bg-tint text-tint-foreground")}
        >
          <SlidersHorizontal className="size-5" />
          {filterCount > 0 ? `Filters (${filterCount})` : "Filters"}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Category">
        {[undefined, ...CATEGORIES].map((c) => {
          const selected = search.category === c;
          return (
            <button
              key={c ?? "all"}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                const { category: _category, ...rest } = url;
                change(c ? { ...rest, category: c } : rest);
              }}
              className={cn(pill, selected ? "bg-primary text-primary-foreground" : "bg-tint text-tint-foreground hover:bg-primary/15")}
            >
              {c ?? "All"}
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className={cn("space-y-6 self-start rounded-2xl bg-card p-5 lg:sticky lg:top-24 lg:block", filtersOpen ? "block" : "hidden")} aria-label="Filters">
          <fieldset className="space-y-2">
            <legend className="pb-2 text-[15px] font-semibold text-foreground">Sort by</legend>
            {SORT_LABELS.map((option) => (
              <label key={option.value} className="flex cursor-pointer items-center gap-2 text-[15px] text-foreground">
                <input type="radio" name="sort" className="size-4 accent-primary" checked={(search.sort ?? "newest") === option.value} onChange={() => set({ sort: option.value })} />
                {option.label}
              </label>
            ))}
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="pb-2 text-[15px] font-semibold text-foreground">Condition</legend>
            {CONDITIONS.map((c) => {
              const checked = search.conditions?.includes(c) ?? false;
              return (
                <label key={c} className="flex cursor-pointer items-center gap-2 text-[15px] text-foreground">
                  <input type="checkbox" className="size-4 accent-primary" checked={checked} onChange={() => set({ cond: checked ? (search.conditions ?? []).filter((x) => x !== c) : [...(search.conditions ?? []), c] })} />
                  {c}
                </label>
              );
            })}
          </fieldset>
          <fieldset>
            <legend className="pb-2 text-[15px] font-semibold text-foreground">Price in kr</legend>
            <div className="flex gap-2">
              <Input inputMode="numeric" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="From" maxLength={7} aria-label="Lowest price in kroner" className="bg-background" />
              <Input inputMode="numeric" value={to} onChange={(e) => setTo(e.target.value)} placeholder="To" maxLength={7} aria-label="Highest price in kroner" className="bg-background" />
            </div>
          </fieldset>
          <label className="flex cursor-pointer items-center gap-2 text-[15px] text-foreground">
            <input type="checkbox" className="size-4 accent-primary" checked={search.availableOnly ?? false} onChange={() => set({ avail: !search.availableOnly })} />
            Hide reserved items
          </label>
          {filterCount > 0 ? (
            <button
              type="button"
              onClick={() => {
                setFrom("");
                setTo("");
                change({ ...(search.q ? { q: search.q } : {}), ...(search.category ? { category: search.category } : {}) });
              }}
              className="text-[15px] font-semibold text-primary hover:underline"
            >
              Clear filters
            </button>
          ) : null}
        </aside>

        <section className="min-w-0 space-y-6" aria-label="Items">
          {narrowed ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[15px] text-muted-foreground">{listings.data ? `${items.length} ${items.length === 1 ? "item" : "items"} · ${searchSummary(search)}` : searchSummary(search)}</p>
              {session ? (
                <button type="button" disabled={save.isPending || savedKey === key} onClick={() => save.mutate()} className="flex min-h-10 items-center gap-2 rounded-full bg-tint px-4 text-[15px] font-semibold text-tint-foreground hover:bg-primary/15 disabled:opacity-70">
                  {savedKey === key ? <Check className="size-4" /> : <Bookmark className="size-4" />}
                  {savedKey === key ? "Saved" : "Save search"}
                </button>
              ) : (
                <Link to="/auth" search={{ redirect: "/" }} className="flex min-h-10 items-center gap-2 rounded-full bg-tint px-4 text-[15px] font-semibold text-tint-foreground hover:bg-primary/15">
                  <Bookmark className="size-4" />
                  Sign in to save search
                </Link>
              )}
            </div>
          ) : recentItems.length > 0 ? (
            <div className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-foreground">Recently viewed</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {recentItems.map((item) => (
                  <ListingCard key={item.id} item={item} />
                ))}
              </div>
              <h2 className="pt-4 font-display text-lg font-semibold text-foreground">All items</h2>
            </div>
          ) : null}
          {items.some((item) => item.isExample) ? <p className="text-sm text-muted-foreground">Example items, shown until Vedoy adds its own.</p> : null}
          {listings.data === undefined ? (
            listings.isError ? (
              <LoadFailed what="the shop" onRetry={() => void listings.refetch()} />
            ) : (
              <ListingGridSkeleton />
            )
          ) : items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-[17px] text-foreground">Nothing here right now.</p>
              <p className="mt-1 text-[15px] text-muted-foreground">{filterCount > 0 ? "Try fewer filters, or another search or category." : "Try another search or category. New items arrive every week."}</p>
            </div>
          ) : (
            <ListingGrid items={items} />
          )}
        </section>
      </div>
    </main>
  );
}
