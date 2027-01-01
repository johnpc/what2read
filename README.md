# what2read

**One question for the book club: what are we reading next?** Anyone types their name, nominates
books, then the group votes. Pick a different voting method each round and see how they disagree.

Live at **https://what2read.jpc.io** · no accounts, no passwords: open it, type your name.

Sibling of [what2play](https://github.com/johnpc/what2play), rebuilt for books on Amplify Gen 2.

## What it does

- **Nominate** — search [Hardcover](https://hardcover.app), pick a book, and the card fills
  itself: cover, blurb, author, year, page count, rating, genres, and the **audiobook length**
  (from the most popular audio edition) with its narrator. Add a one-line pitch. Not on
  Hardcover? Add it by hand.
- **Two words.** _Nominate_ = your one book for the next vote. _Suggest_ = drop it in the
  suggestions pile for the group to consider now or later; anyone can nominate a suggestion.
  Nominating a second book asks first and sends the previous one back to suggestions.
  Nominations inside an open vote are locked until it closes.
- **Explore is the way in** — search Hardcover, or browse trending, new releases, hot this year,
  most read, most rated and highest rated; filter any of it by genre, audiobook length, pages
  and year. Every card has **Suggest** and **Nominate** buttons. Add a pitch on the shelf card
  afterwards; "add by hand" covers books Hardcover lacks.
- **Live** — every nomination, vote, close and delete reaches every open tab within a second
  (AppSync subscriptions); nobody refreshes.
- **A clear loop** — Now leads with one sentence on what's happening and what to do; your
  nomination is a hero card with Swap/Withdraw; a "Vote now" bar follows you while a vote is open
  and you haven't voted; the winner becomes **We're reading** with per-person "I finished it",
  a meeting date, and "We're done" → Read history → next vote.
- **Ratings** — once the club has picked a book, everyone rates it ½–5 stars in half steps with an optional
  one-liner; the reading card, Read history and the Now strip show the average and each
  person's take. One rating per person, change it any time.
- **Deadlines** — a round can carry a deadline; once it passes, the next read auto-closes it to
  the leader. The round page lists who it's still waiting on.
- **Ranked by drag** — drag to reorder (arrows and tap-to-place too); every book must be placed.
- Dark, Light paper and Slime (orange, green goo, zero dignity) themes, avatars, a bottom tab bar on phones, a three-line first-run explainer,
  neutral confirmation toasts, and a collapsing cover shelf when the suggestion bin grows.
- **Rounds** — start a vote over the shelf (or a subset). Choose the method:
  - _Approval_: tick everything you'd happily read.
  - _Ranked choice_: order **every** book (a partial ranking is only a draft); decided by
    instant-runoff, with Borda and Condorcet shown alongside so you can argue about it.
  - _10 points_: spend a budget however you like.
- **Secret or open ballots** — hide choices until the round closes, or watch the live tally.
- **Close & read** — the winner comes off the shelf. Results show the tally and **everyone's
  ballot in full** (each person's order, ticks or points). History keeps every round; a picked
  book can go back to the bin.

## Built on AWS Amplify Gen 2

| Piece     | What it is here                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------- |
| Hosting   | Vite SPA on Amplify Hosting (static), `main` auto-builds                                            |
| API       | AppSync custom queries/mutations only (no models), each handled by a Lambda                         |
| Data      | Three DynamoDB tables (Books, Rounds, Ballots), on-demand, defined in CDK in `amplify/backend.ts`   |
| Access    | Nobody signs in: Cognito identity pool **guest** credentials; you say who you are with a typed name |
| Rules     | `amplify/functions/api/ops.ts` validates every write; secret ballots are filtered server-side       |
| Hardcover | `amplify/functions/hardcover` proxies the GraphQL API with a secret key, caches, and rate-limits    |

## Develop

```bash
npm install
npm run sandbox:once     # deploy a personal sandbox backend, writes amplify_outputs.json
npm run fix-lock         # after any npm install: re-add bundled entries npm drops (see CLAUDE.md)
npm run dev              # http://localhost:5173
npm run check-flow       # two members exercise every API op, including every refusal
npm run test:e2e         # Playwright: Alice, Bob and Carol in separate browsers against the sandbox
npm run quality          # lock check, lint, format, typecheck, tests + coverage, build
```

The Playwright suite (`e2e/`) is multi-player: three named players in separate browser contexts
run every real path against the live sandbox API: nominating from Hardcover (with the audiobook
length) and by hand, duplicate and permission refusals, all three voting methods, secret vs open
ballots, cross-player live updates (must arrive in under 6 s), closing by a non-creator, ties,
delete-while-viewing, stale-tab conflicts, deep links, the one-nomination replace flow, and the
Explore filters. It runs against a production build (`vite preview`). Data is tagged `[e2e]`
and cleaned up through the API.

The sandbox needs the Hardcover key once: `npx ampx sandbox secret set HARDCOVER_API_KEY`.

## Layout

```
amplify/                backend: auth (guest only), data (custom ops), functions/api, functions/hardcover
shared/                 types, ballot rules, tallies, Hardcover parsing — used by Lambdas and browser
src/features/{access,books,hardcover,rounds}/   api · hooks · components · tests
src/pages/              one file per route
scripts/check-flow.mjs  end-to-end API check against a deployed backend
```
