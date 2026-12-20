import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";

import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { Steps, type Step } from "@/components/vedoy/Steps";
import { ListingCard, ListingGridSkeleton, LoadFailed } from "@/components/vedoy/ListingCard";
import { listFavorites, listSavedSearches, removeSavedSearch, saveSearch } from "@/lib/api.gen";
import { readable, useColumns, wide } from "@/lib/layout";
import { openSearchInShop, searchSummary, toShopSearch, type SavedSearch } from "@/lib/shop-search";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { useTabInsets } from "@/lib/use-tab-insets";

const HOW = [
  { icon: "magnifyingglass", title: "Find something you like", body: "Browse the shop or search for it, then open the item." },
  { icon: "heart", title: "Tap the heart", body: "It sits at the bottom of the item's page, next to Reserve." },
  { icon: "bookmark", title: "Find it here again", body: "Saved items wait in this list until you're ready to reserve one." },
] satisfies Step[];

const HOW_SEARCHES = [
  { icon: "magnifyingglass", title: "Search or filter in the shop", body: "Type what you're after, pick a category or open Filters." },
  { icon: "bookmark", title: "Tap Save search", body: "It appears under the categories as soon as the shop is narrowed down." },
  { icon: "arrow.clockwise", title: "Open it here any time", body: "One tap runs the same search again with whatever is in the shop now." },
] satisfies Step[];

export default function SavedScreen() {
  const pad = useTabInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const { columns, width } = useColumns(150);
  const { session, loading: sessionLoading } = useSession();
  const signedIn = !!session;
  const [tab, setTab] = useState<"items" | "searches">("items");
  const { data, failed, loading, reload } = useLoad(async () => (signedIn ? (await listFavorites()).listings.filter((item) => !item.isExample) : []), String(signedIn));
  const searches = useLoad(async () => (signedIn ? (await listSavedSearches()).searches : []), String(signedIn));

  const hasSaved = signedIn && (data?.length ?? 0) > 0;

  function open(search: SavedSearch) {
    openSearchInShop(toShopSearch(search));
    router.navigate("/");
  }

  async function putBack(search: SavedSearch) {
    try {
      await saveSearch({ ...toShopSearch(search), name: search.name });
    } catch {
      toast.show({ message: "We couldn't put that search back." });
    }
    void searches.reload();
  }

  async function remove(search: SavedSearch) {
    searches.setData((searches.data ?? []).filter((s) => s.id !== search.id));
    try {
      await removeSavedSearch({ id: search.id });
      toast.show({ message: "Search removed", action: { label: "Undo", onPress: () => void putBack(search) } });
    } catch {
      toast.show({ message: "We couldn't remove that search. Try again." });
      void searches.reload();
    }
  }

  const header = (
    <View className="gap-item px-margin pb-inset pt-stack" style={readable}>
      <Text accessibilityRole="header" className="font-display text-[34px] text-foreground" style={{ lineHeight: 41, letterSpacing: -0.5 }}>
        Saved
      </Text>
      <SegmentedControl options={[{ label: "Items", value: "items" }, { label: "Searches", value: "searches" }]} value={tab} onChange={setTab} />
      {tab === "items" && hasSaved ? <Text className="text-[15px] text-muted-foreground">Tap the heart on an item's page to add it or take it off this list.</Text> : null}
    </View>
  );

  const guide = (title: string, steps: Step[], screen: string) => (
    <View className="gap-group px-margin" style={readable}>
      <View className="gap-item rounded-hero bg-card p-inset">
        <Text accessibilityRole="header" className="font-displaysemi text-[17px] text-tint-foreground">
          {title}
        </Text>
        <Steps steps={steps} screen={screen} />
      </View>
      <Button onPress={() => (signedIn ? router.navigate("/") : router.push("/sign-in"))}>{signedIn ? "Browse the shop" : "Sign in to start saving"}</Button>
    </View>
  );

  if (tab === "searches") {
    return (
      <FlatList
        key="searches"
        className="bg-background"
        data={signedIn ? (searches.data ?? []) : []}
        keyExtractor={(search) => search.id}
        renderItem={({ item: search }) => (
          <View className="flex-row items-center gap-stack px-margin" style={readable}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Open search ${search.name}`} onPress={() => open(search)} className="min-h-[60px] flex-1 flex-row items-center gap-item rounded-card bg-card p-inset active:opacity-70">
              <SymbolView {...symbolProps("magnifyingglass")} size={20} tintColor={colors.primary} />
              <View className="flex-1 gap-inline">
                <Text numberOfLines={1} className="text-[17px] font-semibold text-foreground">
                  {search.name}
                </Text>
                <Text numberOfLines={2} className="text-[13px] text-muted-foreground">
                  {searchSummary(toShopSearch(search))}
                </Text>
              </View>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove search ${search.name}`} onPress={() => void remove(search)} className="h-[44px] w-[44px] items-center justify-center rounded-full active:opacity-60">
              <SymbolView {...symbolProps("trash")} size={20} tintColor={colors.mutedForeground} />
            </Pressable>
          </View>
        )}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          sessionLoading || (signedIn && searches.data === undefined && !searches.failed) ? (
            <View className="gap-item px-margin">
              {[0, 1, 2].map((i) => (
                <View key={i} className="h-[60px] rounded-card bg-muted" />
              ))}
            </View>
          ) : searches.failed ? (
            <LoadFailed what="your saved searches" onRetry={searches.reload} />
          ) : (
            guide("How saved searches work", HOW_SEARCHES, "saved-search-steps")
          )
        }
        refreshControl={<RefreshControl refreshing={searches.loading && searches.data !== undefined} onRefresh={searches.reload} />}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...wide, paddingTop: pad.top, paddingBottom: pad.bottom + 16 }}
      />
    );
  }

  return (
    <FlatList
      key={columns}
      className="bg-background"
      data={signedIn ? (data ?? []) : []}
      numColumns={columns}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <ListingCard item={item} width={width} />}
      columnWrapperStyle={columns > 1 ? { gap: 12, paddingHorizontal: 20 } : undefined}
      ItemSeparatorComponent={() => <View style={{ height: 20 }} />}
      ListHeaderComponent={header}
      ListEmptyComponent={sessionLoading || (signedIn && data === undefined && !failed) ? <ListingGridSkeleton width={width} /> : failed ? <LoadFailed what="your saved items" onRetry={reload} /> : guide("How saving works", HOW, "saved-steps")}
      refreshControl={<RefreshControl refreshing={loading && data !== undefined} onRefresh={reload} />}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...wide, paddingTop: pad.top, paddingBottom: pad.bottom + 16 }}
    />
  );
}
