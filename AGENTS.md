- Bottom nav is fixed for everyone (Aujourd'hui · Famille · + · Moi · Menu, Santé lives under Famille) and shares one visibility rule (`src/lib/bottomNavVisibility.ts`) with the floating day/night button — one predictable place for every tool, no overlap.
- Active spaces are stored per account on `profiles.active_spaces` (version 0 = legacy, all active); hiding a space only changes suggestions (next action, help-now), never navigation or business data — keeps data safe.
- "Éclosia m'aide maintenant" (src/lib/helpNow.ts) is a deterministic rule-based matcher over the signed-in account's own data, no AI call — reliability first, extensible rule by rule.

- Child situations live in `child_situations` (one per event) + `child_situation_observations` (append-only, "Refaire" always inserts) — history is never overwritten.
- Child adaptation (`src/lib/childAdapt.ts`) and situation rules (`src/data/situationTemplates.ts`) are deterministic, no AI; pictograms (`src/data/pictograms.ts`) carry source/licence so only commercially licensed sets get added.
- Sales pages wrap in `.nanah-landing`, which inverts the `night` tokens for the light Nanãh look and restores them inside `.landing-phone`; buy buttons use `.landing-cta` — one scoped theme instead of restyling every section.
- The sales page (src/pages/Index.tsx) uses the components in src/components/landing/v5; its phone visuals are coded mock screens of the real UI with sample first names (no real user data, no screenshots to keep up to date).
- Keep `text-night` dark on opaque `bg-night-foreground` surfaces through the shared light-surface foreground token, because those surfaces stay light in both themes.
- Keep unapproved Nana SQL under `.lovable/prepared/nana-lot02`; family RPC activation is code-only in `src/lib/familyAuthorization.ts` after SQL/signature validation, so browser storage cannot enable an unapplied contract.
- Family invitation and management queries are keyed by account and invalidated together after decisions, to prevent stale membership states.
- The family email service checks the caller-owned invitation and its pending/unrevoked/unexpired state before sending, to avoid emailing unusable links.
- Nana family authorization mutations must verify the household owner and serialize on the household row before invitation or membership locks, to keep consent and revocation atomic.
- Keep unapproved Nana lot 03 SQL under `.lovable/prepared/nana-lot03`; shared profile reads go through `src/lib/familyProfiles.ts` and shared screens stay read-only even when direct RPC mutations exist.
- Child observation history stays append-only in every path and rollback: a follow-up before final Save inserts a new observation, never an update.

- Daily statistics use existing date and completion fields and surface read failures, so unavailable counts never appear as zero.
- Help-now context is query-keyed by account and matching waits for successful context loading, so family suggestions cannot use empty or another account’s data.

- Brain-dump drafts persist per account in Cloud, with row IDs saved before writes and insert-on-conflict-ignore retries, so partial saves and repeat confirmation never overwrite existing entries or duplicate them.
- Copilot preferences stay in `profiles.personalization_prefs.copilot`, read through `useCopilotProfile`, and next-action ranking reuses existing goals and daily planner data: one profile and one suggestion engine, never parallel stores.
- Daily organization composes the existing `daily_planner`, `todo_items`, `agenda_events`, and `appointments` data through `src/lib/dayPlan.ts`; task moves update `todo_items.due_date` and emit the shared pulse change, never a parallel schedule.
- Day reviews extend the account-owned `daily_planner` row and existing task/emotion data; only rows with `review_saved_at` may influence next-day ranking, and missing feelings stay unknown.
- Day review writes use `reviewSaveQueue` to serialize revisioned snapshots and upsert the same account/day row; show “saved” only after the latest revision is server-confirmed, keep failures pending for retry, and wait for confirmation before in-app leave.
- Onboarding steps come from `src/lib/onboardingSteps.ts` over the existing profile: known answers are skipped, nothing is required, and completion is stored on `profiles.onboarding_completed_at` as well as locally, so it never re-shows on another device.

- Payment return screens must distinguish a paid Mollie payment from account access: authorized is not paid, and success content requires a server-read premium profile, to avoid premature confirmations.

- Payment confirmations checkpoint account, premium and emails in the existing quote row; only the execution-owner RPC may advance or close it, and a new delivery may take over only after the owner's lease (renewed at each checkpoint) has expired, with a fresh owner token — so a crashed execution resumes via Mollie's retries (`in_progress` answers 503) while a stale one is fenced out.
- Payment claim/advance SQL is applied (user-approved); draft any further payment SQL under `.lovable/prepared/nana-achat` and apply it before the functions that call it ship, and never switch the linked test Mollie connection into the existing payment flow without authorization — a deployed webhook calling a missing RPC blocks every activation.
- Buy buttons on pages reachable signed-out use `useGuestCheckout` (email dialog before checkout), because the server refuses guest payments without an activation email.
- Nanãh's mockup styling uses scoped `nanah-*` classes and the presentation-only `NanahWelcome` in existing screens; preserve the fixed navigation and account-selected PULSE companion to avoid behavioral changes.
- Internal PageTransition screens share NanahChrome and scoped theme tokens under the existing bottom-navigation visibility rule, so the reference styling stays consistent without changing public/legal pages or app logic.
- The eight-week programme lives in `src/data/parcoursSemaines.ts` (outline) and `src/data/parcoursJours.ts` (56 owner-supplied day sheets); per-account answers and status are stored in `parcours_day_entries` / `parcours_week_reviews`, saved through `useAutosavedAnswers` (server-confirmed), and never shared with family; the 48 week sequences stay out until the owner writes them, so no invented content ships.

- Paid content (activity guides, LSF lessons, extra emotion steps) lives in Cloud tables gated by `public.has_paid_access()`, never in bundled source: a route guard only hides content.
- Family files open by authenticated download (`src/lib/privateFiles.ts`), never signed URLs; outside sharing uses revocable `document_share_links` + `shared-document`, so removing access takes effect at once.
- Push sends go only to browser push services: `_shared/pushEndpoint.ts` and the `push_subscriptions_endpoint_allowed` constraint share one allowlist, so a saved address can never make the server call another host.
- Purchases are matched to accounts by `profiles.email`, which only the server may change (`keep_profile_email` trigger), so an account can never claim another person's payment.
- Personal « Moi » data shared by the portrait, Copilot and private moments is read through `src/lib/personalContext.ts`, as recorded facts only, and journal text never feeds the Copilot — one reading, private by design.
- « Mon portrait » never reads the private journal and derives its suggestions by fixed rules (no AI); hide/correct choices live in `profiles.personalization_prefs.portrait` (`src/lib/portrait.ts`) and never rewrite source rows — private, explainable and reversible.
- « Mon chemin » and « Frise » derive their chronology at read time from the source tables (`fetchPathData`, no journal content, no copy), and past AI readings are shown only in the Livre — one source per information, no repetition.
- « Mes petits moments » come only from server-recorded `user_badges` (database triggers plus `sync_gentle_moments`), never recomputed from sources or device storage, and every feeling save sends `device_timezone` — so deleting a source never erases a moment and days stay local.
- Family overview, search, deadlines and Copilot family items read through `src/lib/familyOverview.ts`; rows from other accounts pass `scopeRows` (shared member only) on top of access rules, and nothing is copied or stored — isolation checked twice, one source.
- Budget figures, risks, estimates and Budget Copilot answers come from `src/lib/budgetInsights.ts` over `budget_entries`/`bills` with fixed rules (no AI); pay day and goal amounts annotate existing `personal_goals` in `profiles.personalization_prefs.budget` — no invented amount, no parallel ledger.
- Calendar and task screens read through `useOrganisation` and `src/lib/organisation.ts` over the existing `agenda_events`, `appointments` and `todo_items`; every due-date or event-time change re-arms its reminder (`reminder_sent_at: null`), and family `profile_id` is set only at creation — one source, and the database refuses re-attachment.
- Health follow-up and search live in `src/lib/health.ts` over existing health, energy and feeling tables with fixed rules (no AI); sleep, which has no table, sits in `profiles.personalization_prefs.wellbeing` (owner-only, re-read before writing) — no parallel medical record and no unapproved migration.
