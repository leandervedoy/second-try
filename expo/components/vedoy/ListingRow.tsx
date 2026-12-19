import { FlatList, Text, View } from "react-native";

import type { Listing } from "@/lib/vedoy";

import { ListingCard } from "./ListingCard";

/** A titled row of items that scrolls sideways, such as "Recently viewed" or "Similar items". Renders nothing when empty. */
export function ListingRow({ title, items }: { title: string; items: readonly Listing[] }) {
  if (items.length === 0) return null;
  return (
    <View className="gap-item">
      <Text accessibilityRole="header" className="px-margin font-displaysemi text-[17px] text-foreground">
        {title}
      </Text>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ListingCard item={item} width={140} />}
        ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20 }}
      />
    </View>
  );
}
