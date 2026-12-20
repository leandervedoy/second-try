import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { ListingRow } from "@/components/vedoy/ListingRow";
import { LoopMark } from "@/components/vedoy/LoopMark";
import { ListingCard, ListingGridSkeleton, LoadFailed } from "@/components/vedoy/ListingCard";
import { listListings, saveSearch } from "@/lib/api.gen";
import { searchSummary, takePendingSearch, useRecentlyViewed, type ShopSearch } from "@/lib/shop-search";
import { useSession } from "@/lib/supabase-auth";
import { useColumns, wide } from "@/lib/layout";
import { useLoad } from "@/lib/use-load";
import { useTabInsets } from "@/lib/use-tab-insets";
import { cn } from "@/lib/utils";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { CATEGORIES, CONDITIONS, LISTING_SORTS, type Condition, type ListingSort } from "@/lib/vedoy";
import { useWelcomeSeen } from "@/lib/welcome";

// The welcome pages open once per launch, the first time the shop shows for someone who has not seen them.
let welcomeOpened = false;

const chip = "min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-4";
const chipText = "text-[15px] font-semibold";
const digits = (text: string) => (text.replace(/[^\d]/g, "") ? Number(text.replace(/[^\d]/g, "")) : undefined);

export default function ShopScreen() {
  const pad = useTabInsets();
  const { columns, width } = useColumns(150);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const colors = useThemeColors();
  const seen = useWelcomeSeen();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sort, setSort] = useState<ListingSort>("newest");
  const [conditions, setConditions] = useState<readonly Condition[]>([]);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [fromText, setFromText] = useState("");
  const [toText, setToText] = useState("");
  const [range, setRange] = useState<{ min?: number; max?: number }>({});

  useFocusEffect(
    useCallback(() => {
      if (seen !== false || welcomeOpened) return;
      welcomeOpened = true;
      router.push("/welcome");
    }, [seen]),
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(text.trim());
      const min = digits(fromText);
      const max = digits(toText);
      setRange({ ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}) });
    }, 300);
    return () => clearTimeout(timer);
  }, [text, fromText, toText]);

  const filterCount = (sort !== "newest" ? 1 : 0) + (conditions.length > 0 ? 1 : 0) + (availableOnly ? 1 : 0) + (range.min !== undefined || range.max !== undefined ? 1 : 0);

  const toast = useToast();
  const { session } = useSession();
  const recentIds = useRecentlyViewed();
  const [saving, setSaving] = useState(false);
  const [savedKey, setSavedKey] = useState<string | null>(null);

  // A saved search opened from the Saved tab replaces whatever the shop was narrowed by.
  useFocusEffect(
    useCallback(() => {
      const next = takePendingSearch();
      if (!next) return;
      setText(next.q ?? "");
      setQ(next.q ?? "");
      setCategory(next.category ?? null);
      setConditions(CONDITIONS.filter((c) => next.conditions?.includes(c)));
      setAvailableOnly(next.availableOnly ?? false);
      setFromText(next.minPrice !== undefined ? String(next.minPrice) : "");
      setToText(next.maxPrice !== undefined ? String(next.maxPrice) : "");
      setRange({ ...(next.minPrice !== undefined ? { min: next.minPrice } : {}), ...(next.maxPrice !== undefined ? { max: next.maxPrice } : {}) });
      setSort(next.sort ?? "newest");
    }, []),
  );

  const current: ShopSearch = {
    ...(q ? { q } : {}),
    ...(category ? { category } : {}),
    ...(conditions.length > 0 ? { conditions: [...conditions] } : {}),
    ...(range.min !== undefined ? { minPrice: range.min } : {}),
    ...(range.max !== undefined ? { maxPrice: range.max } : {}),
    ...(availableOnly ? { availableOnly } : {}),
    ...(sort !== "newest" ? { sort } : {}),
  };
  const currentKey = JSON.stringify(current);
  // Sorting alone is not a search worth keeping; the backend holds the same rule (src/lib/saved-search.ts).
  const narrowed = Boolean(q || category || conditions.length > 0 || range.min !== undefined || range.max !== undefined || availableOnly);

  async function saveCurrent() {
    if (!session) return router.push("/sign-in");
    setSaving(true);
    try {
      await saveSearch({ ...current, name: (q || category || conditions.join(", ") || "My search").slice(0, 60) });
      setSavedKey(currentKey);
      toast.show({ message: "Search saved. You'll find it under Saved." });
    } catch (error) {
      const full = error instanceof Error && /Remove one first/.test(error.message);
      toast.show({ message: full ? "You have 20 saved searches. Remove one under Saved first." : "We couldn't save that search. Try again." });
    } finally {
      setSaving(false);
    }
  }

  const recent = useLoad(async () => (recentIds.length > 0 ? (await listListings({ ids: [...recentIds] })).listings : []), recentIds.join(","));
  const recentItems = [...(recent.data ?? [])].sort((a, b) => recentIds.indexOf(a.id) - recentIds.indexOf(b.id));

  function clearFilters() {
    setSort("newest");
    setConditions([]);
    setAvailableOnly(false);
    setFromText("");
    setToText("");
  }

  const { data, failed, loading, reload } = useLoad(
    () => listListings(current),
    currentKey,
  );
  const items = data?.listings ?? [];
  const hasExamples = items.some((i) => i.isExample);

  const header = (
    <View className="gap-item pb-inset">
      <View className="flex-row items-center justify-between px-margin pt-stack">
        <View accessible accessibilityRole="header" accessibilityLabel="Second Try by vedoy" className="flex-1 flex-row flex-wrap items-center gap-x-stack">
          <Text className="font-display text-[32px] text-foreground" style={{ lineHeight: 41, letterSpacing: -0.5 }}>
            Second Try
          </Text>
          <View className="flex-row items-center gap-inline pt-stack">
            <Text className="font-displaysemi text-[15px] text-primary">by</Text>
            <Image source={require("../../assets/wordmark-black.png")} style={{ width: 52, height: 22 }} contentFit="contain" />
          </View>
        </View>
        <LoopMark turning={loading} />
      </View>
      <View className="flex-row items-center gap-stack px-margin">
        <View className="flex-1">
          <Input value={text} onChangeText={setText} placeholder="Search phones, laptops, cameras…" returnKeyType="search" autoCorrect={false} accessibilityLabel="Search the shop" />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={filterCount > 0 ? `Filters, ${filterCount} on` : "Filters"}
          accessibilityState={{ expanded: filtersOpen }}
          onPress={() => setFiltersOpen((open) => !open)}
          className={cn("min-h-[44px] flex-row items-center justify-center gap-inline rounded-control px-item", filtersOpen || filterCount > 0 ? "bg-primary" : "bg-tint active:opacity-70")}
        >
          <SymbolView {...symbolProps("slider.horizontal.3")} size={20} tintColor={filtersOpen || filterCount > 0 ? colors.primaryForeground : colors.primary} />
          <Text className={cn(chipText, filtersOpen || filterCount > 0 ? "text-primary-foreground" : "text-tint-foreground")}>{filterCount > 0 ? `Filters (${filterCount})` : "Filters"}</Text>
        </Pressable>
      </View>
      {filtersOpen ? (
        <View className="mx-margin gap-inset rounded-card bg-card p-inset">
          <View className="gap-stack">
            <Text className="text-[15px] font-semibold text-foreground">Sort by</Text>
            <View className="flex-row flex-wrap gap-stack">
              {LISTING_SORTS.map((option) => {
                const selected = sort === option.value;
                return (
                  <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => setSort(option.value)} className={cn(chip, selected ? "bg-primary" : "bg-background active:opacity-70")}>
                    <Text className={cn(chipText, selected ? "text-primary-foreground" : "text-foreground")}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View className="gap-stack">
            <Text className="text-[15px] font-semibold text-foreground">Condition</Text>
            <View className="flex-row flex-wrap gap-stack">
              {CONDITIONS.map((c) => {
                const selected = conditions.includes(c);
                return (
                  <Pressable
                    key={c}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={`Condition ${c}`}
                    onPress={() => setConditions((current) => (current.includes(c) ? current.filter((x) => x !== c) : [...current, c]))}
                    className={cn(chip, selected ? "bg-primary" : "bg-background active:opacity-70")}
                  >
                    <Text className={cn(chipText, selected ? "text-primary-foreground" : "text-foreground")}>{c}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View className="gap-stack">
            <Text className="text-[15px] font-semibold text-foreground">Price in kr</Text>
            <View className="flex-row items-center gap-stack">
              <View className="flex-1">
                <Input value={fromText} onChangeText={setFromText} placeholder="From" keyboardType="number-pad" maxLength={7} accessibilityLabel="Lowest price in kroner" />
              </View>
              <View className="flex-1">
                <Input value={toText} onChangeText={setToText} placeholder="To" keyboardType="number-pad" maxLength={7} accessibilityLabel="Highest price in kroner" />
              </View>
            </View>
          </View>
          <View className="flex-row flex-wrap items-center justify-between gap-stack">
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: availableOnly }} onPress={() => setAvailableOnly((on) => !on)} className={cn(chip, availableOnly ? "bg-primary" : "bg-background active:opacity-70")}>
              <Text className={cn(chipText, availableOnly ? "text-primary-foreground" : "text-foreground")}>Hide reserved items</Text>
            </Pressable>
            {filterCount > 0 ? (
              <Pressable accessibilityRole="button" onPress={clearFilters} className="min-h-[44px] items-center justify-center px-stack active:opacity-60">
                <Text className="text-[15px] font-semibold text-primary">Clear filters</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }} keyboardShouldPersistTaps="handled">
        {[null, ...CATEGORIES].map((c) => {
          const selected = category === c;
          return (
            <Pressable
              key={c ?? "all"}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setCategory(c)}
              className={cn("min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-4", selected ? "bg-primary" : "bg-tint active:opacity-70")}
            >
              <Text className={cn("text-[15px] font-semibold", selected ? "text-primary-foreground" : "text-tint-foreground")}>{c ?? "All"}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {narrowed ? (
        <View className="flex-row items-center justify-between gap-stack px-margin">
          <Text className="flex-1 text-[15px] text-muted-foreground" numberOfLines={2}>
            {data ? `${items.length} ${items.length === 1 ? "item" : "items"} · ${searchSummary(current)}` : searchSummary(current)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={savedKey === currentKey ? "Search saved" : "Save this search"}
            disabled={saving || savedKey === currentKey}
            onPress={saveCurrent}
            className="min-h-[44px] flex-row items-center justify-center gap-inline rounded-full bg-tint px-item active:opacity-70"
          >
            <SymbolView {...symbolProps(savedKey === currentKey ? "checkmark.circle" : "bookmark")} size={18} tintColor={colors.primary} />
            <Text className="text-[15px] font-semibold text-tint-foreground">{savedKey === currentKey ? "Saved" : "Save search"}</Text>
          </Pressable>
        </View>
      ) : (
        <ListingRow title="Recently viewed" items={recentItems} />
      )}
      {!narrowed && recentItems.length > 0 ? (
        <Text accessibilityRole="header" className="px-margin font-displaysemi text-[17px] text-foreground">
          All items
        </Text>
      ) : null}
      {hasExamples ? <Text className="px-margin text-[13px] text-muted-foreground">Example items, shown until Vedoy adds its own.</Text> : null}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <FlatList
        key={columns}
        data={items}
        numColumns={columns}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ListingCard item={item} width={width} />}
        columnWrapperStyle={columns > 1 ? { gap: 12, paddingHorizontal: 20 } : undefined}
        ItemSeparatorComponent={() => <View style={{ height: 20 }} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          data === undefined ? (
            failed ? (
              <LoadFailed what="the shop" onRetry={reload} />
            ) : (
              <ListingGridSkeleton width={width} />
            )
          ) : (
            <View className="items-center gap-stack px-margin py-pause">
              <Text className="text-center text-[17px] text-foreground">Nothing here right now.</Text>
              <Text className="text-center text-[15px] text-muted-foreground">{filterCount > 0 ? "Try fewer filters, or another search or category." : "Try another search or category. New items arrive every week."}</Text>
            </View>
          )
        }
        refreshControl={<RefreshControl refreshing={loading && data !== undefined} onRefresh={reload} />}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...wide, paddingTop: pad.top, paddingBottom: pad.bottom + 16 }}
      />
    </KeyboardAvoidingView>
  );
}
