import { router } from "expo-router";
import { FlatList, RefreshControl, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { LoadFailed } from "@/components/vedoy/ListingCard";
import { Steps, type Step } from "@/components/vedoy/Steps";
import { RequestRow } from "@/components/vedoy/RequestRow";
import { listMySellRequests } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { useSession } from "@/lib/supabase-auth";
import { useLoad } from "@/lib/use-load";
import { useTabInsets } from "@/lib/use-tab-insets";
import { SHARE_MAX_PERCENT, SHARE_MIN_PERCENT, SHIPPING_NOTE } from "@/lib/vedoy";

const HOW = [
  { icon: "camera", title: "Tell us what you have", body: "Photos and a few words about the wear are enough." },
  { icon: "tag", title: "We propose a price and your share", body: "You choose whether to send it in." },
  { icon: "shippingbox", title: "Send it to us", body: SHIPPING_NOTE },
  { icon: "arrow.triangle.2.circlepath", title: `Get ${SHARE_MIN_PERCENT}–${SHARE_MAX_PERCENT}% when it sells`, body: "A better condition means a higher price and a bigger share." },
] satisfies Step[];

export default function SellScreen() {
  const pad = useTabInsets();
  const { session } = useSession();
  const signedIn = !!session;
  const { data, failed, loading, reload } = useLoad(async () => (signedIn ? (await listMySellRequests()).requests : []), String(signedIn));
  const requests = signedIn ? (data ?? []) : [];

  const header = (
    <View className="gap-group px-margin pb-inset pt-stack">
      <View className="gap-stack">
        <Text accessibilityRole="header" className="font-display text-[34px] text-foreground" style={{ lineHeight: 41, letterSpacing: -0.5 }}>
          Give it a second try
        </Text>
        <Text className="text-[17px] text-muted-foreground" style={{ lineHeight: 22 }}>
          Send us the tech you no longer use. We do the selling.
        </Text>
      </View>
      <View className="rounded-hero bg-card p-inset">
        <Steps steps={HOW} screen="send-in-steps" />
      </View>
      <Button onPress={() => router.push(signedIn ? "/send-in" : "/sign-in")}>Send in an item</Button>
      {requests.length > 0 ? (
        <Text accessibilityRole="header" className="font-displaysemi text-[22px] text-foreground">
          Your items
        </Text>
      ) : null}
    </View>
  );

  return (
    <FlatList
      className="bg-background"
      data={requests}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <RequestRow request={item} />}
      ItemSeparatorComponent={() => <View className="ml-[104px] mr-margin h-hairline bg-border" />}
      ListHeaderComponent={header}
      ListFooterComponent={signedIn && failed ? <LoadFailed what="your items" onRetry={reload} /> : undefined}
      refreshControl={<RefreshControl refreshing={loading && data !== undefined} onRefresh={reload} />}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingTop: pad.top, paddingBottom: pad.bottom + 16 }}
    />
  );
}
