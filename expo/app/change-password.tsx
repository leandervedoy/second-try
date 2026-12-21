import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text } from "react-native";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { supabase } from "@/integrations/supabase/client";
import { readable } from "@/lib/layout";
import { useSession } from "@/lib/supabase-auth";

export default function ChangePasswordScreen() {
  const { session, loading } = useSession();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!session || busy) return;
    if (password.length < 12) return setError("Use at least 12 characters.");
    if (password !== confirmation) return setError("The passwords don't match.");
    setBusy(true);
    setError("");
    try {
      const result = await supabase.auth.updateUser({ password });
      if (result.error || result.data.user?.id !== session.user.id) {
        setError(result.error?.code === "same_password"
          ? "Choose a password you haven't used here before."
          : "Could not change your password. Sign in again and try a different password.");
        return;
      }
      setPassword("");
      setConfirmation("");
      toast.show({ message: "Password changed." });
      router.replace("/account");
    } catch {
      setError("Could not confirm the change. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...readable, padding: 20, gap: 16 }}>
        {loading ? null : !session ? (
          <Button onPress={() => router.replace("/sign-in")}>Sign in</Button>
        ) : (
          <>
            <Text className="text-[17px] text-foreground">Choose a new password for {session.user.email}.</Text>
            <Text className="text-[15px] text-muted-foreground">Use at least 12 characters and a password unique to Second Try.</Text>
            <Input secureTextEntry autoComplete="new-password" textContentType="newPassword" placeholder="New password" accessibilityLabel="New password" editable={!busy} maxLength={128} value={password} onChangeText={(value) => { setPassword(value); setError(""); }} />
            <Input secureTextEntry autoComplete="new-password" textContentType="newPassword" placeholder="Repeat new password" accessibilityLabel="Repeat new password" editable={!busy} maxLength={128} value={confirmation} onChangeText={(value) => { setConfirmation(value); setError(""); }} onSubmitEditing={save} />
            {error ? <Text accessibilityRole="alert" className="text-[15px] text-destructive">{error}</Text> : null}
            <Button onPress={save} disabled={busy}>{busy ? "Saving…" : "Change password"}</Button>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
