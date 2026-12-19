<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- The Expo phone app in `expo/` is the main product; the web app at the root is its backend and also the customer website for PC. Why: the owner asked for an iPhone and Android app, then for a website customers can use on a PC.
- Website pages read and write through the same operations as the phone, via `src/lib/site-api.ts` in the browser (queries and handlers, never loaders); customer wording lives in `src/lib/site-copy.ts` and mirrors `expo/lib/vedoy.ts` and `expo/lib/policies.ts`, changed together. Why: one set of rules and texts for phone and website.
- The phone reads and writes data only through operations in `src/routes/api/public/`, called via `expo/lib/api.gen.ts`. Why: installed builds depend on that contract.
- Photos live in the private `listing-images` bucket (no direct reads for shop photos; `requests/<user id>/` readable by owner and staff) and reach the phone as links signed on the server in `signPaths`, only for rows the caller could read. Why: the workspace blocks public buckets.
- Staff rights come from `user_roles` (`admin`) checked with `has_role` on the server. Why: roles on client or profile can be forged.
- The seller's share is set per item by staff on accept and stored in `sell_requests.share_percent`; its allowed range lives in `src/lib/payout.ts` and `expo/lib/vedoy.ts`, changed together. Why: the range is shown on the phone and enforced on the server.
- AI calls run on the server through `@lovable.dev/ai-gateway` in a `*.server.ts` helper, with prompt and answer parsing in a plain sibling file that tests cover; the phone reaches them through an operation that requires sign-in. Why: the key and prompt stay off the phone, and an open AI route could be called in a loop.
- Bids are accepted only by the database function `place_bid`, which checks the round and the minimum in one step; the step and round states are mirrored in `src/lib/bidding.ts` and `expo/lib/vedoy.ts`, changed together. Why: two people bidding at once must not both win, and the phone shows the same minimum.
