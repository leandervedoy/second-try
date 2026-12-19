import { Image } from "expo-image";
import { Text, View } from "react-native";

import { cn } from "@/lib/utils";
import { kr, SHIPPING_NOTE, statusText, STEPS, type SellRequest } from "@/lib/vedoy";

/** One sent-in item: its photo, where it is on the loop, and the share once it sells. */
export function RequestRow({ request }: { request: SellRequest }) {
  const text = statusText(request.status);
  const at = STEPS.indexOf(request.status as (typeof STEPS)[number]);
  const declined = request.status === "declined";
  return (
    <View className="flex-row gap-item px-margin py-item" accessible accessibilityLabel={`${request.title}. ${text.label}.`}>
      <View className="h-[72px] w-[72px] overflow-hidden rounded-control bg-muted">
        {request.imageUrl ? <Image source={{ uri: request.imageUrl }} style={{ width: 72, height: 72 }} contentFit="cover" transition={200} /> : null}
      </View>
      <View className="flex-1 gap-inline">
        <Text numberOfLines={1} className="text-[17px] font-semibold text-foreground">
          {request.title}
        </Text>
        <Text className={cn("text-[15px] font-semibold", declined ? "text-muted-foreground" : "text-primary")}>{text.label}</Text>
        {declined ? null : (
          <View className="flex-row gap-inline py-inline">
            {STEPS.map((step, i) => (
              <View key={step} className={cn("h-1 flex-1 rounded-full", i <= at ? "bg-primary" : "bg-muted")} />
            ))}
          </View>
        )}
        <Text className="text-[13px] text-muted-foreground">
          {request.payoutAmount != null
            ? `Sold for ${kr(request.salePrice ?? 0)}. Your ${request.sharePercent}% share${request.shippingCost ? `, minus ${kr(request.shippingCost)} shipping` : ""}: ${kr(request.payoutAmount)}.`
            : request.shopPrice != null
              ? `In the shop for ${kr(request.shopPrice)}. You get ${request.sharePercent}% when it sells${request.shippingCost ? `, minus ${kr(request.shippingCost)} shipping` : ""}.`
              : request.status === "approved"
                ? `${request.proposedPrice != null ? `We propose selling it for ${kr(request.proposedPrice)}. Your ${request.sharePercent}% share would be about ${kr((request.proposedPrice * request.sharePercent) / 100)}.` : `We'd like to sell this. You get ${request.sharePercent}% of the sale price.`} Send it in if that works for you. ${SHIPPING_NOTE}`
                : request.status === "arrived"
                  ? `${text.detail} You get ${request.sharePercent}% of the sale price${request.shippingCost ? `, minus ${kr(request.shippingCost)} shipping` : ""}.`
                : text.detail}
        </Text>
        {request.imageUrls.length > 1 ? (
          <View className="flex-row gap-inline">
            {request.imageUrls.slice(1).map((url, i) => (
              <Image key={url} source={{ uri: url }} style={{ width: 44, height: 44, borderRadius: 8 }} contentFit="cover" transition={200} accessibilityLabel={`Photo ${i + 2}`} />
            ))}
          </View>
        ) : null}
        {request.staffNote ? <Text className="text-[13px] text-foreground">From Vedoy: {request.staffNote}</Text> : null}
      </View>
    </View>
  );
}
