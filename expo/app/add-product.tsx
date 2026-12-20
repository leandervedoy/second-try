import { randomUUID } from "expo-crypto";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { Chips } from "@/components/vedoy/Chips";
import { LoadFailed } from "@/components/vedoy/ListingCard";
import { ApiError, getMe, staffCreateListing, type StaffCreateListingInput } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { photoPickerAvailable, pickPhoto, uploadPhoto, type PickedPhoto } from "@/lib/pick-photo";
import { useSession } from "@/lib/supabase-auth";
import { useLoad } from "@/lib/use-load";
import { CATEGORIES, CONDITIONS, kr } from "@/lib/vedoy";

const label = "text-[15px] font-semibold text-foreground";

export default function AddProductScreen() {
  const { session, loading } = useSession();
  const userId = session?.user.id;
  const access = useLoad(async () => userId && (await getMe()).isStaff ? userId : null, userId);
  if (loading || (userId && access.loading && access.data !== userId)) {
    return <ActivityIndicator className="flex-1 bg-background" accessibilityLabel="Checking access" />;
  }
  if (userId && access.failed) return <LoadFailed what="your account" onRetry={access.reload} />;
  if (!userId || access.data !== userId) {
    return (
      <View className="flex-1 items-center justify-center gap-item bg-background px-margin">
        <Text className="text-center text-[17px] text-foreground">Only an admin can add products.</Text>
        <Button onPress={() => router.replace(userId ? "/" : "/sign-in")}>{userId ? "Back to shop" : "Sign in"}</Button>
      </View>
    );
  }
  return <ProductForm key={userId} />;
}

function ProductForm() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [id] = useState(() => randomUUID());
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<StaffCreateListingInput["category"]>("Phones");
  const [condition, setCondition] = useState<StaffCreateListingInput["condition"]>("Used");
  const [sale, setSale] = useState<"fixed" | "bidding">("fixed");
  const [days, setDays] = useState("7");
  const [photo, setPhoto] = useState<(PickedPhoto & { path?: string }) | null>(null);
  const [problem, setProblem] = useState("");
  function update(set: (next: string) => void) {
    return (value: string) => {
      setProblem("");
      set(value);
    };
  }
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const bidding = sale === "bidding";
  const amount = Number(price.trim());
  const validPrice = /^\d+$/.test(price.trim()) && amount >= 1 && amount <= 1_000_000;

  async function choosePhoto() {
    try {
      const picked = await pickPhoto();
      if (picked) {
        setPhoto(picked);
        setProblem("");
      }
    } catch {
      setProblem("Could not open that photo. Try a JPG, PNG or WebP image.");
    }
  }

  async function publish() {
    if (submitting.current) return;
    if (title.trim().length < 2) return setProblem("Enter a product name with at least two characters.");
    if (!validPrice) return setProblem("Enter a whole price from 1 to 1,000,000 kr.");
    if (bidding && (!/^\d+$/.test(days.trim()) || Number(days) < 1 || Number(days) > 14)) {
      return setProblem("Choose a bidding period from 1 to 14 days.");
    }

    submitting.current = true;
    setBusy(true);
    setProblem("");
    let uploading = false;
    try {
      let imagePath = photo?.path;
      if (photo && !imagePath) {
        uploading = true;
        imagePath = await uploadPhoto(photo);
        setPhoto({ ...photo, path: imagePath });
        uploading = false;
      }
      const product = await staffCreateListing({
        id, title: title.trim(), description: description.trim(), category, condition,
        price: amount, imagePath, biddingDays: bidding ? Number(days) : undefined,
      });
      success();
      toast.show({ message: "Product added to the shop." });
      router.replace({ pathname: "/item/[id]", params: { id: product.id } });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      if (status === 401 || status === 403) setProblem("Sign in with an admin account to publish.");
      else if (uploading || (status === 400 && photo)) setProblem("Could not save your photo. Choose a JPG, PNG or WebP up to 10 MB and try again.");
      else if (status === 404 || status === 405) setProblem("This server needs an update before you can add products.");
      else if (status === 409) setProblem("This product already exists. Check the shop before posting again.");
      else setProblem("We couldn't confirm publication. Check your connection and try again.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...readable, padding: 20, paddingBottom: insets.bottom + 32 }}>
        <View className="gap-group" pointerEvents={busy ? "none" : "auto"}>
          <View className="gap-stack">
            <Text className={label}>Product name</Text>
            <Input accessibilityLabel="Product name" value={title} editable={!busy} onChangeText={update(setTitle)} maxLength={100} placeholder="Brand, model and size" />
          </View>
          {photoPickerAvailable ? (
            <View className="gap-stack">
              <Text className={label}>Product photo (optional)</Text>
              {photo ? <Image source={{ uri: photo.uri }} contentFit="contain" style={{ height: 190, borderRadius: 16 }} accessibilityLabel="Selected photo" /> : null}
              <View className="flex-row gap-stack">
                <Button className="flex-1" variant="tinted" onPress={choosePhoto}>{photo ? "Change photo" : "Choose photo"}</Button>
                {photo ? <Button variant="ghost" onPress={() => { setProblem(""); setPhoto(null); }}>Remove</Button> : null}
              </View>
            </View>
          ) : null}
          <View className="gap-stack">
            <Text className={label}>Category</Text>
            <Chips options={CATEGORIES} value={category} onChange={setCategory} />
          </View>
          <View className="gap-stack">
            <Text className={label}>Condition</Text>
            <Chips options={CONDITIONS} value={condition} onChange={setCondition} />
          </View>
          <View className="gap-stack">
            <Text className={label}>Description (optional)</Text>
            <Input accessibilityLabel="Description" value={description} editable={!busy} onChangeText={update(setDescription)} multiline maxLength={1000} className="min-h-[96px]" style={{ textAlignVertical: "top" }} placeholder="Condition, features and what's included" />
          </View>
          <View className="gap-item">
            <SegmentedControl options={[{ label: "Fixed price", value: "fixed" }, { label: "Bidding", value: "bidding" }]} value={sale} onChange={(next) => { setProblem(""); setSale(next); }} />
            <Text className={label}>{bidding ? "Starting price (kr)" : "Price (kr)"}</Text>
            <Input accessibilityLabel="Price in kroner" value={price} editable={!busy} onChangeText={update(setPrice)} placeholder="0" keyboardType="number-pad" />
            {bidding ? (
              <>
                <Text className={label}>Bidding period (1–14 days)</Text>
                <Input accessibilityLabel="Bidding period in days" value={days} editable={!busy} onChangeText={update(setDays)} keyboardType="number-pad" />
              </>
            ) : null}
          </View>
          <View className="gap-stack">
            <Text className="text-[15px] text-muted-foreground">The product will appear in the shop immediately.</Text>
            {problem ? <Text accessibilityRole="alert" className="text-[15px] text-destructive">{problem}</Text> : null}
            <Button disabled={busy} onPress={publish}>{busy ? "Publishing…" : validPrice ? (bidding ? "Start bidding at " : "Publish for ") + kr(amount) : "Publish product"}</Button>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
