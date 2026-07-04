# Face Recognition Receptionist — UI-First Implementation Plan

## Implementation status

UI implementation completed July 4, 2026 and awaiting visual approval:

- [x] Responsive receptionist shell and design system.
- [x] Welcome, privacy, permissions, and guest entry screens.
- [x] Mock camera positioning, liveness, and matching screens.
- [x] Returning, unknown, ambiguous, permission-denied, and camera-error states.
- [x] Explicit biometric-consent presentation.
- [x] Question-by-question onboarding, validation, review, and editing.
- [x] Mock enrollment, success, assistant, and session-complete screens.
- [x] Developer scenario controls for previewing alternate outcomes.
- [x] Desktop and mobile browser verification.
- [x] Focus styling, reduced-motion handling, and live status region.
- [x] TypeScript, UI-scoped ESLint, and production build checks.
- [ ] User visual approval.
- [ ] Real camera, MediaPipe, recognition, and persistence logic.

The UI currently uses deterministic mock transitions. It does not request camera permission, calculate embeddings, identify visitors, or write data to PostgreSQL.

## Purpose

Build and approve the complete receptionist interface before implementing camera processing, face embeddings, matching, PostgreSQL writes, or Gemini-driven onboarding logic.

The UI phase will use mocked data and deterministic controls to demonstrate every user journey. No biometric information will be captured or stored during this phase.

## UI goals

- Make the kiosk understandable without staff assistance.
- Keep Tara and the animated ORB as the visual identity of the receptionist.
- Clearly explain when the camera or microphone is active.
- Never make recognition appear more certain than it is.
- Provide an obvious guest path for visitors who decline face enrollment.
- Keep onboarding short, calm, and accessible.
- Work well on a reception tablet, laptop, and desktop kiosk.
- Make all loading, permission, empty, retry, ambiguous, and error states visible.

## Proposed visual direction

Use a dark, premium kiosk interface that evolves the current black ORB screen rather than replacing it completely.

- Background: deep navy/black with a subtle radial gradient.
- Primary accent: indigo for neutral actions.
- Listening: teal.
- Processing: amber.
- Speaking or successful recognition: pink/purple.
- Success: emerald.
- Warning: amber.
- Error or disconnect: red.
- Cards: translucent dark surfaces with restrained borders and blur.
- Typography: locally hosted or system fonts so production builds do not depend on Google Fonts.
- Motion: soft transitions that respect `prefers-reduced-motion`.

The ORB remains prominent, but it should no longer be the only visual element. Camera guidance, consent, questions, and confirmation appear in a structured panel beside or below it.

## Responsive layout

### Desktop and landscape kiosk

```text
┌──────────────────────────────────────────────────────────────┐
│ Brand / Tara                         Camera • Mic indicators │
├────────────────────────────┬─────────────────────────────────┤
│                            │                                 │
│ Camera or contextual       │ Animated ORB                   │
│ illustration               │                                 │
│                            │ Tara message                    │
│ Face positioning guide     │ Primary action                  │
│                            │ Secondary / guest action        │
│                            │                                 │
├────────────────────────────┴─────────────────────────────────┤
│ Privacy shortcut • Accessibility • Help                     │
└──────────────────────────────────────────────────────────────┘
```

### Mobile and portrait tablet

```text
Header
Camera / contextual panel
ORB
Message
Form or actions
Privacy and help
```

The primary action must remain visible without requiring precise pointer movement.

## UI workflow

```text
Welcome
  -> Privacy and permissions
  -> Camera preparation
  -> Face positioning
  -> Liveness prompt
  -> Matching
       -> Returning visitor greeting
       -> Unknown visitor explanation
            -> Biometric consent
                 -> Enroll
                 -> Guest mode
  -> Onboarding questions
  -> Review and confirmation
  -> Enrollment success
  -> Voice assistant
```

During the UI-only phase, a developer control panel will allow switching between recognized, unknown, ambiguous, permission-denied, and error scenarios.

## Screens and states

### 1. Welcome

Content:

- Tara ORB in idle state.
- “Welcome to Future City Telangana.”
- Short explanation: “I can check you in and answer questions.”
- Primary button: **Start check-in**.
- Secondary button: **Continue without face recognition**.
- Small privacy link.

Acceptance:

- Purpose is understandable within a few seconds.
- Guest mode is visible and not hidden inside settings.

### 2. Privacy and permissions

Use two clear permission cards:

- Camera: used locally to recognize returning visitors.
- Microphone: used to speak with Tara.

Actions:

- **Allow camera and microphone**.
- **Use guest mode**.
- **Read privacy details**.

Clearly state that raw camera frames are not stored by default. Do not claim recognition has started before browser permission is granted.

### 3. Camera preparation

Content:

- Camera preview placeholder during the UI phase.
- Skeleton/loading state for model initialization.
- “Preparing secure face check…”
- Camera-active indicator.
- Cancel action.

Required alternatives:

- Camera unavailable.
- Permission denied.
- Model loading failed.
- Insecure browser context.

### 4. Face positioning

Content:

- Rounded camera frame.
- Face oval guide.
- Dynamic instruction area.
- Progress ring showing stable capture progress.

Mock guidance messages:

- “Move a little closer.”
- “Center your face.”
- “Only one person at a time, please.”
- “The lighting is too low.”
- “Hold still for a moment.”

Do not display technical scores to visitors.

### 5. Liveness prompt

Content:

- One instruction at a time.
- Simple animation illustrating the requested action.
- Progress steps such as `1 of 2`.

Example prompts:

- “Please blink naturally.”
- “Turn your head slightly to the left.”

Include retry and accessibility alternatives. Avoid language implying this basic check is fully spoof-proof.

### 6. Matching

Content:

- ORB thinking state.
- Camera preview dims or freezes visually.
- “Checking whether we’ve met before…”
- Cancel action after a reasonable delay.

Do not show candidate names or similarity scores.

### 7. Returning visitor

Content:

- Success animation.
- “Welcome back, {preferredName}.”
- “Is this you?” confirmation.
- **Yes, continue**.
- **That isn’t me**.

The visitor must be able to reject an incorrect match before personal information is displayed or used further.

### 8. Unknown or ambiguous visitor

Unknown state:

- “I don’t recognize you yet.”
- Explain that enrollment is optional.
- **Set up recognition**.
- **Continue as guest**.

Ambiguous state:

- Never guess a name.
- “I couldn’t confidently identify you.”
- **Try again**.
- **Continue as guest**.

### 9. Biometric consent

Use a dedicated full card or dialog, not a pre-checked checkbox.

Explain:

- A mathematical face embedding will be stored.
- Raw images are not stored by default.
- The embedding is used to recognize future visits.
- Recognition can be wrong.
- Consent can be withdrawn and biometric data deleted.

Actions:

- **I agree and want to enroll**.
- **No thanks, continue as guest**.

Store no enrollment state in the UI mock when consent is declined.

### 10. Onboarding questions

Show one question at a time with a clear progress indicator.

Questions:

1. Full name.
2. Preferred name.
3. Organization, optional.
4. Person to meet, optional.
5. Purpose of visit.
6. Visit-history consent.

Each screen supports:

- Keyboard entry.
- A visible microphone button for the future voice-input integration.
- Skip for optional questions.
- Back and continue.
- Validation messages near the field.

The UI phase will use typed input; microphone buttons remain visual mock controls.

### 11. Review and confirmation

Display:

- Entered visitor details.
- Consent summary.
- Edit action for every field.
- Clear final action: **Confirm and enroll**.
- Cancel and guest-mode option.

Do not show or render the face embedding.

### 12. Enrollment capture

Content:

- Three to five visual capture markers.
- Face guide.
- Instructions for slightly different head angles.
- Clear progress and retry behavior.

During the UI phase this is an animated mock; no camera frames or embeddings are saved.

### 13. Enrollment success

Content:

- “You’re all set, {preferredName}.”
- Short explanation of what will happen next time.
- **Talk to Tara**.
- Optional privacy/data-management link.

### 14. Voice assistant

Improve the current view with:

- Tara ORB.
- Current state label.
- Transcript area or concise live-caption region.
- Mute microphone button.
- End session button.
- Camera status indicator.
- Restart check-in action.

The existing Gemini behavior remains untouched during the UI-only phase; this screen can embed the current `VoiceAgent` component.

### 15. Session complete

Content:

- Friendly goodbye.
- Confirmation that the session has ended.
- Automatic reset countdown for kiosk mode.
- **Start new check-in**.

Any visitor-specific UI state must be cleared when the session resets.

## Reusable UI components

```text
app/components/reception/
├── ReceptionShell.tsx
├── ReceptionHeader.tsx
├── ReceptionFooter.tsx
├── StepProgress.tsx
├── StatusMessage.tsx
├── PrimaryActions.tsx
├── DeviceIndicators.tsx
└── MockScenarioPanel.tsx

app/components/camera/
├── CameraPanel.tsx
├── FaceGuide.tsx
├── CaptureProgress.tsx
├── CameraPlaceholder.tsx
└── LivenessPrompt.tsx

app/components/onboarding/
├── ConsentCard.tsx
├── QuestionCard.tsx
├── VisitorDetailsForm.tsx
├── ReviewCard.tsx
└── EnrollmentProgress.tsx

app/components/feedback/
├── ErrorCard.tsx
├── EmptyState.tsx
├── PermissionHelp.tsx
└── SessionComplete.tsx
```

Keep the existing files under `app/components/orb` and `app/components/voice`, adapting their presentation only where necessary.

## UI state and mock data

Create a UI-only Zustand store or reducer with:

```text
currentStep
scenario
cameraPermission
microphonePermission
deviceStatus
mockFaceQuality
mockRecognitionResult
visitorDraft
consents
error
```

Mock scenarios:

- Returning visitor.
- Unknown visitor.
- Ambiguous match.
- Multiple faces.
- Poor lighting.
- Camera permission denied.
- Microphone permission denied.
- Device unavailable.
- Enrollment success.
- Enrollment failure.

The mock store must be replaceable later by the real recognition workflow without rewriting the visual components.

## Accessibility requirements

- Full keyboard navigation.
- Visible focus states.
- Minimum 44px touch targets.
- Correct labels for camera, microphone, and progress state.
- Status announcements through an `aria-live` region.
- Captions/text alternatives for spoken instructions.
- No information conveyed only through ORB color.
- Reduced-motion mode.
- Sufficient contrast for text and controls.
- Clear timeout warning before kiosk reset.

## Privacy UX requirements

- Persistent camera and microphone indicators.
- Consent is explicit, optional, and reversible.
- Guest mode is available before enrollment.
- Raw-image storage is never implied.
- Avoid showing personal details until a visitor confirms a match.
- Clear “That isn’t me” action.
- Clear “Delete my recognition data” entry point for the later logic phase.

## UI implementation phases

### UI Phase 1 — foundation

- Update stale Rubenius metadata and copy.
- Replace external Google fonts with local/system typography.
- Create design tokens for color, spacing, radius, shadows, and motion.
- Build `ReceptionShell`, header, footer, device indicators, and responsive layout.
- Preserve the existing voice assistant behavior.

**Exit:** responsive shell renders cleanly on desktop and portrait tablet.

### UI Phase 2 — welcome and permissions

- Build welcome screen.
- Build privacy summary and detailed consent presentation.
- Build camera/microphone permission states.
- Add guest-mode route through the mocked workflow.

**Exit:** every permission outcome is navigable without real device access.

### UI Phase 3 — camera and recognition mock

- Build camera placeholder and face guide.
- Add face-quality messages and capture progress.
- Build liveness and matching screens.
- Build returning, unknown, and ambiguous results.

**Exit:** all recognition scenarios can be demonstrated through mock controls.

### UI Phase 4 — onboarding

- Build biometric consent card.
- Build question-by-question form.
- Add validation, optional-field behavior, and progress.
- Build review/edit and mock enrollment screens.

**Exit:** a new visitor can complete, edit, confirm, or cancel the full mocked flow.

### UI Phase 5 — assistant and session lifecycle

- Place the existing ORB and voice controls in the new shell.
- Add transcript/caption placeholder.
- Add mute, disconnect, retry, and reset controls.
- Build success, error, and session-complete states.

**Exit:** recognized, enrolled, and guest users all reach the assistant and can end/reset safely.

### UI Phase 6 — polish and approval

- Test responsive layouts.
- Test keyboard and screen-reader behavior.
- Add reduced motion.
- Review copy and privacy disclosures.
- Remove visual inconsistencies and layout shifts.
- Capture screenshots of every scenario for approval.

**Exit:** the complete UI is approved before MediaPipe/database logic is connected.

## UI definition of done

- All listed screens and error states exist.
- Desktop, tablet, and mobile layouts are usable.
- Every flow works with mocked scenarios.
- Returning visitors can reject an incorrect identity.
- Unknown visitors can enroll or remain guests.
- Consent is never preselected or hidden.
- Camera and microphone status are always clear.
- No real biometric capture or database write occurs in UI mock mode.
- Existing Gemini voice behavior remains operational.
- ESLint, TypeScript, and production build pass.
- UI screenshots and interaction flow are manually approved.

## Logic work intentionally deferred

The following starts only after UI approval:

- Real camera frame processing.
- MediaPipe model loading.
- Face alignment and quality calculations.
- Liveness detection.
- Face embedding generation.
- PostgreSQL vector matching.
- Recognition and enrollment API routes.
- Database transactions.
- Gemini extraction of structured onboarding answers.
- Real consent, visit, and biometric deletion operations.

This boundary keeps UI decisions reversible and prevents unfinished visuals from becoming entangled with sensitive biometric logic.
