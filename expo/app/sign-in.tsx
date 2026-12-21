import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { readable } from "@/lib/layout";
import { signIn, signUp, useSession } from "@/lib/supabase-auth";

export default function SignInScreen() {
  const { session } = useSession();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  async function submit() {
    const address = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(address)) return setMessage("Enter your email address.");
    if (password.length < 6) return setMessage("Use a password of at least 6 characters.");
    setMessage("");
    setBusy(true);
    try {
      if (mode === "in") {
        await signIn(address, password);
        if (router.canGoBack()) router.back();
        else router.replace("/account");
      } else {
        const signedIn = await signUp(address, password);
        if (signedIn) {
          router.back();
          return;
        }
        setSent(true);
        setMode("in");
      }
    } catch {
      setMessage(mode === "in" ? "That email and password don't match. If you just created the account, confirm it from the email we sent first." : "We couldn't create the account. You may already have one with this email.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...readable, padding: 20, gap: 16 }}>
        <View className="items-center gap-stack py-inset">
          <Image source={require("../assets/logo-full.png")} style={{ width: 200, height: 162 }} contentFit="contain" accessibilityLabel="Vedoy, a second try" />
        </View>
        {session ? (
          <Text className="text-center text-[17px] text-foreground">You're signed in as {session.user.email}.</Text>
        ) : (
          <>
            {sent ? <Text className="rounded-control bg-primary/15 p-inset text-[15px] text-foreground">Check your email and tap the link to confirm your account. Then sign in here.</Text> : null}
            <Input value={email} onChangeText={setEmail} placeholder="Email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="emailAddress" autoComplete="email" accessibilityLabel="Email" />
            <Input value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry textContentType={mode === "in" ? "password" : "newPassword"} autoComplete={mode === "in" ? "current-password" : "new-password"} accessibilityLabel="Password" />
            {message ? <Text className="text-[15px] text-destructive">{message}</Text> : null}
            <Button disabled={busy} onPress={submit} className="min-h-[50px]">
              {busy ? "One moment…" : mode === "in" ? "Sign in" : "Create account"}
            </Button>
            <Button variant="ghost" onPress={() => { setMode(mode === "in" ? "up" : "in"); setMessage(""); }}>
              {mode === "in" ? "New here? Create an account" : "I already have an account"}
            </Button>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
