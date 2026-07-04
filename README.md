# Face Recognition Receptionist

A consent-based AI reception kiosk built with Next.js, Gemini Live, MediaPipe, and PostgreSQL.

The current application provides a real-time voice assistant named **Tara**. It listens through the browser microphone, answers questions about Future City Telangana using a local knowledge base, speaks its responses, and animates an audio-reactive ORB.

The next development stage adds camera-based visitor recognition. New visitors will be able to enroll after giving explicit consent, while returning visitors can be recognized from stored face embeddings and greeted by name.

> Face recognition is currently planned but not yet implemented. See [FACE_RECOGNITION_RECEPTIONIST_PLAN.md](./FACE_RECOGNITION_RECEPTIONIST_PLAN.md) for the complete implementation plan.

## Current features

- Real-time, bidirectional voice conversation with Gemini Live
- Browser microphone capture using the Web Audio API
- PCM16 audio streaming at 16 kHz
- Gemini speech playback at 24 kHz
- One-use Gemini authentication tokens generated server-side
- Audio-reactive ORB with idle, listening, thinking, and speaking states
- Local, strictly grounded knowledge base for Future City Telangana
- User interruption and playback cancellation support
- Secure-context and browser capability checks

## Planned receptionist features

- Browser camera access with a clear permission and consent flow
- MediaPipe face detection and face landmarks
- Quality checks, alignment, and basic liveness prompts
- On-device face embedding generation
- PostgreSQL storage with the `pgvector` extension
- Multi-frame cosine-similarity matching
- Returning visitor identification and personalized greeting
- Guided onboarding questions for unknown visitors
- Multiple embeddings per enrolled visitor
- Visit history and consent audit records
- Guest flow for visitors who decline biometric enrollment
- Biometric revocation and deletion workflow

## Important machine-learning distinction

MediaPipe Face Detector and Face Landmarker can locate and align a face, but they do not identify the person.

The planned recognition pipeline therefore uses:

1. MediaPipe Face Detector to locate a face.
2. MediaPipe Face Landmarker to align it and perform quality/liveness checks.
3. A licensed, face-recognition-trained TFLite embedding model loaded through MediaPipe Image Embedder.
4. PostgreSQL and pgvector to compare normalized embeddings using cosine similarity.

A generic image embedding model must not be treated as a reliable face identity model. The selected face model determines the embedding dimension, preprocessing rules, and recognition thresholds.

## Architecture

### Current voice pipeline

```text
Browser microphone
  -> AudioWorklet
  -> PCM16 audio at 16 kHz
  -> Gemini Live WebSocket
  -> PCM16 response audio at 24 kHz
  -> Browser speakers
  -> Volume analyser
  -> ORB animation
```

The browser requests a short-lived authentication token from the Next.js server. The permanent Gemini API key is never exposed to client code.

### Planned recognition pipeline

```text
Browser camera
  -> MediaPipe detection and landmarks
  -> Face quality and basic liveness checks
  -> Aligned in-memory face crop
  -> Face-trained embedding model
  -> Normalized embedding
  -> Next.js recognition API
  -> PostgreSQL + pgvector
       -> recognized: greet returning visitor
       -> unknown: request consent and begin enrollment
```

Camera frames should remain in the browser and must not be persisted by default. Only embeddings, consent records, visitor data, and visit records are sent to the server.

## Technology stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS 4
- Google Gemini Live API
- Zustand
- Web Audio API and AudioWorklet
- MediaPipe Tasks Vision (planned)
- PostgreSQL with pgvector (planned)
- Lucide React

## Current project structure

```text
.
├── app/
│   ├── api/
│   │   └── gemini-token/
│   │       └── route.ts          # Creates a short-lived Gemini token
│   ├── components/
│   │   ├── orb/
│   │   │   ├── orb.tsx           # Animated ORB component
│   │   │   ├── orb.module.css    # ORB gradients and animations
│   │   │   └── useOrbState.ts    # Shared visual state and volume
│   │   └── voice/
│   │       ├── voiceAgent.tsx    # Gemini session and audio lifecycle
│   │       └── audioWorklet.ts   # Microphone PCM conversion
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── lib/
│   ├── gemini.ts                 # Browser Gemini client factory
│   ├── knowledge.ts              # Assistant knowledge source of truth
│   └── systemprompt.ts           # Grounded Gemini system instruction
├── public/
├── types/
│   └── gemini.d.ts
├── FACE_RECOGNITION_RECEPTIONIST_PLAN.md
├── package.json
├── next.config.ts
└── tsconfig.json
```

## Environment variables

Create a `.env.local` file:

```env
GEMINI_API_KEY=your_google_ai_studio_key
NEXT_PUBLIC_GEMINI_LIVE_MODEL=gemini-3.1-flash-live-preview
```

The application currently falls back to `gemini-3.1-flash-live-preview` when `NEXT_PUBLIC_GEMINI_LIVE_MODEL` is not defined.

PostgreSQL development will later add:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/receptionist
```

Never prefix the database URL or permanent Gemini key with `NEXT_PUBLIC_`. Variables using that prefix are exposed to browser code.

## Local development

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Microphone and camera APIs require a secure browser context. `localhost` is permitted for development; deployed environments must use HTTPS.

## Available scripts

```bash
npm run dev      # Start the Next.js development server
npm run build    # Create a production build
npm run start    # Run the production server
npm run lint     # Run ESLint
```

## How the current assistant works

1. The user presses **Connect Assistant**.
2. The browser requests microphone permission.
3. The frontend calls `POST /api/gemini-token`.
4. The server creates a one-use token that expires after approximately one minute.
5. The browser connects directly to Gemini Live.
6. The system prompt is generated from `lib/knowledge.ts`.
7. Tara delivers her opening greeting.
8. Microphone audio is converted to PCM16 and streamed continuously.
9. Gemini audio chunks are queued for gapless playback.
10. Input and output audio volume animate the ORB.

## Planned visitor workflow

### Returning visitor

1. Request camera permission and display the biometric privacy notice.
2. Detect exactly one well-positioned face.
3. Complete basic quality and liveness checks.
4. Generate embeddings from several valid frames.
5. Search PostgreSQL for the nearest embeddings.
6. Require a calibrated similarity threshold, second-candidate margin, and multi-frame agreement.
7. Record the visit and greet the visitor by their preferred name.
8. Start the Gemini receptionist conversation.

### New visitor

1. Confirm that no confident match exists.
2. Request explicit consent to store a face embedding.
3. Ask for the visitor's name and preferred name.
4. Optionally ask for their organization, visit purpose, and person to meet.
5. Show the answers for confirmation and correction.
6. Capture several high-quality embeddings.
7. Save the visitor, embeddings, answers, consent, and first visit transactionally.
8. Continue with the voice assistant.

Visitors who decline enrollment must still be able to continue in guest mode.

## Planned database entities

- `visitors` — visitor identity and display information
- `face_embeddings` — multiple versioned embedding samples per visitor
- `onboarding_answers` — structured questionnaire responses
- `visits` — arrival, recognition, purpose, and departure information
- `consent_events` — versioned biometric and visit-history consent records
- `reception_sessions` — optional temporary workflow state

The pgvector vector dimension will be fixed only after selecting the face embedding model. Embeddings created by different model names or versions must never be compared directly.

## Privacy and security requirements

Face embeddings are sensitive biometric data. The finished application must:

- Obtain informed, explicit consent before enrollment.
- Provide a non-biometric guest path.
- Avoid storing raw face images unless separately justified and consented to.
- Never include frames or embeddings in application logs.
- Keep all database credentials server-side.
- Restrict administrative and biometric deletion endpoints.
- Encrypt backups and apply an explicit retention policy.
- Allow visitors to revoke consent and delete their biometric records.
- Never guess or reveal a visitor's identity after an ambiguous match.
- Use recognition only for greeting and personalization, not high-security authentication.

Blink and head-turn prompts offer only basic liveness checking. Strong protection from deliberate photo/video spoofing requires a dedicated presentation-attack model or suitable depth/IR hardware.

## Development roadmap

1. Clean up the current voice application and establish passing lint, build, and tests.
2. Select and validate a licensed face embedding model.
3. Add PostgreSQL, pgvector, SQL migrations, and repository tests.
4. Implement browser camera and MediaPipe detection/landmark processing.
5. Add embedding extraction and calibrated multi-frame matching.
6. Build consent-driven visitor enrollment and deletion.
7. Integrate deterministic visitor greetings with Gemini Live.
8. Add security, privacy, liveness, accessibility, and kiosk resilience testing.

The detailed phases, proposed API routes, schema, frontend state machine, test plan, and MVP acceptance criteria are available in [FACE_RECOGNITION_RECEPTIONIST_PLAN.md](./FACE_RECOGNITION_RECEPTIONIST_PLAN.md).

## Current project status

- Voice assistant: implemented
- Future City knowledge base: implemented
- Animated ORB: implemented
- Camera integration: not implemented
- MediaPipe integration: not implemented
- Face embeddings: not implemented
- PostgreSQL/pgvector: not implemented
- Visitor onboarding and recognition: not implemented
- Automated tests: not yet added

The repository name describes the intended final product; the current executable application is still the voice-assistant foundation.
