import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";

import logo from "@/assets/logo-full.png";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/site-api";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const to = search["redirect"];
    // Only a path on this site: never send someone to another site after sign-in.
    return typeof to === "string" && to.startsWith("/") && !to.startsWith("//") && !to.includes("\\") ? { redirect: to } : {};
  },
  head: () => ({
    meta: [
      { title: "Sign in — Vedoy" },
      { name: "description", content: "Sign in to save items, reserve them, bid and send in your own tech to Vedoy." },
      { property: "og:title", content: "Sign in — Vedoy" },
      { property: "og:description", content: "Sign in to save items, reserve them, bid and send in your own tech to Vedoy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect } = Route.useSearch();
  const router = useRouter();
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
        const { error } = await supabase.auth.signInWithPassword({ email: address, password });
        if (error) throw error;
        router.history.push(redirect ?? "/");
      } else {
        const { error } = await supabase.auth.signUp({ email: address, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        if (import.meta.env["VITE_SUPABASE_URL"] === "http://127.0.0.1:4178") {
          router.history.push(redirect ?? "/");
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
    <main className="mx-auto max-w-sm px-4 py-12">
      <img src={logo} alt="Vedoy, a second try" width={200} height={162} className="mx-auto h-40 w-auto" />
      {session ? (
        <div className="mt-8 space-y-4 text-center">
          <p className="text-[17px] text-foreground">You're signed in as {session.user.email}.</p>
          <Link to="/" className="inline-block font-semibold text-primary hover:underline">
            Go to the shop
          </Link>
        </div>
      ) : (
        <form
          className="mt-8 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <h1 className="font-display text-2xl font-bold text-foreground">{mode === "in" ? "Sign in" : "Create account"}</h1>
          {sent ? <p className="rounded-lg bg-tint p-4 text-[15px] text-foreground">Check your email and click the link to confirm your account. Then sign in here.</p> : null}
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" autoComplete="email" aria-label="Email" className="h-12 text-base md:text-base" />
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" autoComplete={mode === "in" ? "current-password" : "new-password"} aria-label="Password" className="h-12 text-base md:text-base" />
          {message ? (
            <p role="alert" className="text-[15px] text-destructive">
              {message}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={busy}>
            {busy ? "One moment…" : mode === "in" ? "Sign in" : "Create account"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => {
              setMode(mode === "in" ? "up" : "in");
              setMessage("");
            }}
          >
            {mode === "in" ? "New here? Create an account" : "I already have an account"}
          </Button>
        </form>
      )}
    </main>
  );
}
