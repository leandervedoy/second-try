import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";

import type { Listing } from "@/lib/site-api";
import { kr } from "@/lib/site-copy";

export function ListingCard({ item, eager = false }: { item: Listing; eager?: boolean }) {
  const bids = item.bidding?.open ? (item.bidding.bidCount === 0 ? "no bids yet" : item.bidding.bidCount === 1 ? "1 bid" : `${item.bidding.bidCount} bids`) : null;
  return (
    <Link to="/item/$id" params={{ id: item.id }} className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt="" width={400} height={400} loading={eager ? "eager" : "lazy"} className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
        ) : null}
        {item.bidding?.open ? <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground">Bidding</span> : null}
        {item.status === "reserved" ? <span className="absolute left-2 top-2 rounded-full bg-background px-2 py-1 text-xs font-semibold text-foreground">Reserved</span> : null}
        {item.saved ? (
          <span className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-background">
            <Heart className="size-4 fill-primary text-primary" aria-label="Saved" />
          </span>
        ) : null}
      </div>
      <div className="pt-2">
        <p className="font-display text-lg font-bold text-primary">{kr(item.bidding?.open ? (item.bidding.highestBid ?? item.price) : item.price)}</p>
        <p className="line-clamp-2 text-[15px] text-foreground group-hover:underline">{item.title}</p>
        <p className="text-sm text-muted-foreground">{bids ? `${item.condition} · ${bids}` : item.condition}</p>
      </div>
    </Link>
  );
}

export const GRID = "grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 xl:grid-cols-4";

export function ListingGrid({ items }: { items: Listing[] }) {
  return (
    <div className={GRID}>
      {items.map((item, i) => (
        <ListingCard key={item.id} item={item} eager={i < 4} />
      ))}
    </div>
  );
}

export function ListingGridSkeleton() {
  return (
    <div className={GRID} aria-label="Loading items">
      {[0, 1, 2, 3].map((i) => (
        <div key={i}>
          <div className="aspect-square rounded-xl bg-muted" />
          <div className="mt-2 h-5 w-24 rounded bg-muted" />
          <div className="mt-1 h-4 w-32 rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}

export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div className="py-12 text-center">
      <p className="text-foreground">We couldn't load {what}.</p>
      <button type="button" onClick={onRetry} className="mt-2 px-4 py-2 font-semibold text-primary hover:underline">
        Try again
      </button>
    </div>
  );
}
