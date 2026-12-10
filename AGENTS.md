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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture
- Use TanStack file routes with leaf metadata, shared storefront chrome in the root, and Query-backed public catalog reads through server functions so SSR remains safe.
- Keep catalog and user state in Cloud; profiles hold display fields only, protected user_roles hold privileges, and signup assigns only customer so public registration cannot escalate access.
- Use database RLS as the authorization boundary for every catalog mutation and owner-scoped customer record; UI visibility is not authorization.
- Keep visual styling in global semantic tokens; serve public catalog photos only through signed URLs minted after verifying an active product references the object, while raw object reads stay owner/admin scoped to protect unrelated uploads.
- Commerce mutations use authenticated database RPCs with per-user cart locks, stock row locks, price snapshots and owner/staff authorization; direct order writes are revoked to prevent forged totals or payments.
- Cart, checkout, orders and admin are protected TanStack routes; their browser queries use the generated client and database RLS.
- Run Google sign-in through Lovable-managed OAuth and reconcile only display fields into the caller's own profile from the root auth listener, keeping privileges in `user_roles` to prevent client-side role escalation.
