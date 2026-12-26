# Wayward

[Open the live studio](https://exciting-oriole-49.convex.site/) · [Original scenario](https://exciting-oriole-49.convex.site/?sample=A) · [East lift closure](https://exciting-oriole-49.convex.site/?sample=C)

Test spoken and written directions against a fictional two-floor hospital with five destinations. The studio shows where a route fails, lets reviewers inspect the junction at eye level, fixes the wording, and rechecks every department when a lift closes.

## Run locally

Use Node 24 and npm. Install with `npm ci`. For the browser-only version run `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` without a VITE_CONVEX_URL. Open http://127.0.0.1:5173/.

For local reactive storage, start `npx convex dev` first in a separate terminal with CONVEX_AGENT_MODE set to anonymous. Keep it running. It provisions the local backend and writes VITE_CONVEX_URL into the ignored .env.local file. Restart Vite after changing the environment. Use the same hostname across tabs.

## Try the demo

1. The page opens on Original directions and Margaret, a first-time visitor, walks the route. She stops at the junction because the letter says Oncology and the sign says Cancer Centre. Choose Eye level to see what she sees, and Hear Margaret to listen.
2. Select Apply fix and retest. All three visitors arrive. Show before replays the earlier directions, and What changed compares the two tests.
3. Choose East Lift breaks. The same directions now fail for everyone, while Every destination shows which other departments it affects.
4. Edit any line under Reception says, the letter, or the lift switches, then select Test directions. Choose Both lifts break to see a case that better wording cannot fix.
5. Pick another destination in the headline. Radiology is signed Imaging, Cardiology and Outpatients are signed beside a lift, and Pharmacy is on level 1.
6. Every destination checks each department's latest directions against today's lifts. Fix all repairs every one that a step-free route can still serve.
7. Copy link shares the test on screen, read-only. The settings, including any custom sign name, travel in the link's fragment, so they never reach a server. Links such as /?sample=C open a built-in Oncology example.
8. Once all three arrive, Print for patients produces a large-type handout with a route map.

## Inputs and data

The editor reads directions clause by clause under Type or use a recording. It names any clause it cannot test instead of skipping it. Use the sample recording or type text with no provider. For optional local microphone transcription set ASSEMBLYAI_API_KEY in .env.local and restart Vite. Never prefix this secret with VITE_. Consent sends audio through the local development middleware to AssemblyAI. Transcript deletion is best effort. Confirm provider retention and costs before use. Browser recording stops after 45 seconds. Editing removes word timing links. Only confirmed structured fields are used for simulation.

The local Vite development and preview servers provide the recording endpoint on loopback only. A static host alone cannot transcribe. Keep the server private. The browser holds a random guest capability and caches the last 40 runs. Convex schedules guest removal after 24 hours. Reset rotates the local capability, leaving prior server rows to expire. Use fictional inputs only.

## Partner configuration

- **Convex** runs locally on port 3210. Keep guest runs and organization decisions separate. Review decisions persist until removed by a database administrator.
- **WorkOS** uses the public AuthKit client ID in [provider.ts](src/provider.ts) in both React and the Convex token validator. Use the exact origin http://127.0.0.1:5173 with callback /callback and logout /. The staging organization is Wayward · Linden Hospital. Members can read decisions. The admin and reviewer roles can approve or flag a tested revision. Sign-in alone grants no membership. Manage memberships in WorkOS. Guest results are never automatically posted to the review list.
- **Sentry** activates with VITE_SENTRY_DSN in .env.local at startup or build time. The SDK discards request content, custom messages, stacks, breadcrumbs and identities. Run node scripts/telemetry.mjs to inspect an intercepted synthetic event without sending it to Sentry.
- **Hedra** is optional. The first-time visitor in Original has a local illustration, caption and recorded voice. A matching approved Hedra clip at media/s17.mp4 replaces the illustration's audio player on rebuild. Use the exact words and duration of public/voice/margaret-oncology.mp3 and update public/s17.vtt if timing changes. No video jobs run during a simulation.

## Production

Convex hosts everything on the production deployment exciting-oriole-49: the backend at convex.cloud and the built studio at convex.site through @convex-dev/static-hosting. Public guests can load the AssemblyAI sample, play individual words, and edit the transcript. Authorized WorkOS reviewers can transcribe fictional recordings in the organization panel. Convex enforces one request per minute and 20 per UTC day per organization, with an 800 KB limit. Keep ASSEMBLYAI_API_KEY in Convex environment variables. WorkOS is still a staging tenant.

For a release, run `npm run deploy` while logged in to Convex, or with CONVEX_DEPLOY_KEY set to a production key that can deploy, view environment variables and run internal functions. It builds with the production URL, pushes the backend and publishes dist atomically. Unknown extensionless paths serve index.html, which covers the AuthKit /callback. The host ignores Range requests, so load any seekable audio through src/audio.ts. Verify with WAYWARD_URL set to https://exciting-oriole-49.convex.site/ and WAYWARD_BACKEND set to https://exciting-oriole-49.convex.cloud before running npm run smoke. No patient information should be entered.

The 3D scene shows one floor per step. Drag to rotate. Eye level uses authored views. Map mode shows both floors without WebGL. The step timeline is illustrative. These simulated outcomes cannot certify accessibility or predict individual behavior.

## Checks

- `npm test` runs the graph, parser, link and privacy tests, including every combination of destination, corridor, lift state and sign.
- `npm run build` type-checks the client and builds static assets.
- `npx tsc -p convex --noEmit` checks the backend.
- `node scripts/backend.mjs` checks a running local Convex backend on port 3210.
- `node scripts/smoke.mjs` runs headless Chrome against port 5173. Requires Chrome installed and both local services running.

The hospital geometry is authored in this repository. All voices in public/voice were generated with ElevenLabs. A direction with custom wording has no recording and stays text only. The words in public/reception.wav were timed with AssemblyAI. The demo video source is in video/. See [requirements](PRD.md) and [delivery plan](IMPLEMENTATION.md).
