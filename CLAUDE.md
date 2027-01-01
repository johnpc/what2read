# what2read — charter

A friends' book club app: anyone types their name, nominates books from Hardcover, and the group
votes on what to read next with a different voting method each round. Sibling of
[what2play](https://github.com/johnpc/what2play) (games, Amplify Gen 3); this one is **Amplify
Gen 2** because Gen 3 usage had left the free tier.

Live: https://what2read.jpc.io (Amplify app `main` branch).

## How we work

- John owns the **what** (product). You own every **how** (architecture, quality, testing). Don't
  ask him technical questions; make the call and note it under Decisions.
- Vertical slices: UI + hook + API op + tests land together. `npm run quality` must be green
  before a commit (husky runs lint-staged, typecheck, tests on every commit).
- Conventional commits (`feat:`, `fix:`, `chore:`…).
- Gen 2 only: `npx ampx …`, `defineBackend`, `amplify/`. Never Gen 3 commands (`aws amplifygen3`).

## Stack

- Vite 8 + React 19 + TypeScript strict (`noUncheckedIndexedAccess`), Tailwind v4, react-query,
  react-router 8 (`BrowserRouter`; Amplify rewrites `/<*>` → `index.html`).
- Backend (`amplify/`): `defineAuth` (email, nobody signs in; exists for the identity pool's
  guest role) + `defineData` with **no models**: only custom queries/mutations, every one handled
  by a Lambda. `functions/api` owns three CDK DynamoDB tables (Books, Rounds, Ballots; on-demand,
  PITR, RETAIN) wired in `backend.ts`. `functions/hardcover` proxies Hardcover's GraphQL with the
  `HARDCOVER_API_KEY` secret.
- Browser: `src/lib/backend.ts` → `generateClient<Schema>({ authMode: "identityPool" })`;
  `a.json()` args/fields travel as strings (`toJson`/`fromJson`).
- `shared/` is imported by both the Lambdas and the browser: types, ballot rules
  (`validateBallot`), tallies (approval, points, Borda, IRV, Condorcet), Hardcover parsing.

## Code organization

```
amplify/data/resource.ts        the API surface (custom types + ops), all allow.guest()
amplify/functions/api/          ops.ts (pure over a Store) · store.ts (Store + MemoryStore) ·
                                dynamo.ts · handler.ts (switch on info.fieldName)
amplify/functions/hardcover/    handler.ts: search (+ batch audiobook lengths), bookDetail; cache + budget
shared/                         types · ballot · tally · results · hardcover · format (+ tests)
src/features/access/            nameStore (localStorage, recent names), NameProvider, WhoAreYou, YouPanel
src/features/books/             booksApi · useBooks · BookCard · Shelf · NominateForm (+ useNominateForm)
src/features/hardcover/         useHardcover · BookSearch
src/features/rounds/            roundsApi · useRounds · useBallot · BallotEditor · RoundView · results UI
src/pages/                      one file per route, each inside <RequireName>
```

Rules: no `any`; hooks hold logic, components render; every data screen uses `LoadState`;
writes are optimistic with rollback (react-query `onMutate`/`onError`), failures surface via the
MutationCache toast; reconcile by polling (`refetchInterval`), there is no realtime.

## Vocabulary (John, 2027-01-01: be consistent)

- **Nominate / nomination** = a person's one book for the next vote (`nominatedBy`). Never
  "line up". **Suggest / suggestions** = the pile (`nominatedBy == null`). Never "bin" in the UI.
- Explore is the only entry point in the nav; every card has **Suggest** and **Nominate**. The
  `/nominate` route remains for "add it by hand" (linked from the bottom of Explore) and for
  `?hardcoverId=` deep links. The pitch is written on the shelf card (`PitchEditor`, `setNote`,
  only whoever added the book).
- Themes: `dark`, `light`, `slime` (`html[data-theme]`; `THEMES` in `src/lib/theme.ts`).

## Backend rules

- **Everything goes through `ops.ts`.** New capability = new op (pure, tested with `MemoryStore`)
  - a `case` in `handler.ts` + the custom op in `data/resource.ts` + an `*Api.ts` wrapper.
- Names are free text (1–40 chars). The caller says who they are (`me`); nothing verifies it.
  Honour system with guard rails, same as what2play.
- **Shelf model**: a book has `addedBy` (who put it on the shelf) and `nominatedBy` (whose one
  nomination slot it fills; null = suggestion bin). `nominateBook(lane)`, `promoteBook`,
  `withdrawBook` move books between bin and slot; lining up a new book displaces the old one into
  the bin (refused while the old one is in an open round). Only `nominatedBy != null` books may
  enter a round. Remove = `addedBy` only, never while someone else has it lined up or it's in an
  open round. `unpickBook` returns a book to the bin (slot cleared).
- Ballot shapes: `approval {approved:[ids]}`, `ranked {ranking:[ids]}` (**must rank every
  book**; the UI keeps a partial ranking as a local draft and only saves when complete),
  `points {points:{id:n}}` with a 10-point budget; `shared/ballot.ts validateBallot` is the trigger.
- **Live updates**: every mutation in `handler.ts` ends with `publish(kind, id)`, which writes a
  `ChangeEvent` row through the data client (`allow.resource(api)` at schema level). The browser
  (`src/lib/live.ts`) subscribes to `ChangeEvent.onCreate` and invalidates `books` / `rounds` /
  `["rounds", id]`. Polling (60 s / 30 s) is only a safety net. `a.handler.custom` subscriptions
  are NOT allowed with guest auth, which is why it's a model.
- **Every DynamoDB read is `ConsistentRead: true`** (`dynamo.ts`). Live updates make tabs
  refetch the instant a write is announced; an eventually-consistent scan can miss that write and
  the tab then looks stale until the next poll (flaked the e2e suite on 2027-01-01).
- Mutations invalidate on **settle**, not just success: a failed optimistic write's rollback can
  itself be stale (the round closed under you) and must be replaced by a refetch.
- **Reading state**: a picked book is "We're reading" until `setDone`; `finishedBy[]` per person
  (`markFinished`), `meetingAt` (`setMeeting`). `unpickBook` clears all of it. `splitShelf` gives
  `reading` (picked, not done) and `read` (done). History shows Read; Now shows the current read.
- **Ratings**: `Book.ratings: {by, stars ½–5 in half steps (`isValidStars`), note ≤200, at}[]`, one per person (`rateBook`; stars
  null clears). Only for picked books; `unpickBook` wipes them. `shared/ratings.ts summarizeRatings`
  for the average. UI: `Stars.tsx` (two half-width radio buttons per star, "3.5 stars"), `Ratings.tsx` ( `RatingsPanel` on ReadingNow + Read
  history, `RatingSummary` chip on picked cards).
- **Deadlines**: `Round.closesAt` (+ `autoClosed`). Enforced lazily in `ops.autoCloseDue()`, run
  by the handler before `listRounds`/`roundDetail`: a due round with ≥1 ballot closes to
  `computeResults().winners[0]`; one nobody voted in stays open. No scheduler to operate.
- Home = `nextUp()` strip (vote → reading → ready → empty) + `SlotHero` (your slot) + others'
  nominations + `BinShelf` (cards ≤6, cover shelf above) + `ReadingNow`. `VoteBar` is global.
  Swaps go through `ReplaceSheet` (both covers), never `window.confirm`. Enter in the nominate
  form = bin. Theme tokens are CSS variables (`html[data-theme]`, `src/lib/theme.ts`).
- Explore (`exploreBooks`): sections trending (`books_trending` ids → `books`), new (release_date
  last 92 d), hot (this year), mostRead, mostRated, topRated (≥5000 ratings); filters are a Hasura
  `where` (`shared/explore.ts buildWhere`) plus a client-side `matchesFilters` pass, because
  `editions: {...}` means "some edition matches" while the card shows the most popular one.
  Section + filters live in the URL (`urlState.ts`) so Back restores them. Hardcover lists need
  `read:lists`, which the token lacks (no NYT bestsellers).
- Hardcover: 60 req/min per token. The function caches 10 min and refuses past 50/min.
  Search = 2 calls (Typesense search + `books(where id _in)` for `audio_seconds`).
- Local loop: `npm run sandbox:once` (deploys a personal sandbox, writes `amplify_outputs.json`),
  `npm run check-flow` (two members exercise every op incl. refusals), `npm run dev`.
  Sandbox secret: `npx ampx sandbox secret set HARDCOVER_API_KEY --profile personal`.
  The hosted secret lives in SSM at the **shared** path `/amplify/shared/<appId>/HARDCOVER_API_KEY`
  (SecureString; app `d1ft7qws1zg8k6`). NOT `/amplify/<appId>/main/...`: Amplify's runtime reads
  `/amplify/<appId>/main-branch-<hash>/...` or the shared path, and a missing secret leaves the env
  var as the literal placeholder → "Hardcover returned 401" (bit us 2026-12-31). After changing the
  value, recycle the function (any config touch) so warm containers re-resolve it. The same token
  is in Vaultwarden (`vw.sh get HARDCOVER_API_KEY`) and ~/.homie-secrets/jpc.env.
- DNS: jpc.io is on **Cloudflare**; `what2read` CNAME + ACM validation CNAME must stay
  **DNS-only** (grey cloud). Token `CLOUDFLARE_API_TOKEN` in ~/.zshrc.
- Deploy: push to `main`; Amplify builds backend (`ampx pipeline-deploy`) then `dist/`.

## Definition of done

1. `npm run quality` green. 2. Unit tests for any pure logic (ops over MemoryStore).
2. `npm run check-flow` against the sandbox if the API changed. 4. Pushed, Amplify build green,
   clicked through at https://what2read.jpc.io. 5. README updated.

## Decisions

- 2026-12-31 Amplify Gen 2, not Gen 3: John's Gen 3 usage is past the free tier. Gen 2's
  AppSync + Lambda + DynamoDB on-demand + Cognito guest role costs ~nothing at club scale.
- 2026-12-31 No models, Lambda-only API: keeps what2play's "the only API is the functions"
  shape; secret ballots can't be enforced with generated model resolvers.
- 2026-12-31 Any name, typed: no members table. Recent names (this device) and names already
  seen in the data are offered as shortcuts.
- 2026-12-31 Hardcover for nominations (John has a read:catalog token); audiobook length from the
  most popular audio edition with `audio_seconds`; summaries/compilations filtered out of search.
- 2026-12-31 "Picked", not "read": closing a round takes the winner off the shelf; "Back to the
  shelf" undoes it from History.
- 2026-12-31 Found by the e2e suite: `BookCard` as a picker inside the new-round form submitted
  it (a bare `<button>` is `type=submit`), so toggling a book opened voting. Fixed with
  `type="button"` + a component regression test. Lesson: any `<button>` rendered inside a form
  needs an explicit type.
- 2026-12-31 Ballot saves are serialised (`saveQueue.ts`), the draft ignores server copies while
  a save is in flight, and each successful save refetches the round. Two quick taps plus a
  poll/focus refetch could otherwise reset the ballot to a stale copy (seen with three players).
- 2026-12-31 John: one true nomination per person per vote + a suggestion bin; replacing asks
  first and keeps the old book in the bin; ranked ballots must rank every book; everyone's full
  ballot is shown after the round; Explore page with Hardcover sections and filters; everything
  live without refresh.
- 2026-12-31 Found by the e2e suite: a nomination's optimistic insert duplicated the row a live
  update had already delivered (dedupe by id); a failed ballot save rolled back to a stale "open"
  round and hid the close until the next poll (invalidate on settle); Explore lost its filters on
  Back (state moved to the URL).
- 2027-01-01 John: ratings so you can see what everyone thought → stars + note per person.
- 2027-01-01 John: "do all of these" on the UX brainstorm. Shipped 19 of 20 (next-up strip, slot
  hero, vote bar, drag ranking, swap sheet, bin shelf, card chips/expand, round page order + Close
  behind a button, pitch as subtitle, reading state, deadlines + waiting-on, length balance +
  presets, avatars, light theme, bottom tabs, copy, empty-state art + first-run, neutral toasts,
  Enter = bin). Skipped #13 (friends' Hardcover want-to-read needs per-user Hardcover auth).
- 2026-12-31 `npm ci` vs bundled deps: npm 11 writes a lock that misses nested _bundled_ entries
  under `@aws-amplify/{graphql-api,data}-construct` (toolkit-lib 1.19.0, @opentelemetry/core
  2.0.0), so `npm ci` fails in Amplify's build. Fix: run `npm install` a second time over the
  installed tree (records most), graft the rest from a sibling lock (yall). `npm run check:lock`
  guards it; it runs first in `quality`.
- 2026-12-31 **Production outage, ~20 min**: renaming `nominatedBy` → `addedBy` + nullable
  `nominatedBy` shipped without migrating rows John had already created; `listBooks` then failed
  on the non-null `addedBy` for everyone. Fix: `migrateLegacyBook` runs on every read and persists
  the migrated row. Rule: any change to a stored shape ships with a read-time migration in `ops.ts`
  (there are no SQL migrations here) and a unit test with a legacy row.
