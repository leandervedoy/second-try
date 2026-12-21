import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { deleteAccount, getMe, listMyReservations } from "@/lib/api.gen";
import { contactVedoy } from "@/lib/contact";
import { readable } from "@/lib/layout";
import { POLICIES } from "@/lib/policies";
import { signOut, useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { useTabInsets } from "@/lib/use-tab-insets";
import { CONTACT_EMAIL, kr } from "@/lib/vedoy";

function Row({ label, onPress, destructive, icon }: { label: string; onPress: () => void; destructive?: boolean; icon?: Parameters<typeof symbolProps>[0] }) {
  const colors = useThemeColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="min-h-[52px] flex-row items-center gap-item px-margin active:bg-muted">
      {icon ? <SymbolView {...symbolProps(icon)} size={22} tintColor={colors.primary} /> : null}
      <Text className={destructive ? "flex-1 text-[17px] text-destructive" : "flex-1 text-[17px] text-foreground"}>{label}</Text>
      {destructive ? null : <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />}
    </Pressable>
  );
}

export default function AccountScreen() {
  const pad = useTabInsets();
  const toast = useToast();
  const { session } = useSession();
  const signedIn = !!session;
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const { data: account } = useLoad(async () => {
    if (!session) return null;
    const [me, mine] = await Promise.all([getMe(), listMyReservations()]);
    return { userId: session.user.id, isStaff: me.isStaff, reserved: mine.listings.filter((item) => !item.isExample) };
  }, session?.user.id);
  const data = account?.userId === session?.user.id ? account : null;

  async function remove() {
    setBusy(true);
    try {
      await deleteAccount();
      await signOut();
      toast.show({ message: "Your account was deleted" });
    } catch {
      toast.show({ message: "We couldn't delete your account. Try again." });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <ScrollView className="bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ ...readable, paddingTop: pad.top, paddingBottom: pad.bottom + 16 }}>
      <View className="gap-stack px-margin pb-group pt-stack">
        <Text accessibilityRole="header" className="font-display text-[34px] text-foreground" style={{ lineHeight: 41, letterSpacing: -0.5 }}>
          Account
        </Text>
        <Text className="text-[17px] text-muted-foreground">{signedIn ? session.user.email : "Sign in to save items, reserve them and send in your own."}</Text>
      </View>

      {signedIn ? null : (
        <View className="px-margin pb-group">
          <Button onPress={() => router.push("/sign-in")}>Sign in or create account</Button>
        </View>
      )}

      {data?.reserved.length ? (
        <View className="pb-group">
          <Text accessibilityRole="header" className="px-margin pb-stack font-displaysemi text-[22px] text-foreground">
            Reserved for you
          </Text>
          {data.reserved.map((item) => (
            <Pressable key={item.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/item/[id]", params: { id: item.id } })} className="min-h-[52px] flex-row items-center justify-between gap-item px-margin active:bg-muted">
              <Text numberOfLines={1} className="flex-1 text-[17px] text-foreground">
                {item.title}
              </Text>
              <Text className="font-displaysemi text-[15px] text-foreground">{kr(item.price)}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {data?.isStaff ? (
        <View className="gap-stack pb-group">
          <Button className="mx-margin" onPress={() => router.push("/add-product")}>Add product</Button>
          <Row icon="tray" label="Staff: incoming and reserved items" onPress={() => router.push("/staff")} />
        </View>
      ) : null}
      <Text accessibilityRole="header" className="px-margin pb-stack font-displaysemi text-[22px] text-foreground">
        Policies
      </Text>
      {POLICIES.map((p) => (
        <Row key={p.id} icon={p.icon} label={p.title} onPress={() => router.push({ pathname: "/policy/[id]", params: { id: p.id } })} />
      ))}
      <Row icon="arrow.triangle.2.circlepath" label="How Vedoy works" onPress={() => router.push("/welcome")} />
      <Row
        icon="envelope"
        label="Contact Vedoy"
        onPress={() => {
          void contactVedoy("Question for Vedoy").then((opened) => {
            if (!opened) toast.show({ message: `Email us at ${CONTACT_EMAIL}` });
          });
        }}
      />
      {signedIn ? <View className="h-group" /> : null}
      {signedIn ? (
        <>
          <Row label="Change password" onPress={() => router.push("/change-password")} />
          <Row
            label="Sign out"
            onPress={() => {
              void signOut();
            }}
          />
          {confirming ? (
            <View className="gap-item px-margin py-inset">
              <Text className="text-[15px] text-foreground">This deletes your account and saved items for good. Items already sent to Vedoy stay with us until they're sold and paid out.</Text>
              <View className="flex-row gap-item">
                <Button variant="tinted" className="flex-1" onPress={() => setConfirming(false)}>
                  Keep account
                </Button>
                <Pressable accessibilityRole="button" disabled={busy} onPress={remove} className="min-h-[44px] flex-1 items-center justify-center rounded-control bg-destructive px-4 py-3 active:opacity-80">
                  <Text className="font-semibold text-destructive-foreground">{busy ? "Deleting…" : "Delete"}</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Row label="Delete account" destructive onPress={() => setConfirming(true)} />
          )}
        </>
      ) : null}
      <View className="items-center gap-stack pt-pause">
        <Image source={require("../../assets/wordmark-black.png")} style={{ width: 96, height: 41 }} contentFit="contain" accessibilityLabel="Vedoy" />
        <Text className="font-displaysemi text-[13px] text-muted-foreground" style={{ letterSpacing: 3 }}>
          A SECOND TRY
        </Text>
      </View>
    </ScrollView>
  );
}
