import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, CONDITIONS } from "@/lib/api-schemas/vedoy";
import { SHARE_MAX_PERCENT, SHARE_MIN_PERCENT } from "@/lib/payout";
import { api, ApiError, uploadPhoto, type Category } from "@/lib/site-api";
import { CONDITION_INFO, kr, MAX_PHOTOS, SHIPPING_NOTE, type Condition } from "@/lib/site-copy";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/send-in")({
  head: () => ({ meta: [{ title: "Send in an item — Vedoy" }, { name: "description", content: "Tell Vedoy about the item you want to sell." }, { name: "robots", content: "noindex" }] }),
  component: SendIn,
});

// A chosen photo, with where it was saved once it has been uploaded.
type FormPhoto = { file: File; preview: string; path?: string };
type Suggestion = { state: "idle" } | { state: "loading" } | { state: "failed"; message: string } | { state: "done"; condition: Condition; reason: string };

const label = "block text-[15px] font-semibold text-foreground";

function SendIn() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const picker = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>("Phones");
  const [condition, setCondition] = useState<Condition>("Used");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [photos, setPhotos] = useState<FormPhoto[]>([]);
  const [suggestion, setSuggestion] = useState<Suggestion>({ state: "idle" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  function addPhotos(files: FileList | null) {
    const chosen = [...(files ?? [])].filter((file) => file.type.startsWith("image/")).map((file) => ({ file, preview: URL.createObjectURL(file) }));
    setPhotos((current) => [...current, ...chosen].slice(0, MAX_PHOTOS));
  }

  // Uploads the photos that are not saved yet, so asking for a suggestion and sending share one upload.
  async function uploadedPaths(): Promise<string[]> {
    const saved = await Promise.all(photos.map(async (photo) => ({ ...photo, path: photo.path ?? (await uploadPhoto(photo.file)) })));
    setPhotos((current) => current.map((photo) => saved.find((s) => s.preview === photo.preview) ?? photo));
    return saved.map((photo) => photo.path);
  }

  const hoped = Number(price.replace(/\D/g, ""));
  const shareRange = CONDITION_INFO[condition].share;

  async function suggest() {
    if (photos.length === 0 && description.trim().length < 10) return setSuggestion({ state: "failed", message: "Add a photo or describe the wear first, and we can suggest a grade." });
    setSuggestion({ state: "loading" });
    try {
      const imagePaths = await uploadedPaths();
      const result = await api.suggestCondition({ title: title.trim(), category, description: description.trim(), imagePaths });
      setCondition(result.condition);
      setSuggestion({ state: "done", condition: result.condition, reason: result.reason });
    } catch (error) {
      const busyNow = error instanceof ApiError && error.status === 429;
      setSuggestion({ state: "failed", message: busyNow ? "Lots of people are asking right now. Try again in a moment, or pick a grade yourself." : "We couldn't suggest a grade. Try again, or pick the one that fits best." });
    }
  }

  async function submit() {
    if (title.trim().length < 2) return setProblem("Tell us what the item is, for example “iPhone 12, 64 GB”.");
    setProblem("");
    setBusy(true);
    try {
      const [imagePath = null, ...extraImagePaths] = await uploadedPaths();
      await api.createSellRequest({ title: title.trim(), category, condition, description: description.trim(), askingPrice: price.trim() ? hoped : null, imagePath, extraImagePaths });
      await queryClient.invalidateQueries({ queryKey: ["sell-requests"] });
      toast("Sent to Vedoy. We'll look at it soon.");
      void navigate({ to: "/sell" });
    } catch {
      setProblem("We couldn't send it. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">Send in an item</h1>
      <form
        className="mt-8 space-y-8"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="space-y-2">
          <label htmlFor="title" className={label}>
            What is it?
          </label>
          <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="iPhone 12, 64 GB" maxLength={100} className="h-12 text-base md:text-base" />
        </div>

        <div className="space-y-2">
          <p className={label}>Photos</p>
          <p className="text-[15px] text-muted-foreground">Up to {MAX_PHOTOS}. Show the front, the back and any marks or cracks up close.</p>
          {photos.length > 0 ? (
            <ul className="flex flex-wrap gap-4">
              {photos.map((photo, i) => (
                <li key={photo.preview} className="text-center">
                  <img src={photo.preview} alt={`Photo ${i + 1}`} className="size-24 rounded-xl object-cover" />
                  <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos((current) => current.filter((p) => p.preview !== photo.preview))} className="py-2 text-[15px] font-semibold text-primary hover:underline">
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <input
            ref={picker}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            aria-label="Choose photos"
            onChange={(e) => {
              addPhotos(e.target.files);
              e.target.value = "";
            }}
          />
          {photos.length < MAX_PHOTOS ? (
            <Button type="button" variant="secondary" size="lg" onClick={() => picker.current?.click()}>
              {photos.length === 0 ? "Choose photos" : "Add another photo"}
            </Button>
          ) : null}
        </div>

        <div className="space-y-2">
          <p className={label}>Type</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Type">
            {CATEGORIES.map((c) => (
              <button key={c} type="button" aria-pressed={c === category} onClick={() => setCategory(c)} className={cn("min-h-10 rounded-full px-4 text-[15px] font-semibold", c === category ? "bg-primary text-primary-foreground" : "bg-tint text-tint-foreground hover:bg-primary/15")}>
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="wear" className={label}>
            Describe the wear
          </label>
          <Textarea id="wear" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Scratches, cracks, battery, what's included…" maxLength={1000} rows={4} className="text-base md:text-base" />
        </div>

        <div className="space-y-3">
          <p className={label}>Condition</p>
          <p className="text-[15px] text-muted-foreground">The grade decides the shop price and your share. A better grade gives more of both.</p>
          <Button type="button" variant="secondary" size="lg" disabled={suggestion.state === "loading"} onClick={() => void suggest()}>
            {suggestion.state === "loading" ? "Looking at your item…" : suggestion.state === "done" ? "Suggest again" : "Suggest a grade for me"}
          </Button>
          {suggestion.state === "idle" ? <p className="text-sm text-muted-foreground">We look at your photos and description and suggest a grade. You can always pick another.</p> : null}
          {suggestion.state === "loading" ? (
            <div className="space-y-2 rounded-2xl bg-tint p-5" aria-label="Working out a suggestion">
              <div className="h-3.5 w-1/3 rounded-full bg-muted" />
              <div className="h-3.5 rounded-full bg-muted" />
              <div className="h-3.5 w-2/3 rounded-full bg-muted" />
            </div>
          ) : null}
          {suggestion.state === "failed" ? (
            <p role="status" className="text-[15px] text-destructive">
              {suggestion.message}
            </p>
          ) : null}
          {suggestion.state === "done" ? (
            <div role="status" className="space-y-1 rounded-2xl bg-tint p-5">
              <p className="text-sm font-semibold text-tint-foreground">Suggested: {suggestion.condition}</p>
              <p className="text-[15px] text-foreground">{suggestion.reason}</p>
              <p className="text-sm text-muted-foreground">This is an automatic suggestion. Vedoy checks the item when it arrives and has the final say.</p>
            </div>
          ) : null}
          <div className="space-y-2" role="radiogroup" aria-label="Condition">
            {CONDITIONS.map((c) => {
              const selected = c === condition;
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setCondition(c)}
                  className={cn("grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border p-4 text-left", selected ? "border-primary bg-tint" : "border-border bg-background hover:bg-card")}
                >
                  <span className={cn("flex size-8 items-center justify-center rounded-full text-[15px] font-semibold", selected ? "bg-primary text-primary-foreground" : "bg-muted text-foreground")}>{CONDITION_INFO[c].grade}</span>
                  <span>
                    <span className="block text-[17px] font-semibold text-foreground">{c}</span>
                    <span className="block text-[15px] text-muted-foreground">{CONDITION_INFO[c].detail}</span>
                    <span className="block pt-1 text-[15px] font-semibold text-tint-foreground">{CONDITION_INFO[c].price}</span>
                  </span>
                  <span className="text-right">
                    <span className="block font-display text-lg font-semibold text-foreground">
                      {CONDITION_INFO[c].share[0]}–{CONDITION_INFO[c].share[1]}%
                    </span>
                    <span className="block text-sm text-muted-foreground">your share</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="hoped" className={label}>
            What do you hope it sells for? (optional)
          </label>
          <Input id="hoped" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="2 000 kr" maxLength={9} className="h-12 text-base md:text-base" />
          {hoped > 0 ? (
            <p className="text-[15px] text-foreground">
              If it sells for {kr(hoped)} as {condition}, your share would be about {kr((hoped * shareRange[0]) / 100)}–{kr((hoped * shareRange[1]) / 100)}.
            </p>
          ) : null}
          <p className="text-sm text-muted-foreground">
            Vedoy sets the shop price and your share of it, {SHARE_MIN_PERCENT}–{SHARE_MAX_PERCENT}%. The shares shown are what is usual for each grade.
          </p>
        </div>

        <div className="space-y-2 rounded-2xl bg-card p-5">
          <p className="text-[17px] font-semibold text-foreground">What happens next</p>
          <p className="text-[15px] text-foreground">We look at your item and propose a price and your share. You then choose whether to send it in.</p>
          <p className="text-[15px] text-foreground">{SHIPPING_NOTE}</p>
        </div>

        {problem ? (
          <p role="alert" className="text-[15px] text-destructive">
            {problem}
          </p>
        ) : null}
        <Link to="/policy/$id" params={{ id: "send-in" }} className="inline-block text-[15px] font-semibold text-primary hover:underline">
          Read the rules for sending in an item
        </Link>
        <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={busy}>
          {busy ? "Sending…" : "Send to Vedoy"}
        </Button>
      </form>
    </main>
  );
}
