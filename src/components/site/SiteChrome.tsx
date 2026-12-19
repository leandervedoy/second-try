import { Link } from "@tanstack/react-router";

import wordmark from "@/assets/wordmark-black.png";
import { useSession } from "@/lib/site-api";
import { CONTACT_EMAIL, POLICIES } from "@/lib/site-copy";

const nav = "rounded-full px-3 py-2 text-[15px] font-semibold text-foreground hover:bg-tint hover:text-tint-foreground";
const active = { className: "bg-tint text-tint-foreground" };

export function SiteHeader() {
  const { session } = useSession();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-end gap-2" aria-label="Second Try by Vedoy, to the shop">
          <span className="font-display text-2xl font-bold tracking-tight text-foreground">Second Try</span>
          <span className="flex items-center gap-1 pb-0.5">
            <span className="font-display text-sm font-semibold text-primary">by</span>
            <img src={wordmark} alt="Vedoy" width={52} height={22} className="h-[22px] w-auto" />
          </span>
        </Link>
        <nav className="flex items-center gap-1" aria-label="Main">
          <Link to="/" className={nav} activeProps={active} activeOptions={{ exact: true, includeSearch: false }}>
            Shop
          </Link>
          <Link to="/sell" className={nav} activeProps={active}>
            Send in
          </Link>
          <Link to="/saved" className={nav} activeProps={active}>
            Saved
          </Link>
          {session ? (
            <Link to="/account" className={nav} activeProps={active}>
              Account
            </Link>
          ) : (
            <Link to="/auth" className="rounded-full bg-primary px-4 py-2 text-[15px] font-semibold text-primary-foreground hover:bg-primary/90">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-8 px-4 py-10 sm:px-6">
        <div>
          <img src={wordmark} alt="Vedoy" width={96} height={41} loading="lazy" className="h-10 w-auto" />
          <p className="mt-2 font-display text-xs font-semibold tracking-[0.25em] text-muted-foreground">A SECOND TRY</p>
        </div>
        <nav aria-label="Policies" className="flex flex-col gap-2 text-[15px]">
          {POLICIES.map((policy) => (
            <Link key={policy.id} to="/policy/$id" params={{ id: policy.id }} className="text-foreground hover:text-primary hover:underline">
              {policy.title}
            </Link>
          ))}
        </nav>
        <div className="text-[15px]">
          <p className="font-semibold text-foreground">Contact Vedoy</p>
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">
            {CONTACT_EMAIL}
          </a>
        </div>
      </div>
    </footer>
  );
}
