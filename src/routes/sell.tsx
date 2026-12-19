import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { LoadFailed } from "@/components/site/ListingCard";
import { RequestRow } from "@/components/site/RequestRow";
import { api, useSession } from "@/lib/site-api";
import { CONDITION_INFO, HOW_SEND_IN } from "@/lib/site-copy";
import { CONDITIONS } from "@/lib/api-schemas/vedoy";

export const Route = createFileRoute("/sell")({
  head: () => ({
    meta: [
      { title: "Send in your used tech — Vedoy" },
      { name: "description", content: "Send Vedoy the tech you no longer use. We clean it, fix it and sell it, and you get a share of the sale price." },
      { property: "og:title", content: "Send in your used tech — Vedoy" },
      { property: "og:description", content: "Send Vedoy the tech you no longer use. We do the selling, and you get a share of the sale price." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Sell,
});

function Sell() {
  const { session } = useSession();
  const mine = useQuery({ queryKey: ["sell-requests", session?.user.id], queryFn: api.listMySellRequests, enabled: !!session });
  const requests = session ? (mine.data?.requests ?? []) : [];
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="space-y-6">
          <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">Give it a second try</h1>
          <p className="text-lg text-muted-foreground">Send us the tech you no longer use. We do the selling.</p>
          <ol className="space-y-5 rounded-2xl bg-card p-6">
            {HOW_SEND_IN.map((step, i) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tint font-display font-semibold text-tint-foreground">{i + 1}</span>
                <div>
                  <p className="text-[17px] font-semibold text-foreground">{step.title}</p>
                  <p className="text-[15px] text-muted-foreground">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link to="/send-in" className="inline-flex h-12 items-center justify-center rounded-md bg-primary px-8 text-base font-semibold text-primary-foreground hover:bg-primary/90">
            Send in an item
          </Link>
        </div>
        <div className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-foreground">How the condition decides your share</h2>
          <ul className="space-y-3">
            {CONDITIONS.map((c) => (
              <li key={c} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border border-border p-4">
                <div>
                  <p className="text-[17px] font-semibold text-foreground">{c}</p>
                  <p className="text-[15px] text-muted-foreground">{CONDITION_INFO[c].detail}</p>
                  <p className="pt-1 text-[15px] font-semibold text-tint-foreground">{CONDITION_INFO[c].price}</p>
                </div>
                <div className="text-right">
                  <p className="font-display text-lg font-semibold text-foreground">
                    {CONDITION_INFO[c].share[0]}–{CONDITION_INFO[c].share[1]}%
                  </p>
                  <p className="text-sm text-muted-foreground">your share</p>
                </div>
              </li>
            ))}
          </ul>
          <Link to="/policy/$id" params={{ id: "send-in" }} className="inline-block text-[15px] font-semibold text-primary hover:underline">
            Read the rules for sending in an item
          </Link>
        </div>
      </div>
      {session && mine.isError ? <LoadFailed what="your items" onRetry={() => void mine.refetch()} /> : null}
      {requests.length > 0 ? (
        <section className="mt-12 max-w-3xl">
          <h2 className="font-display text-2xl font-semibold text-foreground">Your items</h2>
          <ul className="divide-y divide-border">
            {requests.map((request) => (
              <RequestRow key={request.id} request={request} />
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
