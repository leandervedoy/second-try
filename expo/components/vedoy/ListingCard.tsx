import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { Text, View } from "react-native";

import { ZoomLink } from "@/components/ui/ZoomLink";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { kr, type Listing } from "@/lib/vedoy";

export function ListingCard({ item, width }: { item: Listing; width: number }) {
  const colors = useThemeColors();
  return (
    <ZoomLink href={{ pathname: "/item/[id]", params: { id: item.id } }} accessibilityLabel={`${item.title}, ${kr(item.price)}, ${item.condition}`} style={{ width }}>
      <View className="overflow-hidden rounded-card bg-card" style={{ width, height: width }}>
        {item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={{ width, height: width }} contentFit="cover" transition={200} /> : null}
        {item.bidding?.open ? (
          <View className="absolute left-2 top-2 rounded-full bg-primary px-2 py-1">
            <Text className="text-[12px] font-semibold text-primary-foreground">Bidding</Text>
          </View>
        ) : null}
        {item.status === "reserved" ? (
          <View className="absolute left-2 top-2 rounded-full bg-background px-2 py-1">
            <Text className="text-[12px] font-semibold text-foreground">Reserved</Text>
          </View>
        ) : null}
        {item.saved ? (
          <View className="absolute right-2 top-2 h-7 w-7 items-center justify-center rounded-full bg-background">
            <SymbolView {...symbolProps("heart.fill")} size={15} tintColor={colors.primary} />
          </View>
        ) : null}
      </View>
      <View className="gap-inline pt-stack">
        <Text className="font-display text-[17px] text-primary" style={{ lineHeight: 22 }}>
          {kr(item.bidding?.open ? (item.bidding.highestBid ?? item.price) : item.price)}
        </Text>
        <Text numberOfLines={2} className="text-[15px] text-foreground" style={{ lineHeight: 20 }}>
          {item.title}
        </Text>
        <Text className="text-[13px] text-muted-foreground">{item.bidding?.open ? `${item.condition} · ${item.bidding.bidCount === 0 ? "no bids yet" : item.bidding.bidCount === 1 ? "1 bid" : `${item.bidding.bidCount} bids`}` : item.condition}</Text>
      </View>
    </ZoomLink>
  );
}

export function ListingGridSkeleton({ width }: { width: number }) {
  return (
    <View className="flex-row flex-wrap gap-item px-margin">
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ width }}>
          <View className="rounded-card bg-muted" style={{ width, height: width }} />
          <View className="mt-stack h-5 w-24 rounded bg-muted" />
          <View className="mt-inline h-4 w-32 rounded bg-muted" />
        </View>
      ))}
    </View>
  );
}

export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <View className="items-center gap-item px-margin py-pause">
      <Text className="text-center text-[17px] text-foreground">We couldn't load {what}.</Text>
      <Text accessibilityRole="button" onPress={onRetry} className="min-h-[44px] px-4 py-3 text-[17px] font-semibold text-primary">
        Try again
      </Text>
    </View>
  );
}
