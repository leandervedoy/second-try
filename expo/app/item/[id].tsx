import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { shareListing } from "@/lib/share-listing";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { ZoomTarget } from "@/components/ui/ZoomLink";
import { LoadFailed } from "@/components/vedoy/ListingCard";
import { ListingRow } from "@/components/vedoy/ListingRow";
import { ApiError, getListing, listListings, placeBid, reserveListing, setFavorite } from "@/lib/api.gen";
import { contactVedoy } from "@/lib/contact";
import { markViewed } from "@/lib/shop-search";
import { success, tick } from "@/lib/haptics";
import { READABLE_WIDTH, WIDE_WIDTH } from "@/lib/layout";
import { useSession } from "@/lib/supabase-auth";
import { usePop } from "@/lib/press";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { BID_STEP, conditionInfo, CONTACT_EMAIL, kr, timeLeft } from "@/lib/vedoy";

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const { width } = useWindowDimensions();
  // On a desktop browser or a wide tablet the photo sits beside the details instead of above them.
  const twoColumns = width >= 900;
  const size = twoColumns ? Math.min(480, (Math.min(width, WIDE_WIDTH) - 72) / 2) : Math.min(width, READABLE_WIDTH);
  const [bidText, setBidText] = useState("");
  const [confirmingBid, setConfirmingBid] = useState<number | null>(null);
  const { session } = useSession();
  const signedIn = !!session;
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState(false);
  const { data: item, setData, failed, reload } = useLoad(async () => {
    try {
      const listing = await getListing({ id });
      return listing.isExample ? null : listing;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  }, `${id}|${signedIn}`);
  const category = item?.category;
  const similar = useLoad(async () => (category ? (await listListings({ category, exclude: id, limit: 8 })).listings.filter((item) => !item.isExample) : []), `${id}|${category ?? ""}`);
  // The bid confirmation makes the bottom bar taller; messages stay above it.
  useToastClearance(confirmingBid !== null ? 130 : 76);

  useEffect(() => {
    if (item) markViewed(item.id);
  }, [item?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function share() {
    if (!item) return;
    try {
      const copied = await shareListing(item.id, `${item.title}, ${kr(item.price)} at Second Try by Vedoy`);
      if (copied) toast.show({ message: "Link copied" });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      toast.show({ message: "Sharing isn't available here." });
    }
  }
  const heart = usePop();

  async function toggleSaved() {
    if (!item) return;
    if (!signedIn) return router.push("/sign-in");
    const saved = !item.saved;
    tick();
    if (saved) heart.pop();
    setData({ ...item, saved });
    try {
      await setFavorite({ listingId: item.id, saved });
    } catch {
      setData({ ...item, saved: !saved });
      toast.show({ message: "We couldn't save that. Try again." });
    }
  }

  async function reserve() {
    if (!item) return;
    if (!signedIn) return router.push("/sign-in");
    setBusy(true);
    try {
      const { reserved } = await reserveListing({ listingId: item.id });
      if (reserved) {
        success();
        setMine(true);
        setData({ ...item, status: "reserved" });
      } else {
        toast.show({ message: "Someone else just reserved this item." });
        void reload();
      }
    } catch {
      toast.show({ message: "We couldn't reserve it. Try again." });
    } finally {
      setBusy(false);
    }
  }

  const bidding = item?.bidding ?? null;

  function askToBid() {
    if (!item || !bidding) return;
    if (!signedIn) return router.push("/sign-in");
    const amount = Number(bidText.replace(/[^\d]/g, ""));
    if (!amount || amount < bidding.minNextBid) return toast.show({ message: `Bid at least ${kr(bidding.minNextBid)}.` });
    setConfirmingBid(amount);
  }

  async function bid(amount: number) {
    if (!item) return;
    setBusy(true);
    try {
      const { result, listing } = await placeBid({ listingId: item.id, amount });
      setData(listing);
      setConfirmingBid(null);
      if (result === "placed") {
        success();
        setBidText("");
        toast.show({ message: `Your bid of ${kr(amount)} is in.` });
      } else if (result === "too_low") {
        toast.show({ message: listing.bidding ? `Someone bid higher. Bid at least ${kr(listing.bidding.minNextBid)}.` : "That bid was too low." });
      } else {
        toast.show({ message: "This bidding round is over." });
      }
    } catch {
      toast.show({ message: "We couldn't place your bid. Try again." });
    } finally {
      setBusy(false);
    }
  }

  if (item === null) {
    return (
      <View className="flex-1 items-center justify-center gap-item bg-background px-margin">
        <Text className="text-[17px] text-foreground">This product is no longer available.</Text>
        <Button onPress={() => router.replace("/")}>Back to shop</Button>
      </View>
    );
  }

  if (!item) {
    return (
      <View className="flex-1 bg-background">
        <ZoomTarget style={{ width: size, height: size, alignSelf: "center" }}>
          <View className="flex-1 bg-muted" />
        </ZoomTarget>
        {failed ? <LoadFailed what="this item" onRetry={reload} /> : <View className="m-margin h-8 w-40 rounded bg-muted" />}
      </View>
    );
  }

  const won = bidding !== null && !bidding.open && bidding.bidCount > 0;
  const photo = (
    <ZoomTarget style={{ width: size, height: size, alignSelf: twoColumns ? "flex-start" : "center" }}>
      {item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={{ width: size, height: size, borderRadius: twoColumns ? 20 : 0 }} contentFit="cover" /> : <View className="flex-1 bg-muted" />}
    </ZoomTarget>
  );
  const details = (
    <View className={twoColumns ? "flex-1 gap-group" : "gap-group px-margin pt-margin"} style={twoColumns ? undefined : { width: "100%", maxWidth: READABLE_WIDTH, alignSelf: "center" }}>
      <View className="gap-stack">
        {bidding?.open ? <Text className="text-[15px] font-semibold text-muted-foreground">{bidding.highestBid != null ? "Highest bid" : "Starting price"}</Text> : null}
        <Text className="font-display text-[34px] text-primary" style={{ lineHeight: 41, letterSpacing: -0.5 }}>
          {kr(bidding && bidding.highestBid != null ? bidding.highestBid : item.price)}
        </Text>
        <Text accessibilityRole="header" className="text-[22px] font-semibold text-foreground" style={{ lineHeight: 28 }}>
          {item.title}
        </Text>
        <Text className="text-[15px] text-muted-foreground">
          {item.category} · Condition: {item.condition}
        </Text>
        {conditionInfo(item.condition) ? <Text className="text-[15px] text-muted-foreground">{conditionInfo(item.condition)?.detail.split(" The more")[0]}</Text> : null}
      </View>
      {bidding && (bidding.open || won) ? (
        <View className="gap-stack rounded-card bg-tint p-inset">
          <Text accessibilityRole="header" className="font-displaysemi text-[17px] text-tint-foreground">
            {bidding.open ? "Bidding round" : "Bidding has ended"}
          </Text>
          <Text className="text-[15px] text-foreground">
            {bidding.bidCount === 0 ? `No bids yet. Starts at ${kr(item.price)}.` : `${bidding.open ? "Highest bid" : "Winning bid"} ${kr(bidding.highestBid ?? item.price)} · ${bidding.bidCount === 1 ? "1 bid" : `${bidding.bidCount} bids`}`}
          </Text>
          {bidding.open ? (
            <Text className="text-[15px] text-foreground">
              {timeLeft(bidding.endsAt)} · ends {new Date(bidding.endsAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
            </Text>
          ) : null}
          {bidding.leading ? <Text className="text-[15px] font-semibold text-tint-foreground">{bidding.open ? "You have the highest bid." : `You won. Vedoy will email you at ${session?.user.email} to arrange payment and delivery.`}</Text> : null}
          {bidding.open ? <Text className="text-[13px] text-muted-foreground">Each bid must be at least {BID_STEP} kr above the highest. A bid is binding: if yours is highest when the round ends, Vedoy emails you to arrange payment and delivery.</Text> : null}
        </View>
      ) : null}
      <View className="flex-row items-center gap-item">
        <View className="h-[44px] w-[44px] items-center justify-center rounded-full bg-tint">
          <SymbolView {...symbolProps("checkmark.circle")} size={22} tintColor={colors.primary} />
        </View>
        <Text className="flex-1 text-[15px] text-foreground">Cleaned, tested and sold by Vedoy.</Text>
      </View>
      {item.description ? (
        <View className="gap-stack">
          <Text accessibilityRole="header" className="font-displaysemi text-[17px] text-foreground">
            What we did and what to know
          </Text>
          <Text className="text-[17px] text-foreground" style={{ lineHeight: 24 }}>
            {item.description}
          </Text>
        </View>
      ) : null}
      <View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void contactVedoy(`Question about ${item.title}`).then((opened) => {
              if (!opened) toast.show({ message: `Email us at ${CONTACT_EMAIL}` });
            });
          }}
          className="min-h-[44px] flex-row items-center gap-stack active:opacity-60"
        >
          <SymbolView {...symbolProps("envelope")} size={20} tintColor={colors.primary} />
          <Text className="text-[15px] font-semibold text-primary">Ask Vedoy about this item</Text>
        </Pressable>
        <Text accessibilityRole="link" onPress={() => router.push({ pathname: "/policy/[id]", params: { id: "returns" } })} className="min-h-[44px] py-item text-[15px] font-semibold text-primary">
          Returns and your money back
        </Text>
      </View>
      {mine ? (
        <View className="gap-stack rounded-card bg-tint p-inset">
          <Text className="font-displaysemi text-[17px] text-foreground">Reserved for you</Text>
          <Text className="text-[15px] text-foreground">Vedoy will email you at {session?.user.email} to arrange payment and delivery.</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 96 + insets.bottom }}>
        {twoColumns ? (
          <View className="flex-row gap-pause px-margin pt-margin" style={{ width: "100%", maxWidth: WIDE_WIDTH, alignSelf: "center" }}>
            {photo}
            {details}
          </View>
        ) : (
          <>
            {photo}
            {details}
          </>
        )}
        <View className="pt-group" style={{ width: "100%", maxWidth: twoColumns ? WIDE_WIDTH : READABLE_WIDTH, alignSelf: "center" }}>
          <ListingRow title="Similar items" items={similar.data ?? []} />
        </View>
      </ScrollView>
      <View className="absolute bottom-0 left-0 right-0 border-t-hairline border-border bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 12 }}>
        {confirmingBid !== null ? (
          <View className="gap-stack" style={{ width: "100%", maxWidth: READABLE_WIDTH - 40, alignSelf: "center" }}>
            <Text className="text-[15px] text-foreground">Bid {kr(confirmingBid)}? A bid is binding and can't be taken back.</Text>
            <View className="flex-row gap-item">
              <Button variant="tinted" className="min-h-[50px] flex-1" disabled={busy} onPress={() => setConfirmingBid(null)}>
                Cancel
              </Button>
              <Button className="min-h-[50px] flex-1" disabled={busy} onPress={() => void bid(confirmingBid)}>
                {busy ? "Bidding…" : "Confirm bid"}
              </Button>
            </View>
          </View>
        ) : (
          <View className="flex-row gap-item" style={{ width: "100%", maxWidth: READABLE_WIDTH - 40, alignSelf: "center" }}>
            <Pressable accessibilityRole="button" accessibilityLabel={item.saved ? "Remove from saved" : "Save"} onPress={toggleSaved} className="h-[50px] w-[50px] items-center justify-center rounded-control bg-tint active:opacity-70">
              <Animated.View style={heart.style}>
                <SymbolView {...symbolProps(item.saved ? "heart.fill" : "heart")} size={24} tintColor={item.saved ? colors.primary : colors.foreground} />
              </Animated.View>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Share this item" onPress={share} className="h-[50px] w-[50px] items-center justify-center rounded-control bg-tint active:opacity-70">
              <SymbolView {...symbolProps("square.and.arrow.up")} size={22} tintColor={colors.foreground} />
            </Pressable>
            {bidding?.open && item.status === "available" ? (
              <>
                <View className="flex-1">
                  <Input value={bidText} onChangeText={setBidText} placeholder={`${kr(bidding.minNextBid)} or more`} keyboardType="number-pad" maxLength={8} className="min-h-[50px]" accessibilityLabel="Your bid in kroner" />
                </View>
                <Button className="min-h-[50px]" onPress={askToBid}>
                  Bid
                </Button>
              </>
            ) : item.status === "available" ? (
              <Button className="min-h-[50px] flex-1" disabled={busy} onPress={reserve}>
                {busy ? "Reserving…" : "Reserve this item"}
              </Button>
            ) : (
              <View className="min-h-[50px] flex-1 items-center justify-center rounded-control bg-muted px-4">
                <Text className="text-[17px] font-semibold text-muted-foreground">{item.status === "sold" ? "Sold" : mine ? "Reserved for you" : won ? "Bidding ended" : "Reserved"}</Text>
              </View>
            )}
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
