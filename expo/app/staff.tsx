import { router } from "expo-router";
import { useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, RefreshControl, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { LoadFailed } from "@/components/vedoy/ListingCard";
import { RequestRow } from "@/components/vedoy/RequestRow";
import { listListings, staffListAuctions, staffListRequests, staffListReservations, staffResolveAuction, staffResolveReservation, staffUpdateRequest, type StaffUpdateRequestInput } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { useLoad } from "@/lib/use-load";
import { conditionInfo, kr, SHARE_MAX_PERCENT, SHARE_MIN_PERCENT, timeLeft, type SellRequest } from "@/lib/vedoy";

type Action = StaffUpdateRequestInput["action"];

function RequestActions({ request, onDone }: { request: SellRequest; onDone: () => void }) {
  const toast = useToast();
  const [note, setNote] = useState("");
  const [price, setPrice] = useState("");
  const [share, setShare] = useState("");
  const [shipping, setShipping] = useState("");
  const [days, setDays] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: Action) {
    const amount = Number(price.replace(/[^\d]/g, ""));
    if (action === "approve" && !amount) return toast.show({ message: "Propose a selling price first" });
    if (action === "list" && !amount) return toast.show({ message: "Set a shop price first" });
    const percent = Number(share.replace(/[^\d]/g, ""));
    if (action === "approve" && !(percent >= SHARE_MIN_PERCENT && percent <= SHARE_MAX_PERCENT)) return toast.show({ message: `Set the seller's share, ${SHARE_MIN_PERCENT} to ${SHARE_MAX_PERCENT}%` });
    const biddingDays = Number(days.replace(/[^\d]/g, ""));
    if (action === "list" && days.trim() && !(biddingDays >= 1 && biddingDays <= 14)) return toast.show({ message: "A bidding round runs 1 to 14 days" });
    setBusy(true);
    try {
      await staffUpdateRequest({ id: request.id, action, ...(action === "approve" ? { sharePercent: percent, price: amount } : {}), ...(action === "list" ? { price: amount, ...(biddingDays ? { biddingDays } : {}) } : {}), ...(action === "arrived" && shipping.trim() ? { shippingCost: Number(shipping.replace(/[^\d]/g, "")) } : {}), ...(note.trim() ? { note: note.trim() } : {}) });
      onDone();
    } catch {
      toast.show({ message: "That didn't go through. Try again." });
    } finally {
      setBusy(false);
    }
  }

  const s = request.status;
  if (s === "declined" || s === "paid") return null;
  return (
    <View className="gap-stack px-margin pb-inset">
      <Text className="text-[13px] text-muted-foreground">
        {request.contactEmail ?? "No email"} · {request.category} · {request.condition}
        {request.askingPrice != null ? ` · hopes for ${kr(request.askingPrice)}` : ""}
      </Text>
      {request.description ? <Text className="text-[15px] text-foreground">{request.description}</Text> : null}
      {s === "received" ? <Input value={note} onChangeText={setNote} placeholder="Message to the seller, e.g. where to send it" accessibilityLabel="Message to the seller" /> : null}
      {s === "received" ? <Input value={share} onChangeText={setShare} placeholder={`Seller's share in %, ${SHARE_MIN_PERCENT} to ${SHARE_MAX_PERCENT}`} keyboardType="number-pad" maxLength={2} accessibilityLabel="Seller's share in percent" /> : null}
      {s === "received" ? <Input value={price} onChangeText={setPrice} placeholder="Proposed selling price in kr" keyboardType="number-pad" maxLength={9} accessibilityLabel="Proposed selling price in kroner" /> : null}
      {s === "received" ? <Text className="text-[13px] text-muted-foreground">{`Usual share for ${request.condition}: ${conditionInfo(request.condition) ? `${conditionInfo(request.condition)?.share[0]}–${conditionInfo(request.condition)?.share[1]}%` : `${SHARE_MIN_PERCENT}–${SHARE_MAX_PERCENT}%`}. The seller sees the price and share, then chooses whether to send it in.`}</Text> : null}
      {s === "approved" ? <Input value={shipping} onChangeText={setShipping} placeholder="Shipping Vedoy paid, in kr" keyboardType="number-pad" maxLength={6} accessibilityLabel="Shipping Vedoy paid, in kroner" /> : null}
      {s === "approved" ? <Text className="text-[13px] text-muted-foreground">This comes out of the seller's share when the item sells.</Text> : null}
      {s === "arrived" ? <Input value={price} onChangeText={setPrice} placeholder={request.proposedPrice != null ? `Shop price in kr (proposed ${request.proposedPrice})` : "Shop price in kr"} keyboardType="number-pad" accessibilityLabel="Shop price in kroner" /> : null}
      {s === "arrived" ? <Input value={days} onChangeText={setDays} placeholder="Bidding round in days, 1 to 14 (optional)" keyboardType="number-pad" maxLength={2} accessibilityLabel="Bidding round in days" /> : null}
      {s === "arrived" ? <Text className="text-[13px] text-muted-foreground">With days filled in, the shop price is the starting price and the highest bid at the deadline wins. Left empty, the item has a fixed price.</Text> : null}
      <View className="flex-row gap-stack">
        {s === "received" ? (
          <>
            <Button className="flex-1" disabled={busy} onPress={() => run("approve")}>Accept</Button>
            <Button className="flex-1" variant="tinted" disabled={busy} onPress={() => run("decline")}>Decline</Button>
          </>
        ) : null}
        {s === "approved" ? <Button className="flex-1" disabled={busy} onPress={() => run("arrived")}>It has arrived</Button> : null}
        {s === "arrived" ? <Button className="flex-1" disabled={busy} onPress={() => run("list")}>Put in the shop</Button> : null}
        {s === "listed" ? <Button className="flex-1" disabled={busy} onPress={() => run("sold")}>Mark as sold</Button> : null}
        {s === "sold" ? <Button className="flex-1" disabled={busy} onPress={() => run("paid")}>{`Paid out ${kr(request.payoutAmount ?? 0)}`}</Button> : null}
      </View>
    </View>
  );
}

export default function StaffScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [tab, setTab] = useState<"incoming" | "reserved" | "bidding">("incoming");
  const { data, failed, loading, reload } = useLoad(async () => {
    const [requests, reservations, auctions] = await Promise.all([staffListRequests(), staffListReservations(), staffListAuctions()]);
    // Older servers can still return sample auctions without an isExample flag.
    const legacy = auctions.auctions.filter((auction) => auction.isExample === undefined);
    const visible = new Set<string>();
    for (let i = 0; i < legacy.length; i += 12) {
      const ids = legacy.slice(i, i + 12).map((auction) => auction.listingId);
      const { listings } = await listListings({ ids });
      for (const item of listings) if (!item.isExample) visible.add(item.id);
    }
    return { requests: requests.requests, reservations: reservations.reservations, auctions: auctions.auctions.filter((auction) => auction.isExample === false || visible.has(auction.listingId)) };
  });

  async function resolve(listingId: string, outcome: "sold" | "released") {
    try {
      await staffResolveReservation({ listingId, outcome });
      void reload();
    } catch {
      toast.show({ message: "That didn't go through. Try again." });
    }
  }

  async function resolveAuction(listingId: string, outcome: "sold" | "released") {
    try {
      await staffResolveAuction({ listingId, outcome });
      void reload();
    } catch {
      toast.show({ message: "That didn't go through. Try again." });
    }
  }

  const header = (
    <View className="gap-item px-margin pb-item pt-stack">
      {data && !failed ? <Button onPress={() => router.push("/add-product")}>Add product</Button> : null}
      <SegmentedControl options={[{ label: "Sent in", value: "incoming" }, { label: "Reserved", value: "reserved" }, { label: "Bidding", value: "bidding" }]} value={tab} onChange={setTab} />
      {failed && !data ? <LoadFailed what="the staff lists" onRetry={reload} /> : null}
    </View>
  );
  const common = {
    className: "bg-background",
    ListHeaderComponent: header,
    refreshControl: <RefreshControl refreshing={loading && data !== undefined} onRefresh={reload} />,
    keyboardShouldPersistTaps: "handled" as const,
    contentContainerStyle: { ...readable, paddingBottom: insets.bottom + 32 },
  };
  const empty = (text: string) => (data ? <Text className="px-margin py-group text-center text-[17px] text-muted-foreground">{text}</Text> : undefined);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      {tab === "incoming" ? (
        <FlatList
          {...common}
          data={data?.requests ?? []}
          keyExtractor={(r) => r.id}
          renderItem={({ item }) => (
            <View>
              <RequestRow request={item} />
              <RequestActions request={item} onDone={reload} />
            </View>
          )}
          ListEmptyComponent={empty("Nothing has been sent in yet.")}
        />
      ) : tab === "bidding" ? (
        <FlatList
          {...common}
          data={data?.auctions ?? []}
          keyExtractor={(a) => a.listingId}
          renderItem={({ item }) => (
            <View className="gap-stack px-margin py-item">
              <Text className="text-[17px] font-semibold text-foreground">{item.title}</Text>
              <Text className="text-[15px] text-muted-foreground">
                {item.highestBid != null ? `Highest bid ${kr(item.highestBid)} · ${item.bidCount === 1 ? "1 bid" : `${item.bidCount} bids`}` : `No bids yet · starts at ${kr(item.startPrice)}`} · {item.open ? timeLeft(item.endsAt) : "Ended"}
              </Text>
              {item.leaderEmail ? <Text selectable className="text-[15px] text-foreground">Highest bidder: {item.leaderEmail}</Text> : null}
              {item.open ? null : (
                <View className="flex-row gap-stack">
                  {item.highestBid != null ? <Button className="flex-1" onPress={() => resolveAuction(item.listingId, "sold")}>{`Sold for ${kr(item.highestBid)}`}</Button> : null}
                  <Button className="flex-1" variant="tinted" onPress={() => resolveAuction(item.listingId, "released")}>Back to fixed price</Button>
                </View>
              )}
            </View>
          )}
          ListEmptyComponent={empty("No bidding rounds right now.")}
        />
      ) : (
        <FlatList
          {...common}
          data={data?.reservations ?? []}
          keyExtractor={(r) => r.listingId}
          renderItem={({ item }) => (
            <View className="gap-stack px-margin py-item">
              <Text className="text-[17px] font-semibold text-foreground">{item.title} · {kr(item.price)}</Text>
              <Text selectable className="text-[15px] text-muted-foreground">{item.contactEmail ?? "No email"}</Text>
              <View className="flex-row gap-stack">
                <Button className="flex-1" onPress={() => resolve(item.listingId, "sold")}>Mark as sold</Button>
                <Button className="flex-1" variant="tinted" onPress={() => resolve(item.listingId, "released")}>Put back in shop</Button>
              </View>
            </View>
          )}
          ListEmptyComponent={empty("No reserved items right now.")}
        />
      )}
    </KeyboardAvoidingView>
  );
}
