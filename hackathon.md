# Hackathon log

- **Project:** Wayward
- **Event:** Build Break
- **What it does:** Tests a hospital's written directions on three simulated visitors, shows which words fail and for whom, and fixes them.
- **Live app:** https://exciting-oriole-49.convex.site
- **Repo:** https://github.com/PeytonLi/Wayward
- **Frontend:** Convex static hosting
- **Convex deployment:** https://exciting-oriole-49.convex.cloud
- **Components:** @convex-dev/static-hosting
- **Partner stack:** convex, workos, assemblyai, sentry, hedra
- **Convex features:** schema, indexes, queries, mutations, actions, scheduled functions, realtime subscriptions
- **Auth:** WorkOS
- **AI models:** AssemblyAI universal-3-pro and universal-2, hedra-avatar (first render pending)
- **Started:** 2026-12-25T23:34:30Z
- **Last updated:** 2026-12-27T19:29:58Z

## Partner evidence

- **Convex:** runs the simulation, stores guest tests, team reviews and "I'm lost" reports, pushes them live, hosts the site (`convex/schema.ts`, `convex/runs.ts`, `convex/reports.ts`, `convex/reviews.ts`, `convex/convex.config.ts`)
- **WorkOS:** AuthKit sign-in and organization roles for team review, on a staging tenant (`convex/auth.config.ts`, `convex/reviews.ts`, `src/Review.tsx`)
- **AssemblyAI:** transcribes spoken directions with a time for every word (`server/transcribe.ts`, `convex/speech.ts`)
- **Sentry:** error reports with all user content stripped out (`src/diagnostics.ts`, `tests/privacy.test.ts`)
- **Hedra:** talking video for Margaret, one of the three visitors. The script sends her portrait and recorded line to `hedra-avatar` through the Hedra v3 API and puts the returned clip in the app. Build tooling; first render is waiting on API credit, so the current clip is a local stand-in (`video/hedra.mjs`, `src/Visitor.tsx`, `video/margaret.py`)

## Log

### 2026-12-25 - 599cbbb

Built the first studio: a two-floor fictional hospital, a rule-based simulator
for three visitors, guest workspaces that sync through Convex, team review
behind WorkOS, word-timed transcripts from AssemblyAI and sanitized Sentry
reports. Convex features: schema, indexes, queries, mutations, actions,
scheduled cleanup (`src/domain.ts`, `convex/runs.ts`, `convex/speech.ts`).

### 2026-12-26 - 88ecf70

Added the demo video source and replaced a robotic reception voice, with word
timings measured again to match (`video/build.py`, `src/sample.json`).

### 2026-12-26 - 44c01c8

Extended the test from one department to all five. Added a one-step repair for
every department, read-only links, printing, and a parser that names any clause
it cannot test (`src/domain.ts`, `src/parser.ts`).

### 2026-12-26 - 3610616

Rebuilt the screen around one question, with both floors visible at once
(`src/Scene.tsx`, `src/Menu.tsx`). Then added "I'm lost" QR codes whose reports
land on the model live, whole lists of letters, handouts in four languages and
a page for drawing any building over its floor plan. Convex features: indexed
reports, realtime subscription, scheduled deletion (`convex/reports.ts`,
`src/Lost.tsx`, `src/Batch.tsx`, `src/handout.ts`, `src/plan.ts`).

### 2026-12-26 - 39427dd

Added a page that explains who Wayward is for and what getting lost costs, with
sources and a calculator (`src/Why.tsx`). Margaret now speaks in a stand-in clip
until the Hedra one can be generated (`src/Visitor.tsx`). Made approving easier
to find in team review (`src/Review.tsx`), and filmed the demo again
(`video/build.py`).

### 2026-12-27 - 2547d3b

Filmed a longer demo of the live app: the value page, all five departments,
word changes, letter batches, handouts, "I'm lost" codes, drawing a building
and a real team sign-off seen live on a second account (`video/record.mjs`,
`video/build.py`). A building with one level now fills the screen
(`src/style.css`).
