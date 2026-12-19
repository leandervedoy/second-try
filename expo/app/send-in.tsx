import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { ApiError, createSellRequest, suggestCondition } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { photoPickerAvailable, pickPhoto, uploadPhoto, type PickedPhoto } from "@/lib/pick-photo";
import { cn } from "@/lib/utils";
import { CATEGORIES, CONDITION_INFO, CONDITIONS, kr, MAX_PHOTOS, SHARE_MAX_PERCENT, SHARE_MIN_PERCENT, SHIPPING_NOTE, type Condition } from "@/lib/vedoy";

function Chips<T extends string>({ options, value, onChange }: { options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <View className="flex-row flex-wrap gap-stack">
      {options.map((o) => (
        <Pressable
          key={o}
          accessibilityRole="button"
          accessibilityState={{ selected: o === value }}
          onPress={() => onChange(o)}
          className={cn("min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-4", o === value ? "bg-primary" : "bg-tint active:opacity-70")}
        >
          <Text className={cn("text-[15px] font-semibold", o === value ? "text-primary-foreground" : "text-tint-foreground")}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const label = "text-[15px] font-semibold text-foreground";

// A picked photo, with where it was saved once it has been uploaded.
type FormPhoto = PickedPhoto & { path?: string };
type Suggestion = { state: "idle" } | { state: "loading" } | { state: "failed"; message: string } | { state: "done"; condition: Condition; reason: string };

export default function SendInScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("Phones");
  const [condition, setCondition] = useState<Condition>("Used");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [photos, setPhotos] = useState<FormPhoto[]>([]);
  const [suggestion, setSuggestion] = useState<Suggestion>({ state: "idle" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function addPhoto() {
    const picked = await pickPhoto();
    if (picked) setPhotos((current) => (current.length < MAX_PHOTOS ? [...current, picked] : current));
  }

  // Uploads the photos that are not saved yet, so asking for a suggestion and sending share one upload.
  async function uploadedPaths(): Promise<string[]> {
    const saved = await Promise.all(photos.map(async (photo) => ({ ...photo, path: photo.path ?? (await uploadPhoto(photo)) })));
    setPhotos((current) => current.map((photo) => saved.find((s) => s.uri === photo.uri) ?? photo));
    return saved.map((photo) => photo.path);
  }

  const hoped = Number(price.replace(/[^\d]/g, ""));
  const shareRange = CONDITION_INFO[condition].share;

  const canSuggest = photos.length > 0 || description.trim().length >= 10;

  async function suggest() {
    if (!canSuggest) return setSuggestion({ state: "failed", message: "Add a photo or describe the wear first, and we can suggest a grade." });
    setSuggestion({ state: "loading" });
    try {
      const imagePaths = await uploadedPaths();
      const result = await suggestCondition({ title: title.trim(), category, description: description.trim(), imagePaths });
      const known = CONDITIONS.find((c) => c === result.condition);
      if (!known) return setSuggestion({ state: "failed", message: "We couldn't suggest a grade this time. Pick the one that fits best." });
      setCondition(known);
      setSuggestion({ state: "done", condition: known, reason: result.reason });
    } catch (error) {
      const busyNow = error instanceof ApiError && error.status === 429;
      setSuggestion({ state: "failed", message: busyNow ? "Lots of people are asking right now. Try again in a moment, or pick a grade yourself." : "We couldn't suggest a grade. Try again, or pick the one that fits best." });
    }
  }

  async function submit() {
    if (title.trim().length < 2) return setProblem("Tell us what the item is, for example “iPhone 12, 64 GB”.");
    const amount = price.trim() ? Number(price.replace(/[^\d]/g, "")) : null;
    setProblem("");
    setBusy(true);
    try {
      const [imagePath = null, ...extraImagePaths] = await uploadedPaths();
      await createSellRequest({ title: title.trim(), category, condition, description: description.trim(), askingPrice: amount, imagePath, extraImagePaths });
      success();
      toast.show({ message: "Sent to Vedoy. We'll look at it soon." });
      router.back();
    } catch {
      setProblem("We couldn't send it. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...readable, padding: 20, gap: 32, paddingBottom: insets.bottom + 32 }}>
        <View className="gap-stack">
          <Text className={label}>What is it?</Text>
          <Input value={title} onChangeText={setTitle} placeholder="iPhone 12, 64 GB" autoFocus maxLength={100} accessibilityLabel="What is it?" />
        </View>
        <View className="gap-stack">
          <Text className={label}>Photos</Text>
          {photoPickerAvailable ? (
            <>
              <Text className="text-[15px] text-muted-foreground">Up to {MAX_PHOTOS}. Show the front, the back and any marks or cracks up close.</Text>
              {photos.length > 0 ? (
                <View className="flex-row flex-wrap gap-item">
                  {photos.map((photo, i) => (
                    <View key={photo.uri} className="items-center gap-inline">
                      <Image source={{ uri: photo.uri }} style={{ width: 96, height: 96, borderRadius: 12 }} contentFit="cover" accessibilityLabel={`Photo ${i + 1}`} />
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove photo ${i + 1}`}
                        onPress={() => setPhotos((current) => current.filter((p) => p.uri !== photo.uri))}
                        className="min-h-[44px] min-w-[96px] items-center justify-center active:opacity-70"
                      >
                        <Text className="text-[15px] font-semibold text-primary">Remove</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
              {photos.length < MAX_PHOTOS ? (
                <Button variant="tinted" onPress={addPhoto}>
                  {photos.length === 0 ? "Choose a photo" : "Add another photo"}
                </Button>
              ) : null}
            </>
          ) : (
            <Text className="text-[15px] text-muted-foreground">Photos need the newest version of the app. You can send the item in without one.</Text>
          )}
        </View>
        <View className="gap-stack">
          <Text className={label}>Type</Text>
          <Chips options={CATEGORIES} value={category} onChange={setCategory} />
        </View>
        <View className="gap-stack">
          <Text className={label}>Describe the wear</Text>
          <Input value={description} onChangeText={setDescription} placeholder="Scratches, cracks, battery, what's included…" multiline maxLength={1000} className="min-h-[96px]" style={{ textAlignVertical: "top" }} accessibilityLabel="Describe the wear" />
        </View>
        <View className="gap-stack">
          <Text className={label}>Condition</Text>
          <Text className="text-[15px] text-muted-foreground">The grade decides the shop price and your share. A better grade gives more of both.</Text>
          <Button variant="tinted" disabled={suggestion.state === "loading"} onPress={suggest}>
            {suggestion.state === "loading" ? "Looking at your item…" : suggestion.state === "done" ? "Suggest again" : "Suggest a grade for me"}
          </Button>
          {suggestion.state === "idle" ? <Text className="text-[13px] text-muted-foreground">We look at your photos and description and suggest a grade. You can always pick another.</Text> : null}
          {suggestion.state === "loading" ? (
            <View className="gap-inline rounded-card bg-tint p-inset" accessibilityLabel="Working out a suggestion">
              <View className="h-[14px] w-1/3 rounded-full bg-muted" />
              <View className="h-[14px] rounded-full bg-muted" />
              <View className="h-[14px] w-2/3 rounded-full bg-muted" />
            </View>
          ) : null}
          {suggestion.state === "failed" ? (
            <Text accessibilityLiveRegion="polite" className="text-[15px] text-destructive">
              {suggestion.message}
            </Text>
          ) : null}
          {suggestion.state === "done" ? (
            <View accessibilityLiveRegion="polite" className="gap-inline rounded-card bg-tint p-inset">
              <Text className="text-[13px] font-semibold text-tint-foreground">Suggested: {suggestion.condition}</Text>
              <Text className="text-[15px] text-foreground">{suggestion.reason}</Text>
              <Text className="text-[13px] text-muted-foreground">This is an automatic suggestion. Vedoy checks the item when it arrives and has the final say.</Text>
            </View>
          ) : null}
          <View className="gap-stack">
            {CONDITIONS.map((c) => {
              const selected = c === condition;
              return (
                <Pressable
                  key={c}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${c}. ${CONDITION_INFO[c].detail} ${CONDITION_INFO[c].price}. Your share is usually ${CONDITION_INFO[c].share[0]} to ${CONDITION_INFO[c].share[1]} percent.`}
                  onPress={() => setCondition(c)}
                  className={cn("min-h-[64px] flex-row items-center gap-item rounded-card border px-inset py-item active:opacity-70", selected ? "border-primary bg-tint" : "border-border bg-background")}
                >
                  <View className={cn("h-[32px] w-[32px] items-center justify-center rounded-full", selected ? "bg-primary" : "bg-muted")}>
                    <Text className={cn("text-[15px] font-semibold", selected ? "text-primary-foreground" : "text-foreground")}>{CONDITION_INFO[c].grade}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[17px] font-semibold text-foreground">{c}</Text>
                    <Text className="text-[15px] text-muted-foreground">{CONDITION_INFO[c].detail}</Text>
                    <Text className="pt-inline text-[15px] font-semibold text-tint-foreground">{CONDITION_INFO[c].price}</Text>
                  </View>
                  <View className="items-end">
                    <Text className="font-displaysemi text-[17px] text-foreground">
                      {CONDITION_INFO[c].share[0]}–{CONDITION_INFO[c].share[1]}%
                    </Text>
                    <Text className="text-[13px] text-muted-foreground">your share</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View className="gap-stack">
          <Text className={label}>What do you hope it sells for? (optional)</Text>
          <Input value={price} onChangeText={setPrice} placeholder="2 000 kr" keyboardType="number-pad" maxLength={9} accessibilityLabel="Hoped price in kroner" />
          {hoped > 0 ? (
            <Text className="text-[15px] text-foreground">
              If it sells for {kr(hoped)} as {condition}, your share would be about {kr((hoped * shareRange[0]) / 100)}–{kr((hoped * shareRange[1]) / 100)}.
            </Text>
          ) : null}
          <Text className="text-[13px] text-muted-foreground">Vedoy sets the shop price and your share of it, {SHARE_MIN_PERCENT}–{SHARE_MAX_PERCENT}%. The shares shown are what is usual for each grade.</Text>
        </View>
        <View className="gap-stack rounded-card bg-card p-inset">
          <Text className="text-[17px] font-semibold text-foreground">What happens next</Text>
          <Text className="text-[15px] text-foreground">We look at your item and propose a price and your share. You then choose whether to send it in.</Text>
          <Text className="text-[15px] text-foreground">{SHIPPING_NOTE}</Text>
        </View>
        {problem ? <Text className="text-[15px] text-destructive">{problem}</Text> : null}
        <Text accessibilityRole="link" onPress={() => router.push({ pathname: "/policy/[id]", params: { id: "send-in" } })} className="min-h-[44px] py-item text-[15px] font-semibold text-primary">
          Read the rules for sending in an item
        </Text>
        <Button disabled={busy} onPress={submit} className="min-h-[50px]">
          {busy ? "Sending…" : "Send to Vedoy"}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
