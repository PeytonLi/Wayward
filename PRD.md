# Wayward | Product requirements

Draft 1 · December 25, 2026 · [Implementation plan](IMPLEMENTATION.md)

**Find the wrong turns before people take them.** Wayward lets hospital staff test the directions they give visitors against a particular version of the building. Staff can inspect a wrong turn at eye level, change the wording, and replay the journey to see what improved.

## 1. Product decision

Start with the people responsible for outpatient arrival instructions. A receptionist knows that Oncology and Cancer Centre refer to the same destination. Someone holding an appointment letter may have no way to know that. When the east lift closes, even yesterday's perfectly clear instructions can become wrong.

The product succeeds when a staff member can answer four questions in one session.

1. Which instruction fails, for whom, and at which decision point?
2. What could the visitor actually see there?
3. What wording or building change would resolve it?
4. Which previously working journeys broke when something changed?

**Primary user** — A patient experience coordinator preparing appointment templates and reception scripts. They can edit drafts, compare versions, and share evidence with facilities.

**Secondary user** — A facilities coordinator testing an upcoming closure. They can change the simulated building and inspect affected templates. A department reviewer needs read-only evidence.

**Beneficiary** — A first-time visitor or caregiver who needs clear instructions without having to install an app. The hackathon app is for staff and reviewers. It never issues live hospital directions.

### Why this scope

[Healthcare wayfinding guidance](https://assets.publishing.service.gov.uk/media/5a75803740f0b6397f35eeb1/Wayfinding.pdf#page=43) calls for consistent terminology across pre-visit information and signage. [MazeMap](https://www.mazemap.com/industries/healthcare) provides hospital navigation, [Mappedin](https://www.mappedin.com/resources/blog/dynamic-rerouting-enhances-indoor-navigation/) handles route changes, and [SignAgent](https://signagent.com/healthcare/) manages signage. [Research on automated validation](https://josis.net/index.php/josis/article/view/385) establishes prior work on testing route descriptions. Our hypothesis is that staff will value connecting these activities in one evidence trail from a particular phrase through a failure to a verified revision. Validate this with staff before claiming market demand.

## 2. Release boundaries

| Priority | Deliverable |
| --- | --- |
| P0 · submission | Isolated guest demo, one authored two-floor building, five destinations, three constraint profiles, letter and reception script, typed or recorded input, transcript correction, reproducible tests, issue evidence, eye-level inspection, revision comparison, lift closure and retest, shareable sanitized example |
| P1 · after the core passes | WorkOS team review, Hedra fictional visitor clips, QR feedback at authored intersections, batch template import |
| Later | Floor-plan import, on-site surveys, localization, real signage inventory connections, field validation, facility onboarding |

Exclude live patient data, clinical integrations, evacuation advice, indoor positioning, automatic publication of instructions and accessibility certification. A successful run describes the modeled scenario only. Unknown conditions remain unknown.

## 3. The reference experience

Open **Try the hospital demo** without login, audio permissions or external generation. A small cutaway hospital fills the screen. A visitor is trying to meet her husband at an appointment. The user sees a fictional letter, a reception recording and a destination. Press **Test directions**. Paths move until each visitor arrives or encounters a problem. Select a stopped visitor, inspect the junction, and hear the exact phrase again. Edit it and compare the two runs. Close a lift, watch the affected journeys change, then try the alternate route.

### Authoritative fixture — fictional Linden Hospital

Ground floor lobby faces north. At reception, the west corridor leads to Pharmacy and West Lift. The east corridor leads to East Lift and adjacent stairs. Both lifts serve level 2. On level 2, both lift exits connect to a central junction. Its green sign points left toward Cancer Centre and right toward Imaging when approached from the east. Approaching from the west reverses those relative turns. Author separate approach views. Cardiology and Outpatients complete the five destinations. Make the ground-floor lifts identifiable by name. No route depends on color alone.

| Profile | Executable rule |
| --- | --- |
| Returning visitor | Knows the Oncology / Cancer Centre alias. Can use stairs when instructed. |
| First-time visitor | Matches posted names and explicit aliases introduced in the directions. Cannot infer internal department names. |
| Step-free visitor | Same name rules as first-time. Cannot traverse stairs or an unavailable lift. Requires confirmed step-free edges. |

These rules are independent test settings. Do not infer understanding, speed, anxiety or behavior from age or disability. The solver can identify alternatives, but the visitor follows only the supplied instructions.

### Golden journey and acceptance oracle

Letter v1 says “Oncology, level 2.” Script A says “At reception go east. Take the stairs to level 2. Continue to the junction and follow signs for Oncology.” Physical sign S17 says “Cancer Centre” with a green arrow. The target is the same department in every test.

| Run | Change | Expected results |
| --- | --- | --- |
| A | Original inputs | Returning arrives. First-time stops at S17 with an unmatched name. Step-free stops at the stairs. 1/3 arrive. |
| B | Letter v2 says “Oncology (signed Cancer Centre), level 2.” Script B says “At reception go east. Take East Lift to level 2. Continue to the junction and follow the Cancer Centre signs.” | 3/3 arrive. Both original issues resolved. |
| C | Close East Lift while retaining B | 0/3 arrive on the stated route. One grouped closure issue affects three cases. Show West Lift as an available alternative. |
| D | Replace east and East Lift with west and West Lift in B | 3/3 arrive via West Lift. Show the changed route and preserve A–C. |
| E | Close both lifts with D active | No confirmed step-free alternative. Request facilities review. Never suggest stairs for the step-free case. |

For the batch demonstration, include a second template from reception to Pharmacy via the west corridor. All three cases remain successful after the east closure. Report the selected template and batch denominators separately. Offer “follow the blue signs” as a separate negative test for S17, avoiding multiple competing causes in A.

## 4. Functional requirements

| ID | Behavior | Acceptance check |
| --- | --- | --- |
| F1 | Open a private copy of the sample. Reset only that copy. | Two independent guests can close different lifts without interference. Reset restores the original building and directions. |
| F2 | Choose origin, destination and profiles. Show letter and script as separate versioned sources. | User can change one source without silently changing the other. Each run shows exactly what it tested. |
| F3 | Record up to 45 seconds with explicit consent, stop, transcribe and edit. Always allow text and sample audio. | Denied microphone or provider timeout leaves a usable editor. Selecting an unedited phrase seeks the source audio. Edited text loses any invalid timing link. |
| F4 | Show interpreted steps before execution. Flag ambiguous or unsupported clauses for confirmation. | “Take the lift” at a choice of two lifts presents both candidates. Unrecognized text cannot silently pass or trigger an invented path. |
| F5 | Test selected cases from the same snapshot. Show per-case status and reason. | A–E match the oracle. Replaying the same inputs produces identical ordered decisions. |
| F6 | Compare letter, spoken terms, visible signage and access status. Record independent discrepancies even if a visitor stopped earlier. | An inconsistency discovered by source comparison is labeled separately from an encountered obstacle. A shared cause is counted once with affected cases listed. |
| F7 | Inspect a finding from overhead and eye level. Highlight the relevant phrase, physical evidence, approach, profile rule and decision. | At S17, the eye-level view shows the actual sign and its visible text. Keyboard and text-only users can inspect the same evidence. |
| F8 | Pause, scrub, select a visitor, replay and switch floors. | Scrubbing before the failure restores earlier positions. Switching views keeps the selected event and time. |
| F9 | Suggest an evidence-backed edit or flag for human review. Show a diff and require explicit acceptance into a draft. | Old results remain immutable. Comparison identifies resolved, persistent, new and untested cases. A failed rerun never counts as a fix. |
| F10 | Toggle a lift, rerun saved cases and display impact. | C identifies the affected directions. The Pharmacy control remains green. Reopening the lift also retests failed cases. |
| F11 | Provide a read-only link to a public sample result. | Link reconstructs the specified sample version without access to drafts, personal recordings or workspace controls. |

### Decision and reporting rules

- **Arrived** requires reaching the selected destination by legal transitions. **Blocked** requires a known violation or dead end. **Ambiguous** means multiple valid referents. **Needs review** covers missing facts or unsupported input. **Run error** means infrastructure failed.
- Stop at the first unresolved decision. Preserve every candidate and reason. A shortest-path calculation may propose a repair but must never silently rescue the original route.
- Display counts for every status and total selected. Never convert modeled outcomes into probabilities about real visitors. Distinguish “this instruction fails” from “no confirmed accessible route exists.”
- A blocker prevents following the route. A warning identifies inconsistent information without a demonstrated stop. Review flags need human confirmation. Group by facility, rule, location and source concept. Retain individual occurrences.
- Compare cases with matching origin, target and profile. Label changed inputs. When multiple inputs change, show the combined effect without attributing causality to one edit.

## 5. Interaction, quality and trust

**Studio** — One primary action per state. Show sources beside a warm, legible architectural cutaway. Use labeled path patterns, floor chips and a timeline. Keep the destination and current source versions visible. On phones stack the scene above the evidence drawer.

**Issue detail** — Lead with a plain-language explanation such as “The letter says Oncology. The only visible sign for that department says Cancer Centre.” Offer Inspect, Edit draft and Retest. Show raw evidence before any generated commentary.

**Comparison** — Lock cameras to the same physical location with a shared time cursor. On smaller devices toggle before/after. Always include a text table. Highlight changed outcomes even when the route length differs.

**Accessibility** — Entire core flow operable by keyboard, visible focus, reduced motion, captions, text alternatives to all 3D decisions, no color-only state. No WebGL must still permit editing, testing and inspecting results through a schematic and event list.

**Privacy** — Use fictional examples only. Tell users before recording that transcription sends audio to a provider. Keep audio transient, discard local buffers on reset or exit and avoid backups of raw audio. Verify provider retention before enabling public microphone capture. Keep raw speech, documents, identifiers and recordings out of telemetry. Generated personas are explicitly fictional.

## 6. Release measures and validation

Targets below are proposed gates, not measured results.

| Gate | Measurement |
| --- | --- |
| Correctness | All golden cases, negative tests and unaffected control pass on a clean deployment. No illegal traversal. |
| Comprehension | At least 4 of 5 first-time testers independently identify the sign conflict and verify a repair in under three minutes. |
| Speed | On a named reference laptop, warm demo results within two seconds for six cases, excluding external transcription. Record median and worst of ten runs. |
| Resilience | Sample completes without any AI provider, login or microphone. Simulated network failure produces retry or a clearly labeled local sample. |
| Trust | Every reported failure links to a source or physical fact. No cross-guest reads or writes. No sensitive telemetry in the test capture. |

Recruit five unfamiliar testers. Ask “Can all three visitors get there? Show me why, fix it, and check what happens if East Lift closes.” Observe without hints. Record time, wrong turns in the interface, and whether they mistake simulation for a guarantee. If recruitment falls short, report the actual sample size.

After the event, ask a facilities lead for anonymized templates and a supervised walkthrough. Compare predicted failure locations with voluntary observations by diverse users, including disabled visitors. Track missed barriers and false alarms. Require local review before considering live use.
