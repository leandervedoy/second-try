import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CircleCheck, Heart, Mail, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ListingCard, LoadFailed } from "@/components/site/ListingCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BID_STEP } from "@/lib/bidding";
import { api, markViewed, useSession, type Listing } from "@/lib/site-api";
import { conditionInfo, CONTACT_EMAIL, kr, timeLeft } from "@/lib/site-copy";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/item/$id")({
  head: () => ({
    meta: [
      { title: "Item — Second Try by Vedoy" },
      { name: "description", content: "Used tech, cleaned, tested and sold by Vedoy." },
      { property: "og:title", content: "Item — Second Try by Vedoy" },
      { property: "og:description", content: "Used tech, cleaned, tested and sold by Vedoy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ItemPage,
});

function ItemPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const userId = session?.user.id ?? null;
  const itemKey = ["listing", id, userId];
  const { data: item, isError, refetch } = useQuery({ queryKey: itemKey, queryFn: () => api.getListing(id) });
  const category = item?.category;
  const similar = useQuery({ queryKey: ["listings", "similar", id, category, userId], queryFn: () => api.listListings({ ...(category ? { category } : {}), exclude: id, limit: 4 }), enabled: !!category });
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState(false);
  const [bidText, setBidText] = useState("");
  const [confirmingBid, setConfirmingBid] = useState<number | null>(null);

  useEffect(() => {
    if (item) markViewed(item.id);
  }, [item?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const setItem = (next: Listing) => queryClient.setQueryData(itemKey, next);
  const toSignIn = () => void navigate({ to: "/auth", search: { redirect: `/item/${id}` } });

  if (!item) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {isError ? (
          <LoadFailed what="this item" onRetry={() => void refetch()} />
        ) : (
          <div className="grid gap-10 md:grid-cols-2" aria-label="Loading item">
            <div className="aspect-square rounded-2xl bg-muted" />
            <div className="space-y-4">
              <div className="h-10 w-40 rounded bg-muted" />
              <div className="h-7 w-72 rounded bg-muted" />
              <div className="h-5 w-56 rounded bg-muted" />
            </div>
          </div>
        )}
      </main>
    );
  }

  const bidding = item.bidding;
  const won = bidding !== null && !bidding.open && bidding.bidCount > 0;

  async function toggleSaved(current: Listing) {
    if (!session) return toSignIn();
    const saved = !current.saved;
    setItem({ ...current, saved });
    try {
      await api.setFavorite({ listingId: current.id, saved });
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
    } catch {
      setItem({ ...current, saved: !saved });
      toast("We couldn't save that. Try again.");
    }
  }

  async function share(current: Listing) {
    const link = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: current.title, text: `${current.title}, ${kr(current.price)} at Second Try by Vedoy`, url: link });
      else {
        await navigator.clipboard.writeText(link);
        toast("Link copied.");
      }
    } catch {
      // Closing the share sheet is not a failure.
    }
  }

  async function reserve(current: Listing) {
    if (!session) return toSignIn();
    if (current.isExample) return void toast("This is an example item, so it can't be reserved.");
    setBusy(true);
    try {
      const { reserved } = await api.reserveListing({ listingId: current.id });
      if (reserved) {
        setMine(true);
        setItem({ ...current, status: "reserved" });
      } else {
        toast("Someone else just reserved this item.");
        void refetch();
      }
    } catch {
      toast("We couldn't reserve it. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function askToBid(current: Listing) {
    if (!current.bidding) return;
    if (!session) return toSignIn();
    if (current.isExample) return void toast("This is an example item, so it can't be bid on.");
    const amount = Number(bidText.replace(/\D/g, ""));
    if (!amount || amount < current.bidding.minNextBid) return void toast(`Bid at least ${kr(current.bidding.minNextBid)}.`);
    setConfirmingBid(amount);
  }

  async function bid(current: Listing, amount: number) {
    setBusy(true);
    try {
      const { result, listing } = await api.placeBid({ listingId: current.id, amount });
      setItem(listing);
      setConfirmingBid(null);
      if (result === "placed") {
        setBidText("");
        toast(`Your bid of ${kr(amount)} is in.`);
      } else if (result === "too_low") {
        toast(listing.bidding ? `Someone bid higher. Bid at least ${kr(listing.bidding.minNextBid)}.` : "That bid was too low.");
      } else {
        toast("This bidding round is over.");
      }
    } catch {
      toast("We couldn't place your bid. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const similarItems = similar.data?.listings ?? [];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link to="/" className="text-[15px] font-semibold text-primary hover:underline">
        ← Back to the shop
      </Link>
      <div className="mt-4 grid gap-10 md:grid-cols-2">
        <div className="aspect-square self-start overflow-hidden rounded-2xl bg-muted md:sticky md:top-24">
          {item.imageUrl ? <img src={item.imageUrl} alt={item.title} width={800} height={800} fetchPriority="high" className="size-full object-cover" /> : null}
        </div>
        <div className="space-y-6">
          <div className="space-y-2">
            {bidding?.open ? <p className="text-[15px] font-semibold text-muted-foreground">{bidding.highestBid != null ? "Highest bid" : "Starting price"}</p> : null}
            <p className="font-display text-4xl font-bold tracking-tight text-primary">{kr(bidding && bidding.highestBid != null ? bidding.highestBid : item.price)}</p>
            <h1 className="text-2xl font-semibold text-foreground">{item.title}</h1>
            <p className="text-[15px] text-muted-foreground">
              {item.category} · Condition: {item.condition}
            </p>
            {conditionInfo(item.condition) ? <p className="text-[15px] text-muted-foreground">{conditionInfo(item.condition)?.detail.split(" The more")[0]}</p> : null}
          </div>

          {bidding && (bidding.open || won) ? (
            <div className="space-y-2 rounded-2xl bg-tint p-5">
              <h2 className="font-display text-lg font-semibold text-tint-foreground">{bidding.open ? "Bidding round" : "Bidding has ended"}</h2>
              <p className="text-[15px] text-foreground">
                {bidding.bidCount === 0 ? `No bids yet. Starts at ${kr(item.price)}.` : `${bidding.open ? "Highest bid" : "Winning bid"} ${kr(bidding.highestBid ?? item.price)} · ${bidding.bidCount === 1 ? "1 bid" : `${bidding.bidCount} bids`}`}
              </p>
              {bidding.open ? (
                <p className="text-[15px] text-foreground">
                  {timeLeft(bidding.endsAt)} · ends {new Date(bidding.endsAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </p>
              ) : null}
              {bidding.leading ? <p className="text-[15px] font-semibold text-tint-foreground">{bidding.open ? "You have the highest bid." : `You won. Vedoy will email you at ${session?.user.email} to arrange payment and delivery.`}</p> : null}
              {bidding.open ? <p className="text-sm text-muted-foreground">Each bid must be at least {BID_STEP} kr above the highest. A bid is binding: if yours is highest when the round ends, Vedoy emails you to arrange payment and delivery.</p> : null}
            </div>
          ) : null}

          <div className="space-y-3">
            {confirmingBid !== null ? (
              <div className="space-y-3 rounded-2xl border border-primary p-4">
                <p className="text-[15px] text-foreground">Bid {kr(confirmingBid)}? A bid is binding and can't be taken back.</p>
                <div className="flex gap-3">
                  <Button variant="secondary" size="lg" className="flex-1" disabled={busy} onClick={() => setConfirmingBid(null)}>
                    Cancel
                  </Button>
                  <Button size="lg" className="flex-1" disabled={busy} onClick={() => void bid(item, confirmingBid)}>
                    {busy ? "Bidding…" : "Confirm bid"}
                  </Button>
                </div>
              </div>
            ) : bidding?.open && item.status === "available" ? (
              <form
                className="flex gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  askToBid(item);
                }}
              >
                <Input inputMode="numeric" value={bidText} onChange={(e) => setBidText(e.target.value)} placeholder={`${kr(bidding.minNextBid)} or more`} maxLength={8} aria-label="Your bid in kroner" className="h-12 text-base md:text-base" />
                <Button type="submit" size="lg" className="h-12">
                  Bid
                </Button>
              </form>
            ) : item.status === "available" ? (
              <Button size="lg" className="h-12 w-full text-base" disabled={busy} onClick={() => void reserve(item)}>
                {busy ? "Reserving…" : "Reserve this item"}
              </Button>
            ) : (
              <p className="flex h-12 items-center justify-center rounded-md bg-muted text-[17px] font-semibold text-muted-foreground">{item.status === "sold" ? "Sold" : mine ? "Reserved for you" : won ? "Bidding ended" : "Reserved"}</p>
            )}
            <div className="flex gap-3">
              <Button variant="secondary" size="lg" className="flex-1" aria-pressed={item.saved} onClick={() => void toggleSaved(item)}>
                <Heart className={cn(item.saved && "fill-primary text-primary")} />
                {item.saved ? "Saved" : "Save"}
              </Button>
              <Button variant="secondary" size="lg" className="flex-1" onClick={() => void share(item)}>
                <Share2 />
                Share
              </Button>
            </div>
          </div>

          {mine ? (
            <div className="space-y-1 rounded-2xl bg-tint p-5">
              <p className="font-display text-lg font-semibold text-foreground">Reserved for you</p>
              <p className="text-[15px] text-foreground">Vedoy will email you at {session?.user.email} to arrange payment and delivery.</p>
            </div>
          ) : null}

          <p className="flex items-center gap-3 text-[15px] text-foreground">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-tint">
              <CircleCheck className="size-5 text-primary" />
            </span>
            Cleaned, tested and sold by Vedoy.
          </p>

          {item.description ? (
            <div className="space-y-2">
              <h2 className="font-display text-lg font-semibold text-foreground">What we did and what to know</h2>
              <p className="whitespace-pre-line text-[17px] leading-relaxed text-foreground">{item.description}</p>
            </div>
          ) : null}

          <div className="flex flex-col items-start gap-3 text-[15px] font-semibold">
            <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Question about ${item.title}`)}`} className="flex items-center gap-2 text-primary hover:underline">
              <Mail className="size-5" />
              Ask Vedoy about this item
            </a>
            <Link to="/policy/$id" params={{ id: "returns" }} className="text-primary hover:underline">
              Returns and your money back
            </Link>
          </div>
        </div>
      </div>

      {similarItems.length > 0 ? (
        <section className="mt-16 space-y-4">
          <h2 className="font-display text-xl font-semibold text-foreground">Similar items</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {similarItems.map((other) => (
              <ListingCard key={other.id} item={other} />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
