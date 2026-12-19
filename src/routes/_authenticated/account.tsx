import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { api, useSession } from "@/lib/site-api";
import { kr, POLICIES } from "@/lib/site-copy";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "Account — Vedoy" }, { name: "description", content: "Your Vedoy account: reserved items, policies, sign out." }, { name: "robots", content: "noindex" }] }),
  component: Account,
});

function Account() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const reserved = useQuery({ queryKey: ["reservations"], queryFn: api.listMyReservations });
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  async function remove() {
    setBusy(true);
    try {
      await api.deleteAccount();
      toast("Your account was deleted");
      await signOut();
    } catch {
      toast("We couldn't delete your account. Try again.");
      setBusy(false);
      setConfirming(false);
    }
  }

  const items = reserved.data?.listings ?? [];

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">Account</h1>
      <p className="mt-2 text-[17px] text-muted-foreground">{session?.user.email}</p>

      {items.length > 0 ? (
        <section className="mt-10">
          <h2 className="font-display text-xl font-semibold text-foreground">Reserved for you</h2>
          <ul className="mt-2 divide-y divide-border">
            {items.map((item) => (
              <li key={item.id}>
                <Link to="/item/$id" params={{ id: item.id }} className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 py-3 hover:text-primary">
                  <span className="truncate text-[17px]">{item.title}</span>
                  <span className="font-display font-semibold">{kr(item.price)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold text-foreground">Your sent-in items</h2>
        <Link to="/sell" className="mt-2 inline-block text-[17px] font-semibold text-primary hover:underline">
          See your items and send in another
        </Link>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold text-foreground">Policies</h2>
        <ul className="mt-2 divide-y divide-border">
          {POLICIES.map((policy) => (
            <li key={policy.id}>
              <Link to="/policy/$id" params={{ id: policy.id }} className="block py-3 text-[17px] text-foreground hover:text-primary">
                {policy.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 space-y-4">
        <Button variant="secondary" size="lg" onClick={() => void signOut()}>
          Sign out
        </Button>
        {confirming ? (
          <div className="space-y-3 rounded-2xl border border-destructive p-4">
            <p className="text-[15px] text-foreground">This deletes your account and saved items for good. Items already sent to Vedoy stay with us until they're sold and paid out.</p>
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" disabled={busy} onClick={() => setConfirming(false)}>
                Keep account
              </Button>
              <Button variant="destructive" className="flex-1" disabled={busy} onClick={() => void remove()}>
                {busy ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <button type="button" onClick={() => setConfirming(true)} className="text-[15px] font-semibold text-destructive hover:underline">
              Delete account
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
