---
name: Express body parser limit for waveform data
description: Waveform sample arrays sent to /api/waveform/analyze exceed Express default 100kb JSON limit, causing 413 errors.
---

**Rule:** Set `express.json({ limit: "10mb" })` in app.ts for this project.

**Why:** A 1-second waveform at 44100 Hz sample rate produces 44100 float samples. As JSON, this is ~350KB — well above Express's default 100KB body limit. The analyze and classify endpoints accept full sample arrays.

**How to apply:** In `artifacts/api-server/src/app.ts`, wherever `express.json()` is called, always pass `{ limit: "10mb" }`.
