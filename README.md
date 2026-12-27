# Wayward

Wayward tests hospital directions on three simulated visitors before a real patient has to follow them.

**[Open the app](https://exciting-oriole-49.convex.site/)** · [Why it matters](https://exciting-oriole-49.convex.site/why) · [Build log](hackathon.md)

![Three visitors follow directions to Oncology. One arrives, one is lost and one is stopped by stairs.](public/og.png)

## The problem

A letter says “Oncology”. The sign says “Cancer Centre”. The route uses stairs, and the patient uses a wheelchair. Staff rarely notice, because everyone who checks the directions already knows the way.

Patients arrive late and staff stop work to help them. [NHS guidance](https://assets.publishing.service.gov.uk/media/5a75803740f0b6397f35eeb1/Wayfinding.pdf) describes the same problem, and one often-cited 1990 estimate put the cost at a single US hospital at [$220,000 a year](https://pmc.ncbi.nlm.nih.gov/articles/PMC4287692/).

## What it does

- **Tests the words.** Sofia has been before, Margaret is on her first visit and Daniel uses a wheelchair. You see where each one gets stuck, and why.
- **Fixes them.** One click rewrites the directions. Switch off a lift and it finds another way, if there is one.
- **Works in bulk.** Test a whole list of letters, then print handouts in four languages.
- **Listens to real visitors.** Someone who is lost scans a QR code, and a pin appears on the model live.
- **Fits other buildings.** Draw routes over your own floor plan.

## How I built it

The hospital is a graph of rooms, corridors, lifts and stairs. A parser turns each sentence into a step, and a rule-based simulator walks each visitor through it. There is no AI guessing in the result, so the same directions always get the same answer.

The front end is React, TypeScript and Vite, with Three.js for the 3D model. ElevenLabs made the voices, and HyperFrames built the demo video.

### Build Break partners

| Partner        | What it does here                                                                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Convex**     | Runs the tests, stores and syncs them live, and hosts the site                                                                                             |
| **WorkOS**     | Signs in teams and controls who can approve directions                                                                                                     |
| **AssemblyAI** | Turns spoken directions into text, with a time for every word                                                                                              |
| **Sentry**     | Reports errors with all user content removed                                                                                                               |
| **Hedra**      | Talking video of Margaret, through its [avatar API](video/hedra.mjs). The first render is waiting on API credit, so the app shows a local stand-in for now |

## Run it

You need Node 24.

```sh
npm ci
npm run dev   # browser-only, no accounts needed
npm test
```

[DEVELOPMENT.md](DEVELOPMENT.md) covers the Convex backend, keys, privacy, checks and releases.

## Good to know

- The hospital and visitors are fictional. Please don’t enter patient information.
- Results are simulated. They don’t certify accessibility or replace testing with real people.
- No translator has checked the Spanish, French and Chinese handouts yet.
