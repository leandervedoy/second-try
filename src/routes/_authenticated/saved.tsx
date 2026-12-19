import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ListingGrid, ListingGridSkeleton, LoadFailed } from "@/components/site/ListingCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, searchSummary, toShopSearch, toShopUrl, type SavedSearch } from "@/lib/site-api";

export const Route = createFileRoute("/_authenticated/saved")({
  head: () => ({ meta: [{ title: "Saved — Vedoy" }, { name: "description", content: "Your saved items and saved searches at Vedoy." }, { name: "robots", content: "noindex" }] }),
  component: Saved,
});

const HOW_ITEMS = [
  ["Find something you like", "Browse the shop or search for it, then open the item."],
  ["Click Save", "The heart button sits next to Reserve on the item's page."],
  ["Find it here again", "Saved items wait in this list until you're ready to reserve one."],
] as const;

const HOW_SEARCHES = [
  ["Search or filter in the shop", "Type what you're after, pick a category or use the filters."],
  ["Click Save search", "It appears above the items as soon as the shop is narrowed down."],
  ["Open it here any time", "One click runs the same search again with whatever is in the shop now."],
] as const;

function Guide({ title, steps }: { title: string; steps: readonly (readonly [string, string])[] }) {
  return (
    <div className="max-w-xl space-y-5 rounded-2xl bg-card p-6">
      <h2 className="font-display text-lg font-semibold text-tint-foreground">{title}</h2>
      <ol className="space-y-4">
        {steps.map(([heading, body], i) => (
          <li key={heading} className="flex gap-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tint font-display font-semibold text-tint-foreground">{i + 1}</span>
            <div>
              <p className="text-[17px] font-semibold text-foreground">{heading}</p>
              <p className="text-[15px] text-muted-foreground">{body}</p>
            </div>
          </li>
        ))}
      </ol>
      <Link to="/" className="inline-flex h-11 items-center rounded-md bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90">
        Browse the shop
      </Link>
    </div>
  );
}

function Saved() {
  const queryClient = useQueryClient();
  const favorites = useQuery({ queryKey: ["favorites"], queryFn: api.listFavorites });
  const searches = useQuery({ queryKey: ["saved-searches"], queryFn: api.listSavedSearches });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["saved-searches"] });

  const putBack = useMutation({
    mutationFn: (search: SavedSearch) => api.saveSearch({ ...toShopSearch(search), name: search.name }),
    onError: () => toast("We couldn't put that search back."),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (search: SavedSearch) => api.removeSavedSearch(search.id),
    onSuccess: (_result, search) => toast("Search removed", { action: { label: "Undo", onClick: () => putBack.mutate(search) } }),
    onError: () => toast("We couldn't remove that search. Try again."),
    onSettled: refresh,
  });

  const items = favorites.data?.listings;
  const list = searches.data?.searches;

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">Saved</h1>
      <Tabs defaultValue="items" className="mt-6">
        <TabsList>
          <TabsTrigger value="items">Items</TabsTrigger>
          <TabsTrigger value="searches">Searches</TabsTrigger>
        </TabsList>
        <TabsContent value="items" className="pt-6">
          {items === undefined ? favorites.isError ? <LoadFailed what="your saved items" onRetry={() => void favorites.refetch()} /> : <ListingGridSkeleton /> : items.length === 0 ? <Guide title="How saving works" steps={HOW_ITEMS} /> : <ListingGrid items={items} />}
        </TabsContent>
        <TabsContent value="searches" className="pt-6">
          {list === undefined ? (
            searches.isError ? (
              <LoadFailed what="your saved searches" onRetry={() => void searches.refetch()} />
            ) : (
              <div className="max-w-xl space-y-3" aria-label="Loading searches">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-16 rounded-xl bg-muted" />
                ))}
              </div>
            )
          ) : list.length === 0 ? (
            <Guide title="How saved searches work" steps={HOW_SEARCHES} />
          ) : (
            <ul className="max-w-xl space-y-3">
              {list.map((search) => (
                <li key={search.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <Link to="/" search={toShopUrl(toShopSearch(search))} className="flex min-w-0 items-center gap-4 rounded-xl bg-card p-4 hover:bg-tint">
                    <Search className="size-5 shrink-0 text-primary" />
                    <span className="min-w-0">
                      <span className="block truncate text-[17px] font-semibold text-foreground">{search.name}</span>
                      <span className="block truncate text-sm text-muted-foreground">{searchSummary(toShopSearch(search))}</span>
                    </span>
                  </Link>
                  <button type="button" aria-label={`Remove search ${search.name}`} disabled={remove.isPending} onClick={() => remove.mutate(search)} className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                    <Trash2 className="size-5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </main>
  );
}
