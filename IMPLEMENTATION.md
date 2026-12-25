# Wayward | Implementation plan

December 25, 2026 · Solo developer · [Product requirements and golden journey](PRD.md)

**First milestone:** Run the complete Linden Hospital A–E sequence in automated tests and a plain event list before investing in the 3D scene. The decision log drives every view. Reserve January 13–15 for release work.

## 1. Assumptions and choices

The workspace started empty. These are proposed choices. Verify current provider documentation, event terms, credentials and quotas at setup. Target the [Build Break](https://buildbreak.sh/) final deadline of January 15, 2027 at 5 PM Pacific, with January 14 as the internal submission date. Plan for 15 focused build days plus testing and contingency. An earlier weekly submission is optional.

| Area | Choice | Reason |
| --- | --- | --- |
| Web | TypeScript, React, Vite, static deployment | One browser studio and lightweight public sample pages |
| Visuals | Three.js via React Three Fiber, SVG fallback | Both views consume authored coordinates and event times |
| Backend | Convex queries, mutations and actions | Versioned state, server-side validation, reactive progress and shared results |
| Speech | AssemblyAI through a server action | Time-aligned transcript for phrase inspection, with typed and prerecorded paths |
| Language | Controlled phrase grammar and editable step chips first | Known deterministic coverage. Add optional structured language extraction only after validation works. |
| Diagnostics | Sentry with explicit safe fields | Measure failures and latency without storing visitor content |
| Optional | WorkOS for team access, Hedra for fictional post-run narration | Keep identity and video generation outside the test loop |
| Tests | Vitest for domain and fixture tests, Playwright for browser flows | Catch changes to results independently from animations |

### Proposed repository layout

~~~
src/
  domain/      graph, commands, interpreter, rules, simulator, compare
  fixtures/    linden versions, sources, profiles, recorded sample metadata
  studio/      source editor, run controls, findings, comparison
  scene/       geometry, camera poses, path playback, schematic
  services/    backend adapter, microphone state, sanitized telemetry
convex/        schema, permissions, revisions, runs, transcription, demo
tests/         golden cases, browser tests, privacy and failure fixtures
public/demo/   original audio, captions and small authored assets
~~~

## 2. Critical architecture

1. Author one building definition. Validate it at build time. Compile adjacency indexes, approach-specific sign observations and renderable geometry from the same IDs.
2. Ingest a source revision. Transcribe if requested. Parse clauses into commands with source spans. Let the user resolve uncertainty. Save the confirmed commands with the text.
3. Snapshot the building, profiles, source versions, test matrix and engine version. Execute the shared pure TypeScript engine on the server. The local sample uses the same engine.
4. Persist ordered decisions and findings. Subscribe to the run by ID. Animate locally using a logical clock. Never write per-frame positions to the database.
5. Show the evidence at any event from the saved snapshot. A repair creates another revision and execution. Compare matching case identities. Never edit previous outcomes.

### Data contracts

| Record | Essential fields and invariants |
| --- | --- |
| Workspace | ID, demo/team type, owner reference, expiry. Derive access from the authenticated session. |
| BuildingVersion | Immutable ID, parent, facility, coordinate units, floor elevations, nodes, directed edges, signs, operating states. Pin the base fixture version and immutable overrides. |
| Node / edge | Stable IDs, floor, x/y/z in meters, heading, polyline, traversal type, lift ID, open/closed/unknown, step-free true/false/unknown. Model lift boarding and exits explicitly. |
| Sign | ID, node, approach edge IDs, visible text, color, arrow, target ID, world pose. Hidden signs cannot resolve commands. |
| SourceRevision | Owner, type, parent, text, language, confirmed commands, character spans, optional word times, sample media ID. Keep guest freeform sources transient where possible. |
| Template | ID, origin, starting heading, target, letter and script revision IDs, selected profiles. A change creates a new revision. |
| Run | Workspace, immutable inputs, parent run, engine version, request ID, state, created time. Enforce one execution per workspace/request ID. |
| CaseResult | Run, template ID, origin, destination, profile version, status, ordered events, duration. Unique within the run. |
| Finding | Stable grouping key, rule ID, location, evidence references, encountered/static flag, affected case IDs, severity, suggested edit and review state. |

Index runs by workspace and creation time, cases by run, findings by run and grouping key. Separate public sample IDs from private data. Use short-lived isolated anonymous sessions for guest runs. Enforce expiry on reads and remove expired guest records with a scheduled cleanup, proposed at 24 hours. No public endpoint accepts a client-supplied ownership claim.

### Command and event examples

~~~
Command   FOLLOW_SIGN(label="Oncology", source="script-A", clause=4)
Context   node=J2, approach=east, visible=[S17], knownAliases=[]
Event     case=A-first, sequence=6, elapsedMs=12400, rule=NAME_MISMATCH
Evidence  expected="Oncology", observed="Cancer Centre", sign=S17
Outcome   blocked, lastReachable=J2, target=oncology
~~~

Use half-open character offsets in the exact saved text. Preserve word start/end milliseconds separately from simulated travel time. A replay selection maps an event to a phrase, never directly equates walking time with recording time.

### Execution rules

1. Validate references, bounds, supported verbs, floor continuity and target existence. Reject malformed revisions before saving. Missing environment facts produce review states.
2. Compare source terminology, landmark colors and resource status independently. Preserve conflicting sources. Treat explicit “signed X” as an alias only for that scenario.
3. Start with origin, heading and profile knowledge. Support GO, TURN, TAKE_STAIRS, TAKE_LIFT, CONTINUE_TO and FOLLOW_SIGN. Resolve left/right using incoming heading. Stop at the next decision point unless the command identifies an unambiguous landmark.
4. Enumerate visible or explicitly named candidates without using hidden target knowledge to choose. Resolve ambiguity before moving. Check edge availability and profile eligibility. Reject stairs for step-free cases. Record candidates, transition, evidence and status.
5. Use fixed logical durations and stable ordering. Cap commands and traversals, detect repeated states, and return review on loops. Arrival requires matching the actual target. Exhausted instructions elsewhere are incomplete.
6. Separately search the permitted graph for possible repairs using shortest distance and stable ID tie-breaking. Validate a proposed script with the same engine before labeling it successful. If key facts are unknown, request review.
7. On any building change rerun the entire small matrix, including previously failed cases. Compare each case to its predecessor. Optimize only after profiling. Missing or errored cases are unverified.

## 3. Delivery sequence and exit gates

Dates are Pacific. Each row ends in a demonstrable increment. If a gate slips, apply the scope cuts below before adding another integration.

| Dates | Tasks in order | Exit gate |
| --- | --- | --- |
| Dec 25–26 | Initialize repository and app, pin dependencies and lockfile, add typecheck/test/build checks, establish preview deployment and Convex development environment. Draw Linden's two floors on a grid. Author IDs, headings, signs, transitions, template A and Pharmacy. | Clean checkout builds. Fixture validator rejects dangling edges and invalid signs. Overhead schematic labels all five reachable destinations. |
| Dec 27–29 | Implement domain types, commands, constraint checks, issue grouping, alternative search and case comparison. Encode A–E as data. Render a basic results list with closure toggle. | All golden tests pass from identical snapshots on repeated runs. Pharmacy stays successful. No renderer or provider required. |
| Dec 30–31 | Add Convex storage, anonymous isolation, immutable source and map revisions, idempotent run execution, subscriptions and reset. Implement F1, F2 and F5. | Reload restores a run. Two tabs in one session see the same result. Another guest cannot read or mutate it. |
| Jan 1–3 | Build text editor, clause confirmation, sample audio, consent and recording states. Integrate AssemblyAI and align word timing. Implement F3, F4 and F6. Capture a short working demo. | Spoken sample and typed equivalent yield identical confirmed commands. Unknown phrases require review. Timeout and permission denial recover. |
| Jan 4–6 | Render cutaway geometry, floors, lift motion, profile markers, trails and sign text. Connect timeline to decision events. Implement eye-level camera and accessible evidence list for F7–F8. | S17 is readable from the correct approach. Scrubbing and floor switches do not change simulation results. SVG mode works independently. |
| Jan 7–9 | Implement source diff, rerun, synchronized comparison, grouped findings, closure controls and impact summary for F9–F10. Add public fixture links for F11. | A judge can complete A–D unaided. E requests review. A clean browser opens the correct read-only sample. |
| Jan 10–12 | Run user tests, instrument safe Sentry events, check mobile and keyboard flows, optimize scene, rehearse live and offline paths. Add a Hedra clip only if P0 passes. | Record real results against PRD gates. Fix critical issues. Freeze feature scope. |
| Jan 13–14 | Production smoke test, record 90-second walkthrough, write README, confirm partner usage, inspect repository for private data and submit live URL and public repo. | Verify deployed links in a fresh browser and retain submission confirmation. |
| Jan 15 | Buffer for deployment or submission defects only. Recheck portal before 5 PM PT. | Confirm latest intended submission is visible and accessible. |

## 4. Integration details and recovery

**Speech** — State machine: idle → requesting permission → recording → transcribing → review → confirmed. Stop tracks on cancel, unmount or limit. Validate media type, duration and byte limits server-side. Set per-session quotas, provider budget limits and a bounded timeout. Ignore late responses for superseded drafts. Never expose provider credentials. If retention is unverified, disable public live recording and offer typed input plus an accurately labeled pretranscribed sample.

**Convex** — Authorize every query and mutation. Store the request ID before work begins. Commit results only to the matching run. An older response cannot replace a newer selected run. If disconnected, allow a clearly marked local fixture session. Do not overwrite remote drafts on reconnect.

**Sentry** — Allowlist environment, release, rule ID, fixture version, duration, run size and error category. Disable recording of form contents, request bodies, raw provider responses, session replay and identifying metadata. Inject a controlled failure in staging, then inspect the received event and verify redaction.

**Hedra** — Optional, pre-generate one short fictional visitor explanation tied to S17. Include captions, mute and skip. Show only for its matching fixture and failure. Changed facts fall back to the evidence text. Never fabricate testimony or send user recordings.

**WorkOS** — Optional team pilot. Map organization membership to server-enforced editor, facilities and viewer permissions. Test removal, invitation and cross-organization isolation. Do not place sign-in in the judge path.

## 5. Test inventory

| Suite | Minimum coverage |
| --- | --- |
| Fixture | Unique IDs, legal floor transitions, sign poses and visibility, all five targets reachable from reception with lifts open, no step-free path upstairs when both close |
| Interpreter | Exact names, explicit aliases, unknown term, two candidate lifts, color mismatch, reverse approach, unsupported commands, stale timestamps after edits |
| Simulator | Golden A–E and control, wrong destination, missing access facts, no route, loop bound, identical replay after graph changes, no fallback teleport |
| Findings | Source-only mismatch vs observed stop, grouped closure, different issue at same junction, new/resolved/persistent/untested, profile change excluded from direct comparison |
| Backend | Guest isolation, expiration, duplicate submit, concurrent edits, stale response, unauthorized public link, failed provider call, cleanup |
| UI | Reset, typed and voice paths, camera orientation, pause/seek, keyboard-only run, reduced motion, small screen, no WebGL, sample after refresh, blocked microphone |
| Release | Fresh browser, throttled network, provider unavailable, production credentials separate from development, ten timed runs, telemetry inspection |

### Scope cuts in order

1. Defer team identity, QR reports, video, custom uploads and additional buildings.
2. Ship authored geometry and simple markers. Keep accurate sightlines, signs and camera angles. Avoid custom character animation.
3. Replace freeform extraction with confirmed command chips and a documented supported vocabulary. Keep transcript evidence.
4. Use a synchronized before/after toggle instead of two active 3D canvases. Keep comparison data and first-person inspection.

Do not cut the reproducible A–D loop, inaccessible-route test E, guest isolation, source evidence or clear simulation labeling. If speech is unavailable, disclose the limitation and verify the deployed project still uses Convex plus a working partner integration.

## 6. Submission rehearsal

- **0–12 s** — Introduce the caregiver and show the appointment letter beside reception's directions.
- **12–32 s** — Run A. Follow the first-time visitor to S17. Drop to eye level and play “follow signs for Oncology.”
- **32–50 s** — Inspect the stair failure. Accept the paired edits and replay B. Show three arrivals.
- **50–70 s** — Close East Lift. Show C and the unaffected Pharmacy cases. Open the grouped issue.
- **70–85 s** — Apply West Lift directions and compare C with D.
- **85–90 s** — End on the arrival and invite the judge to try closing both lifts.

README checklist: live URL, guest instructions, recording link, setup and environment variable names without values, partner responsibilities, fixture provenance, known limits, accessibility fallback, test commands and measured results. Verify the final repository and assets can be shared publicly.
