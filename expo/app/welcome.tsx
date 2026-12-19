import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { READABLE_WIDTH } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { SHARE_MAX_PERCENT, SHARE_MIN_PERCENT, SHIPPING_NOTE } from "@/lib/vedoy";
import { markWelcomeSeen } from "@/lib/welcome";

type Page = { art: "logo" | "wordmark" | Parameters<typeof symbolProps>[0]; title: string; body: string };

// The welcome pages, shown once on first launch and again from Account. The last one sits on the logo's green.
const PAGES: readonly Page[] = [
  { art: "logo", title: "Welcome to Second Try", body: "Used tech that gets another life. Vedoy checks, cleans and sells every item." },
  { art: "bag", title: "Shop tech we have checked", body: "Every item is cleaned and tested by Vedoy and marked Like new, Used or Damaged, so you know what you get." },
  { art: "shippingbox", title: "Send in what you no longer use", body: "Tell us what you have. We propose a price and your share, and you choose whether to send it in." },
  { art: "arrow.triangle.2.circlepath", title: `Get ${SHARE_MIN_PERCENT}–${SHARE_MAX_PERCENT}% when it sells`, body: `A better condition gives a higher price and a bigger share. ${SHIPPING_NOTE}` },
  { art: "wordmark", title: "Give it a second try", body: "Browse the shop, or send in your first item." },
];

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const reduceMotion = useReduceMotion();
  const pager = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [index, setIndex] = useState(0);
  const last = index === PAGES.length - 1;
  // The page a tap on Next is scrolling to. Until the scroll gets there, its in-between positions must not pull the page count back.
  const heading = useRef<number | null>(null);

  function done() {
    markWelcomeSeen();
    // Always lands on the shop, wherever the welcome pages were opened from.
    router.dismissTo("/");
  }

  function next() {
    if (last) return done();
    heading.current = index + 1;
    pager.current?.scrollTo({ x: (index + 1) * width, animated: !reduceMotion });
    setIndex(index + 1);
  }

  return (
    <View className={cn("flex-1", last ? "bg-primary" : "bg-background")} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => {
          if (width <= 0) return;
          const at = Math.max(0, Math.min(PAGES.length - 1, Math.round(e.nativeEvent.contentOffset.x / width)));
          if (heading.current !== null) {
            if (at === heading.current) heading.current = null;
            return;
          }
          setIndex(at);
        }}
        onScrollBeginDrag={() => {
          heading.current = null;
        }}
        style={{ flex: 1 }}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
      >
        {PAGES.map((page, i) => {
          const green = i === PAGES.length - 1;
          return (
            <View key={page.title} style={{ width, height, paddingTop: insets.top + 48 }} className={cn("items-center justify-center px-margin", green ? "bg-primary" : "bg-background")} accessibilityLabel={`Page ${i + 1} of ${PAGES.length}`}>
              <View style={{ width: "100%", maxWidth: READABLE_WIDTH }} className="items-center gap-group">
                {page.art === "logo" ? (
                  <Image source={require("../assets/logo-full.png")} style={{ width: 260, height: 211 }} contentFit="contain" accessibilityLabel="Vedoy, a second try" />
                ) : page.art === "wordmark" ? (
                  <Image source={require("../assets/wordmark-white.png")} style={{ width: 220, height: 90 }} contentFit="contain" accessibilityLabel="Vedoy" />
                ) : (
                  <View className="h-[120px] w-[120px] items-center justify-center rounded-full bg-tint">
                    <SymbolView {...symbolProps(page.art)} size={56} tintColor={colors.primary} />
                  </View>
                )}
                <View className="gap-item">
                  <Text accessibilityRole="header" className={cn("text-center font-display text-[28px]", green ? "text-primary-foreground" : "text-foreground")} style={{ lineHeight: 34, letterSpacing: -0.3 }}>
                    {page.title}
                  </Text>
                  <Text className={cn("text-center text-[17px]", green ? "text-primary-foreground" : "text-muted-foreground")} style={{ lineHeight: 24 }}>
                    {page.body}
                  </Text>
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <View style={{ position: "absolute", top: insets.top + 4, right: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Skip" onPress={done} className="min-h-[44px] min-w-[64px] items-center justify-center px-item active:opacity-60">
          <Text className={cn("text-[17px] font-semibold", last ? "text-primary-foreground" : "text-primary")}>Skip</Text>
        </Pressable>
      </View>

      <View style={{ paddingBottom: insets.bottom + 20, width: "100%", maxWidth: READABLE_WIDTH, alignSelf: "center" }} className="gap-inset px-margin pt-inset">
        <View className="flex-row items-center justify-center gap-stack" accessibilityLabel={`Page ${index + 1} of ${PAGES.length}`}>
          {PAGES.map((page, i) => (
            <View key={page.title} className={cn("h-[8px] rounded-full", i === index ? "w-[24px]" : "w-[8px]", last ? (i === index ? "bg-primary-foreground" : "bg-primary-foreground/40") : i === index ? "bg-primary" : "bg-muted")} />
          ))}
        </View>
        {last ? (
          <Pressable accessibilityRole="button" onPress={next} className="min-h-[50px] items-center justify-center rounded-control bg-background px-4 active:opacity-80">
            <Text className="text-[17px] font-semibold text-primary">Get started</Text>
          </Pressable>
        ) : (
          <Button onPress={next} className="min-h-[50px]">
            Next
          </Button>
        )}
      </View>
    </View>
  );
}
