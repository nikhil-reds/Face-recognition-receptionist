# Face Recognition Receptionist — Implementation Plan

## Current implementation status

Updated July 4, 2026:

- [x] Existing Gemini Live voice assistant reviewed and documented.
- [x] Receptionist architecture and privacy requirements defined.
- [x] Prisma 7 schema created for visitors, embeddings, answers, visits, consent, and sessions.
- [x] PostgreSQL pgvector extension added to the first migration.
- [x] Migration `20260704105904_first_migration` applied successfully.
- [x] `npx prisma migrate status` reports that the database schema is up to date.
- [x] UI-first implementation plan created with mocked receptionist scenarios.
- [ ] Implement and approve the complete mocked receptionist UI.
- [ ] Prisma client initialization and server-side repositories.
- [ ] Face embedding model selection and validation.
- [ ] Camera and MediaPipe integration.
- [ ] Recognition and enrollment APIs.
- [ ] Visitor onboarding and returning-visitor greeting flows.
- [ ] Automated tests, privacy controls, and production hardening.

The database foundation is ready. The agreed next milestone is the mocked UI described in `UI_IMPLEMENTATION_PLAN.md`. MediaPipe, face matching, APIs, and database repositories will be connected only after the UI flow is approved. The eventual face embedding model must remain compatible with the current 512-dimensional vector column or be accompanied by a reviewed migration.

## 1. Goal

Convert the current Gemini Live voice ORB into a consent-based reception kiosk that:

1. Requests camera and microphone permission.
2. Detects a single visitor and checks face quality/liveness.
3. Generates a face embedding locally in the browser.
4. Searches PostgreSQL for a sufficiently similar enrolled embedding.
5. Greets a recognized visitor by name and starts the voice assistant.
6. Asks an unknown visitor a short onboarding questionnaire.
7. Saves the visitor profile, answers, consent record, and several face embeddings.
8. Records each visit without storing raw camera frames by default.

This is biometric identification, not authentication. A recognition match should personalize a greeting; it should not unlock doors, authorize payments, or grant privileged access.

## 2. Important MediaPipe boundary

Use `@mediapipe/tasks-vision` in the browser for:

- `FaceDetector`: find a face and its bounding box.
- `FaceLandmarker`: align the face, reject poor poses, and support a basic blink/head-turn liveness prompt.
- `ImageEmbedder`: run a **face-recognition-trained, MediaPipe-compatible TFLite model** on the aligned face crop.

Face detection and landmarks do not identify a person. A generic image embedding model is also not a reliable face identity model. Before implementation, select and license a face-trained embedding model (for example, a MobileFaceNet/FaceNet/ArcFace-family TFLite model), confirm its required normalization and output dimension, and validate that MediaPipe Image Embedder can load its metadata. The applied database schema currently requires a 512-dimensional embedding. If the selected model produces another dimension, add and review a new migration before storing any face data.

## 3. Recommended architecture

```text
Camera
  -> MediaPipe face detection and landmarks (browser)
  -> quality + basic liveness checks (browser)
  -> aligned face crop (memory only)
  -> face embedding model (browser)
  -> normalized embedding
  -> POST /api/recognition/match
  -> PostgreSQL + pgvector cosine search
       -> match: return visitor ID + greeting-safe profile
       -> no match: begin consent and enrollment questions

Microphone
  -> existing Gemini Live audio flow
  -> receptionist conversation state
  -> validated structured answers
  -> server APIs
  -> PostgreSQL
```

The browser handles frames and ML inference. The server receives embeddings and structured form data, never the live video stream. Database credentials and the Gemini API key remain server-only.

## 4. Core user journeys

### Returning visitor

1. Show privacy notice and request camera access.
2. Wait until exactly one face is centered and sufficiently large and sharp.
3. Ask for a small liveness action, such as blink and turn slightly left/right.
4. Collect embeddings from multiple good frames; aggregate or vote across them.
5. Query the nearest stored embeddings.
6. Accept only when similarity, margin from the second candidate, and multi-frame agreement all pass calibrated thresholds.
7. Create a visit record and greet: “Welcome back, {preferred name}.”
8. Start the existing Gemini Live receptionist conversation.

### New visitor

1. Complete the same capture and liveness checks.
2. If no confident match exists, say that the visitor is not recognized.
3. Ask for explicit consent before biometric enrollment.
4. Ask a configurable set of questions, one at a time.
5. Show a confirmation summary; allow corrections.
6. Capture 3–5 diverse, high-quality embeddings.
7. In one transaction, save the visitor, answers, consent, embeddings, and first visit.
8. Greet the newly enrolled visitor and continue with the assistant.

### Ambiguous or failed match

- Never guess a name.
- Ask the visitor to reposition and retry a limited number of times.
- If similarity remains ambiguous, continue as an unknown/guest or offer manual lookup.
- Do not automatically create duplicate profiles until the enrollment API repeats a final duplicate check.

## 5. Initial onboarding questions

Keep the first version short and deterministic:

1. “May I store a mathematical face embedding to recognize you on future visits?” (required explicit yes/no)
2. “What is your name?”
3. “What would you like me to call you?”
4. “What organization are you visiting from?” (optional)
5. “Who are you here to meet?” or “What is the purpose of your visit?”
6. “May we retain your visit history?” (separate optional consent)
7. Confirm the collected information before saving.

Do not let Gemini directly write arbitrary conversational text to the database. The UI/conversation controller should collect fields against a schema, validate them server-side, and then call an enrollment endpoint.

## 6. PostgreSQL design

Enable the `vector` extension supplied by pgvector. The placeholder `VECTOR_DIMENSION` below is fixed only after choosing the face model.

### `visitors`

- `id UUID PRIMARY KEY`
- `full_name TEXT NOT NULL`
- `preferred_name TEXT NOT NULL`
- `organization TEXT NULL`
- `active BOOLEAN NOT NULL DEFAULT true`
- `created_at TIMESTAMPTZ NOT NULL`
- `updated_at TIMESTAMPTZ NOT NULL`
- `deleted_at TIMESTAMPTZ NULL`

### `face_embeddings`

- `id UUID PRIMARY KEY`
- `visitor_id UUID NOT NULL REFERENCES visitors(id)`
- `embedding VECTOR(VECTOR_DIMENSION) NOT NULL`
- `model_name TEXT NOT NULL`
- `model_version TEXT NOT NULL`
- `quality_score REAL NOT NULL`
- `created_at TIMESTAMPTZ NOT NULL`
- HNSW index using `vector_cosine_ops` once data volume justifies approximate search

Store several samples per visitor instead of only one. Every comparison must filter on the same `model_name` and `model_version`; embeddings produced by different models must not be mixed.

### `onboarding_answers`

- `id UUID PRIMARY KEY`
- `visitor_id UUID NOT NULL REFERENCES visitors(id)`
- `question_key TEXT NOT NULL`
- `answer JSONB NOT NULL`
- `created_at TIMESTAMPTZ NOT NULL`

### `visits`

- `id UUID PRIMARY KEY`
- `visitor_id UUID NULL REFERENCES visitors(id)`
- `recognized BOOLEAN NOT NULL`
- `similarity REAL NULL`
- `purpose TEXT NULL`
- `person_to_meet TEXT NULL`
- `arrived_at TIMESTAMPTZ NOT NULL`
- `departed_at TIMESTAMPTZ NULL`

### `consent_events`

- `id UUID PRIMARY KEY`
- `visitor_id UUID NULL REFERENCES visitors(id)`
- `session_id UUID NOT NULL`
- `consent_type TEXT NOT NULL`
- `granted BOOLEAN NOT NULL`
- `notice_version TEXT NOT NULL`
- `created_at TIMESTAMPTZ NOT NULL`

### Optional `reception_sessions`

Track anonymous session state, errors, and enrollment progress without putting incomplete visitor records in `visitors`.

## 7. API surface

All endpoints need runtime validation, request-size limits, rate limiting, and generic error responses.

- `POST /api/reception/session` — create a short-lived kiosk session.
- `POST /api/recognition/match` — accept model metadata plus one or more normalized embeddings; return `recognized`, safe visitor details, similarity, and a visit/session token.
- `POST /api/visitors/enroll` — consent, validated answers, and multiple embeddings; perform a duplicate check and save everything transactionally.
- `POST /api/visits` — create/update visit information.
- `POST /api/visitors/:id/embeddings` — add a refreshed embedding only after a confident match and consent.
- `DELETE /api/visitors/:id/biometrics` — revoke consent and delete embeddings.
- Existing `POST /api/gemini-token` — retain, but issue it only after the receptionist session is ready.

Use parameterized SQL with a small server-only data layer. For this compact project, `pg` plus explicit SQL migrations is simpler and more transparent than hiding pgvector operations behind an ORM.

## 8. Recognition rules

1. Require exactly one face during enrollment.
2. Reject small, blurred, dark, occluded, or strongly angled faces.
3. Align/crop consistently using landmarks before embedding.
4. L2-normalize embeddings if required by the selected model.
5. Compare with pgvector cosine distance (`<=>`).
6. Require agreement across several frames, not one frame.
7. Require a useful margin between the best and second-best visitor.
8. Determine thresholds using a validation set captured on the actual kiosk camera; do not copy a threshold from another model or demo.
9. Log similarity and outcomes without logging embeddings or images.
10. Provide a manual fallback and an easy “That isn’t me” correction.

Basic blink/head-turn challenges reduce accidental photo matches but are not strong anti-spoofing. Production use against deliberate spoofing needs a dedicated presentation-attack/liveness model or suitable depth/IR hardware.

## 9. Frontend state machine

Replace the current loose ORB states with a receptionist workflow:

```text
idle
 -> requesting_permissions
 -> loading_models
 -> detecting_face
 -> checking_liveness
 -> matching
 -> recognized -> greeting -> assisting
 -> unknown -> requesting_consent -> interviewing -> confirming -> enrolling -> greeting -> assisting
 -> retry | guest_mode | error
```

Keep visual/audio state separate from workflow state. The ORB can still show `idle`, `listening`, `thinking`, and `speaking`, while a new receptionist store owns camera, recognition, consent, and enrollment progress.

## 10. Proposed project structure

```text
app/
├── api/
│   ├── gemini-token/route.ts
│   ├── reception/session/route.ts
│   ├── recognition/match/route.ts
│   ├── visitors/enroll/route.ts
│   ├── visitors/[id]/biometrics/route.ts
│   └── visits/route.ts
├── components/
│   ├── camera/
│   │   ├── CameraPanel.tsx
│   │   ├── FaceGuide.tsx
│   │   └── ConsentNotice.tsx
│   ├── onboarding/
│   │   ├── OnboardingFlow.tsx
│   │   └── Confirmation.tsx
│   ├── orb/...
│   └── voice/...
├── hooks/
│   ├── useCamera.ts
│   └── useFaceRecognition.ts
└── page.tsx
lib/
├── db/
│   ├── index.ts
│   ├── visitors.ts
│   └── visits.ts
├── face/
│   ├── models.ts
│   ├── quality.ts
│   ├── liveness.ts
│   └── embedding.ts
├── validation/
│   ├── enrollment.ts
│   └── recognition.ts
├── gemini.ts
├── knowledge.ts
└── systemprompt.ts
models/
├── face_detector.task
├── face_landmarker.task
└── face_embedder.tflite
prisma/
├── schema.prisma
└── migrations/
    └── 20260704105904_first_migration/
        └── migration.sql
```

Model files can instead live under `public/models` if loaded directly by the browser. Pin them locally with checksums rather than depending on a third-party CDN at runtime.

## 11. Implementation phases

### Phase 0 — decisions and baseline cleanup

- Decide kiosk hardware/browser and hosting environment.
- Select and license the face embedding model; record input size, normalization, dimension, and version.
- Define retention/deletion policy and consent wording with the deployer.
- Fix existing lint errors, stale Rubenius metadata/docs, misleading “Tap the ORB” text, and Google-font build dependency.
- Add unit/integration/E2E test foundations.

**Exit:** current voice application builds cleanly and the biometric/model decisions are written down.

### Phase 1 — PostgreSQL foundation

- [x] Provision PostgreSQL on Neon.
- [x] Enable pgvector through the first migration.
- [x] Add and apply the Prisma schema and initial migration.
- [x] Verify that Prisma reports the database schema as up to date.
- [ ] Add the Prisma 7 database adapter and server-only client initialization.
- [ ] Implement typed visitor, embedding, consent, session, and visit repositories.
- [ ] Implement parameterized pgvector cosine-similarity queries.
- [ ] Add transactions and runtime input validation.
- [ ] Add delete/revoke operations before enrolling real people.

**Current state:** schema and migration are complete; the application data-access layer is not implemented yet.

**Exit:** database integration tests cover enrollment, duplicate prevention, vector matching, consent recording, and deletion.

### Phase 2 — camera and MediaPipe pipeline

- Add secure-context camera permission flow and visible camera indicator.
- Load pinned MediaPipe WASM/tasks and models client-side.
- Implement single-face detection, landmarks, alignment, quality checks, and throttled frame processing in a worker where practical.
- Ensure camera tracks and ML resources close on unmount/error.

**Exit:** the UI consistently produces quality-approved aligned crops without uploading frames.

### Phase 3 — embeddings and matching

- Integrate the selected face embedding model.
- Generate and normalize embeddings from several frames.
- Add nearest-neighbor API and exact cosine search first.
- Build a local validation dataset with consent; tune thresholds, second-match margin, and retry rules.
- Add HNSW only when exact search latency becomes unacceptable.

**Exit:** measured false-accept and false-reject behavior meets an agreed target on kiosk hardware.

### Phase 4 — enrollment interview

- Implement explicit consent and configurable question schema.
- Add typed voice/form answer collection and confirmation UI.
- Save 3–5 embeddings and profile data transactionally.
- Repeat matching inside the enrollment transaction to reduce duplicate records.

**Exit:** a new visitor can enroll, correct answers, be deleted, and be recognized on the next visit.

### Phase 5 — Gemini receptionist integration

- Feed only the recognized visitor’s safe display context into the session prompt.
- Separate public site knowledge from per-session visitor context.
- Trigger deterministic greetings in application code; do not rely solely on the LLM to choose identity.
- Make voice interruptions, camera state, and cleanup work together.

**Exit:** returning and unknown visitor journeys work end to end without identity leakage.

### Phase 6 — security and production hardening

- Require HTTPS, authentication for administrative/deletion APIs, CSRF/origin protections, rate limits, and security headers.
- Encrypt backups and, where required, embeddings at rest; strictly limit database roles.
- Add retention jobs, consent audit trail, privacy notice versioning, and operational metrics that exclude biometric data.
- Add kiosk recovery, offline/error states, health checks, accessibility, and browser/device soak tests.
- Perform spoofing, duplicate identity, multi-person, lighting, mask/glasses, and race/age/gender performance evaluation with consented data.

**Exit:** deployment checklist, incident process, deletion workflow, and acceptance report are approved.

## 12. Test plan

- Unit: face quality calculations, vector normalization, validation schemas, state transitions.
- Database: migrations, cosine ordering, model-version filtering, transactions, cascaded biometric deletion.
- API: malformed vectors, wrong dimensions, NaN/Infinity, oversized requests, unauthorized deletion, rate limits.
- Browser: permission denied, device missing, tab backgrounded, model load failure, camera disconnect.
- Recognition: same person across sessions, similar-looking people, multiple faces, poor lighting, glasses/masks, photos/screens.
- Voice: new visitor interview, corrections, cancellation, disconnect during enrollment, returning greeting.
- Privacy: no frames in requests/logs, no embedding in logs, consent refusal creates no biometric record, deletion is complete.

## 13. Definition of done for the MVP

- New visitors can refuse enrollment and still use a guest flow.
- Consenting visitors can enroll with multiple embeddings and validated answers.
- Returning visitors are greeted only after a calibrated multi-frame match.
- Ambiguous matches never expose another visitor’s identity.
- Raw images are not persisted by default.
- Biometric records can be found, revoked, and deleted.
- PostgreSQL migrations and automated tests run reliably.
- Lint, type checking, production build, and primary kiosk browser E2E tests pass.
- The application clearly states that camera-based recognition may be wrong and provides a manual fallback.

## 14. Suggested delivery order

Build a vertical slice before polishing the complete UI:

1. One camera frame -> MediaPipe detection -> face-trained embedding.
2. Embedding -> PostgreSQL exact cosine query.
3. CLI/test fixture enrollment -> browser recognition.
4. Consent-driven browser enrollment.
5. Returning visitor greeting.
6. Full Gemini voice questionnaire and visual refinement.

This order tests the riskiest assumption—the embedding model and real-world recognition quality—before investing heavily in conversation and UI work.
