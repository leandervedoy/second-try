import type { SellRequest } from "@/lib/site-api";
import { kr, SHIPPING_NOTE, statusText, STEPS } from "@/lib/site-copy";
import { cn } from "@/lib/utils";

/** One sent-in item: its photo, where it is on the loop, and the share once it sells. */
export function RequestRow({ request }: { request: SellRequest }) {
  const text = statusText(request.status);
  const at = STEPS.findIndex((step) => step === request.status);
  const declined = request.status === "declined";
  const shipping = request.shippingCost ? `, minus ${kr(request.shippingCost)} shipping` : "";
  const detail =
    request.payoutAmount != null
      ? `Sold for ${kr(request.salePrice ?? 0)}. Your ${request.sharePercent}% share${shipping}: ${kr(request.payoutAmount)}.`
      : request.shopPrice != null
        ? `In the shop for ${kr(request.shopPrice)}. You get ${request.sharePercent}% when it sells${shipping}.`
        : request.status === "approved"
          ? `${request.proposedPrice != null ? `We propose selling it for ${kr(request.proposedPrice)}. Your ${request.sharePercent}% share would be about ${kr((request.proposedPrice * request.sharePercent) / 100)}.` : `We'd like to sell this. You get ${request.sharePercent}% of the sale price.`} Send it in if that works for you. ${SHIPPING_NOTE}`
          : request.status === "arrived"
            ? `${text.detail} You get ${request.sharePercent}% of the sale price${shipping}.`
            : text.detail;
  return (
    <li className="flex gap-4 py-4">
      <div className="size-20 shrink-0 overflow-hidden rounded-lg bg-muted">{request.imageUrl ? <img src={request.imageUrl} alt="" loading="lazy" className="size-full object-cover" /> : null}</div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="truncate text-[17px] font-semibold text-foreground">{request.title}</p>
        <p className={cn("text-[15px] font-semibold", declined ? "text-muted-foreground" : "text-primary")}>{text.label}</p>
        {declined ? null : (
          <div className="flex max-w-sm gap-1 py-1" aria-hidden>
            {STEPS.map((step, i) => (
              <div key={step} className={cn("h-1 flex-1 rounded-full", i <= at ? "bg-primary" : "bg-muted")} />
            ))}
          </div>
        )}
        <p className="text-sm text-muted-foreground">{detail}</p>
        {request.staffNote ? <p className="text-sm text-foreground">From Vedoy: {request.staffNote}</p> : null}
      </div>
    </li>
  );
}
