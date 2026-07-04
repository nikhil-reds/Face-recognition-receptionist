"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  LockKeyhole,
  Mic,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { Orb } from "../orb/orb";
import { useOrbState, type OrbState } from "../orb/useOrbState";
import { VoiceAgent } from "../voice/voiceAgent";
import styles from "./reception.module.css";

type Step =
  | "welcome"
  | "permissions"
  | "preparing"
  | "positioning"
  | "liveness"
  | "matching"
  | "recognized"
  | "unknown"
  | "ambiguous"
  | "consent"
  | "questions"
  | "review"
  | "enrolling"
  | "success"
  | "assistant"
  | "complete"
  | "permissionDenied"
  | "cameraError";

type Scenario = "returning" | "unknown" | "ambiguous";

type VisitorDraft = {
  fullName: string;
  preferredName: string;
  organization: string;
  personToMeet: string;
  purpose: string;
  retainVisitHistory: boolean;
};

const EMPTY_VISITOR: VisitorDraft = {
  fullName: "",
  preferredName: "",
  organization: "",
  personToMeet: "",
  purpose: "",
  retainVisitHistory: false,
};

const QUESTION_STEPS: Array<{
  key: keyof VisitorDraft;
  eyebrow: string;
  title: string;
  description: string;
  placeholder?: string;
  optional?: boolean;
  multiline?: boolean;
}> = [
  {
    key: "fullName",
    eyebrow: "Let’s get acquainted",
    title: "What is your full name?",
    description: "This helps the reception team identify your visit.",
    placeholder: "Enter your full name",
  },
  {
    key: "preferredName",
    eyebrow: "A more personal welcome",
    title: "What should Tara call you?",
    description: "We’ll use this name when welcoming you back.",
    placeholder: "Preferred name",
  },
  {
    key: "organization",
    eyebrow: "A little context",
    title: "Which organization are you visiting from?",
    description: "You can skip this if it doesn’t apply.",
    placeholder: "Organization name",
    optional: true,
  },
  {
    key: "personToMeet",
    eyebrow: "Your visit",
    title: "Who are you here to meet?",
    description: "Optional — you can also tell the reception team later.",
    placeholder: "Person or team",
    optional: true,
  },
  {
    key: "purpose",
    eyebrow: "Almost there",
    title: "What brings you in today?",
    description: "A short note is enough.",
    placeholder: "Tell us the purpose of your visit",
    multiline: true,
  },
];

const STEP_LABELS = ["Welcome", "Face check", "Your details", "Complete"];

function orbStateForStep(step: Step): OrbState {
  if (["preparing", "matching", "enrolling"].includes(step)) return "thinking";
  if (["recognized", "success", "assistant"].includes(step)) return "speaking";
  if (["positioning", "liveness", "questions"].includes(step)) return "listening";
  return "idle";
}

function progressForStep(step: Step): number {
  if (["welcome", "permissions", "permissionDenied", "cameraError"].includes(step)) return 0;
  if (["preparing", "positioning", "liveness", "matching", "recognized", "unknown", "ambiguous", "consent"].includes(step)) return 1;
  if (["questions", "review", "enrolling"].includes(step)) return 2;
  return 3;
}

export function ReceptionistExperience() {
  const [step, setStep] = useState<Step>("welcome");
  const [scenario, setScenario] = useState<Scenario>("returning");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [visitor, setVisitor] = useState<VisitorDraft>(EMPTY_VISITOR);
  const [formError, setFormError] = useState("");
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showScenarios, setShowScenarios] = useState(false);
  const setOrbState = useOrbState((state) => state.setState);

  const progress = progressForStep(step);
  const currentQuestion = QUESTION_STEPS[questionIndex];
  const displayName = visitor.preferredName || visitor.fullName.split(" ")[0] || "Nikhil";

  useEffect(() => {
    setOrbState(orbStateForStep(step));
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [setOrbState, step]);

  useEffect(() => {
    if (step === "preparing") {
      const timer = window.setTimeout(() => setStep("positioning"), 1100);
      return () => window.clearTimeout(timer);
    }
    if (step === "matching") {
      const timer = window.setTimeout(() => setStep(scenario === "returning" ? "recognized" : scenario), 1500);
      return () => window.clearTimeout(timer);
    }
    if (step === "enrolling") {
      const timer = window.setTimeout(() => setStep("success"), 1600);
      return () => window.clearTimeout(timer);
    }
  }, [scenario, step]);

  const statusText = useMemo(() => {
    if (["preparing", "positioning", "liveness", "matching"].includes(step)) return "Camera preview — UI demonstration";
    if (step === "assistant") return "Voice assistant ready";
    return "Privacy-first reception";
  }, [step]);

  const startGuestMode = () => {
    setVisitor((current) => ({ ...current, preferredName: current.preferredName || "Guest" }));
    setStep("assistant");
  };

  const resetSession = () => {
    setStep("welcome");
    setQuestionIndex(0);
    setVisitor(EMPTY_VISITOR);
    setFormError("");
    setShowScenarios(false);
  };

  const beginMatching = () => setStep("matching");

  const submitQuestion = (event: FormEvent) => {
    event.preventDefault();
    const value = visitor[currentQuestion.key];
    if (!currentQuestion.optional && typeof value === "string" && !value.trim()) {
      setFormError("Please add an answer before continuing.");
      return;
    }
    setFormError("");
    if (questionIndex < QUESTION_STEPS.length - 1) {
      setQuestionIndex((index) => index + 1);
    } else {
      setStep("review");
    }
  };

  const previousQuestion = () => {
    if (questionIndex === 0) setStep("consent");
    else setQuestionIndex((index) => index - 1);
    setFormError("");
  };

  return (
    <main className={styles.page}>
      <div className={styles.backdrop} aria-hidden="true" />
      <div className={styles.shell}>
        <header className={styles.header}>
          <button className={styles.brand} onClick={resetSession} aria-label="Return to welcome screen">
            <span className={styles.brandMark}><Sparkles size={18} /></span>
            <span><strong>Tara</strong><small>Future City Reception</small></span>
          </button>

          <div className={styles.headerActions}>
            <span className={styles.secureBadge}><ShieldCheck size={15} /> Secure session</span>
            <span className={styles.deviceBadge} data-active={["preparing", "positioning", "liveness", "matching"].includes(step)}>
              <Camera size={15} /> Camera
            </span>
            <span className={styles.deviceBadge} data-active={step === "assistant"}>
              <Mic size={15} /> Mic
            </span>
          </div>
        </header>

        {step !== "welcome" && (
          <nav className={styles.progress} aria-label="Check-in progress">
            {STEP_LABELS.map((label, index) => (
              <div key={label} className={styles.progressItem} data-active={index === progress} data-complete={index < progress}>
                <span>{index < progress ? <Check size={14} /> : index + 1}</span>
                <small>{label}</small>
              </div>
            ))}
          </nav>
        )}

        <section className={styles.content} aria-live="polite">
          {step === "welcome" && (
            <div className={styles.hero}>
              <div className={styles.heroCopy}>
                <span className={styles.eyebrow}><span /> AI reception, thoughtfully human</span>
                <h1>A warmer welcome<br />starts right here.</h1>
                <p>I’m Tara. I can check you in, recognize you on future visits—with your permission—and answer questions about Future City Telangana.</p>
                <div className={styles.actions}>
                  <button className={styles.primaryButton} onClick={() => setStep("permissions")}>Start check-in <ArrowRight size={18} /></button>
                  <button className={styles.secondaryButton} onClick={startGuestMode}>Continue as guest</button>
                </div>
                <button className={styles.textButton} onClick={() => setShowPrivacy(true)}><LockKeyhole size={15} /> How we protect your privacy</button>
              </div>
              <div className={styles.orbHero}><div className={styles.orbAura} /><Orb showStatus={false} /><span className={styles.orbCaption}>Tara is ready when you are</span></div>
            </div>
          )}

          {step === "permissions" && (
            <CenteredCard eyebrow="Before we begin" title="You’re always in control" description="Choose how you’d like to check in. Face recognition is optional and can be removed later.">
              <div className={styles.permissionGrid}>
                <PermissionCard icon={<Camera />} title="Camera" text="Used on this device to position your face and create a mathematical embedding." />
                <PermissionCard icon={<Mic />} title="Microphone" text="Used only while you’re speaking with Tara." />
              </div>
              <div className={styles.notice}><ShieldCheck size={20} /><span><strong>Raw camera images aren’t stored by default.</strong><br />You can continue without face recognition at any time.</span></div>
              <div className={styles.actionsCentered}>
                <button className={styles.primaryButton} onClick={() => setStep("preparing")}><Camera size={18} /> Allow camera & microphone</button>
                <button className={styles.secondaryButton} onClick={startGuestMode}>Use guest mode</button>
              </div>
            </CenteredCard>
          )}

          {step === "preparing" && <LoadingState title="Preparing your face check" text="Setting up a private, on-device camera experience…" />}

          {step === "positioning" && (
            <CameraStage title="Let’s get you in frame" instruction="Center your face and hold still for a moment." progress={68}>
              <button className={styles.primaryButton} onClick={() => setStep("liveness")}>I’m in position <ArrowRight size={18} /></button>
            </CameraStage>
          )}

          {step === "liveness" && (
            <CameraStage title="One quick movement" instruction="Please turn your head slightly to the left." progress={92} liveness>
              <button className={styles.primaryButton} onClick={beginMatching}>Movement complete <ArrowRight size={18} /></button>
            </CameraStage>
          )}

          {step === "matching" && <LoadingState title="Checking whether we’ve met" text="Comparing several secure face measurements. We’ll never guess when a match is uncertain." />}

          {step === "recognized" && (
            <ResultCard icon={<CheckCircle2 />} tone="success" eyebrow="Welcome back" title="Good to see you, Nikhil." description="Before we continue, please confirm that this is you.">
              <button className={styles.primaryButton} onClick={() => setStep("assistant")}>Yes, that’s me <ArrowRight size={18} /></button>
              <button className={styles.secondaryButton} onClick={() => setStep("unknown")}>That isn’t me</button>
            </ResultCard>
          )}

          {step === "unknown" && (
            <ResultCard icon={<UserRound />} tone="neutral" eyebrow="A new face" title="I don’t recognize you yet." description="You can set up recognition for a quicker welcome next time, or continue without saving biometric information.">
              <button className={styles.primaryButton} onClick={() => setStep("consent")}>Set up recognition <ArrowRight size={18} /></button>
              <button className={styles.secondaryButton} onClick={startGuestMode}>Continue as guest</button>
            </ResultCard>
          )}

          {step === "ambiguous" && (
            <ResultCard icon={<CircleHelp />} tone="warning" eyebrow="Let’s be certain" title="I couldn’t confidently identify you." description="Your privacy matters more than making a guess. You can try the face check again or continue as a guest.">
              <button className={styles.primaryButton} onClick={() => setStep("positioning")}><RotateCcw size={18} /> Try again</button>
              <button className={styles.secondaryButton} onClick={startGuestMode}>Continue as guest</button>
            </ResultCard>
          )}

          {step === "consent" && (
            <CenteredCard eyebrow="Your choice" title="Save recognition for future visits?" description="With your permission, we’ll store a numerical face embedding—not a photograph—to recognize you next time.">
              <div className={styles.consentList}>
                <ConsentItem text="Used only to personalize your reception experience" />
                <ConsentItem text="Recognition may be wrong, and you can always correct it" />
                <ConsentItem text="You can withdraw consent and delete the embedding" />
                <ConsentItem text="Raw camera frames are not stored by default" />
              </div>
              <div className={styles.actionsCentered}>
                <button className={styles.primaryButton} onClick={() => setStep("questions")}><ShieldCheck size={18} /> I agree and want to enroll</button>
                <button className={styles.secondaryButton} onClick={startGuestMode}>No thanks, use guest mode</button>
              </div>
            </CenteredCard>
          )}

          {step === "questions" && currentQuestion && (
            <div className={styles.questionLayout}>
              <div className={styles.questionAside}>
                <span className={styles.eyebrow}><span /> New visitor setup</span>
                <h2>A few details,<br />then you’re done.</h2>
                <p>You can review every answer before anything is saved.</p>
                <div className={styles.questionDots}>{QUESTION_STEPS.map((question, index) => <span key={question.key} data-active={index === questionIndex} data-complete={index < questionIndex} />)}</div>
                <small>Question {questionIndex + 1} of {QUESTION_STEPS.length}</small>
              </div>
              <form className={styles.questionCard} onSubmit={submitQuestion}>
                <span className={styles.cardEyebrow}>{currentQuestion.eyebrow}</span>
                <h2>{currentQuestion.title}</h2>
                <p>{currentQuestion.description}</p>
                {currentQuestion.multiline ? (
                  <textarea value={String(visitor[currentQuestion.key])} onChange={(event) => setVisitor({ ...visitor, [currentQuestion.key]: event.target.value })} placeholder={currentQuestion.placeholder} rows={4} autoFocus />
                ) : (
                  <input value={String(visitor[currentQuestion.key])} onChange={(event) => setVisitor({ ...visitor, [currentQuestion.key]: event.target.value })} placeholder={currentQuestion.placeholder} autoFocus />
                )}
                {formError && <div className={styles.formError}>{formError}</div>}
                <div className={styles.formActions}>
                  <button type="button" className={styles.iconButton} onClick={previousQuestion} aria-label="Previous question"><ArrowLeft /></button>
                  <button type="button" className={styles.micButton} aria-label="Voice input preview"><Mic size={18} /> Answer by voice <small>Coming next</small></button>
                  <button type="submit" className={styles.primaryButton}>{currentQuestion.optional && !visitor[currentQuestion.key] ? "Skip" : "Continue"} <ArrowRight size={18} /></button>
                </div>
              </form>
            </div>
          )}

          {step === "review" && (
            <CenteredCard eyebrow="Review your details" title="Does everything look right?" description="Nothing is saved until you confirm.">
              <div className={styles.reviewList}>
                <ReviewRow label="Full name" value={visitor.fullName} onEdit={() => { setQuestionIndex(0); setStep("questions"); }} />
                <ReviewRow label="Preferred name" value={visitor.preferredName} onEdit={() => { setQuestionIndex(1); setStep("questions"); }} />
                <ReviewRow label="Organization" value={visitor.organization || "Not provided"} onEdit={() => { setQuestionIndex(2); setStep("questions"); }} />
                <ReviewRow label="Meeting" value={visitor.personToMeet || "Not provided"} onEdit={() => { setQuestionIndex(3); setStep("questions"); }} />
                <ReviewRow label="Purpose" value={visitor.purpose} onEdit={() => { setQuestionIndex(4); setStep("questions"); }} />
              </div>
              <label className={styles.checkboxRow}><input type="checkbox" checked={visitor.retainVisitHistory} onChange={(event) => setVisitor({ ...visitor, retainVisitHistory: event.target.checked })} /><span><strong>Remember my visit history</strong><small>Optional. You can change this later.</small></span></label>
              <div className={styles.actionsCentered}>
                <button className={styles.primaryButton} onClick={() => setStep("enrolling")}>Confirm and enroll <ArrowRight size={18} /></button>
                <button className={styles.secondaryButton} onClick={startGuestMode}>Cancel and use guest mode</button>
              </div>
            </CenteredCard>
          )}

          {step === "enrolling" && <LoadingState title="Creating your secure profile" text="Mock capture 3 of 5 — no biometric data is being stored in this UI preview." captures />}

          {step === "success" && (
            <ResultCard icon={<Check />} tone="success" eyebrow="You’re all set" title={`Welcome, ${displayName}.`} description="Next time, Tara can recognize you and make check-in a little quicker.">
              <button className={styles.primaryButton} onClick={() => setStep("assistant")}>Talk to Tara <ArrowRight size={18} /></button>
              <button className={styles.secondaryButton} onClick={() => setStep("complete")}>Finish check-in</button>
            </ResultCard>
          )}

          {step === "assistant" && (
            <div className={styles.assistantLayout}>
              <div className={styles.assistantOrb}><Orb /></div>
              <div className={styles.assistantPanel}>
                <span className={styles.eyebrow}><span /> Voice assistant</span>
                <h2>{displayName === "Guest" ? "How can I help?" : `How can I help, ${displayName}?`}</h2>
                <p>Ask about Future City Telangana, its location, sustainability, investment opportunities, and more.</p>
                <div className={styles.transcriptPlaceholder}><span className={styles.pulseDot} /> Live captions will appear here while you speak.</div>
                <VoiceAgent />
                <button className={styles.textButton} onClick={() => setStep("complete")}><X size={16} /> End reception session</button>
              </div>
            </div>
          )}

          {step === "complete" && (
            <ResultCard icon={<Sparkles />} tone="neutral" eyebrow="Session complete" title="Thanks for stopping by." description="This kiosk is ready to clear the session and welcome the next visitor.">
              <button className={styles.primaryButton} onClick={resetSession}><RotateCcw size={18} /> Start a new check-in</button>
            </ResultCard>
          )}

          {step === "permissionDenied" && (
            <ResultCard icon={<CameraOff />} tone="warning" eyebrow="Camera permission needed" title="We can’t start the face check." description="You can update camera permission in your browser, try again, or continue without recognition.">
              <button className={styles.primaryButton} onClick={() => setStep("permissions")}><RotateCcw size={18} /> Try again</button>
              <button className={styles.secondaryButton} onClick={startGuestMode}>Continue as guest</button>
            </ResultCard>
          )}

          {step === "cameraError" && (
            <ResultCard icon={<CameraOff />} tone="danger" eyebrow="Camera unavailable" title="We couldn’t start the camera." description="The device may be in use by another application. Guest check-in is still available.">
              <button className={styles.primaryButton} onClick={() => setStep("preparing")}><RotateCcw size={18} /> Retry camera</button>
              <button className={styles.secondaryButton} onClick={startGuestMode}>Continue as guest</button>
            </ResultCard>
          )}
        </section>

        <footer className={styles.footer}>
          <span><ShieldCheck size={14} /> {statusText}</span>
          <div><button onClick={() => setShowPrivacy(true)}>Privacy</button><button>Accessibility</button><button onClick={() => setShowScenarios((value) => !value)}>UI scenarios</button></div>
        </footer>
      </div>

      {showPrivacy && (
        <div className={styles.modalBackdrop} role="presentation" onMouseDown={() => setShowPrivacy(false)}>
          <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="privacy-title" onMouseDown={(event) => event.stopPropagation()}>
            <button className={styles.modalClose} onClick={() => setShowPrivacy(false)} aria-label="Close privacy information"><X /></button>
            <span className={styles.modalIcon}><LockKeyhole /></span>
            <h2 id="privacy-title">Your face remains yours.</h2>
            <p>Recognition is optional. When logic is connected, camera frames will be processed locally and discarded by default. Only a mathematical embedding will be stored after explicit consent.</p>
            <div className={styles.consentList}><ConsentItem text="Guest check-in is always available" /><ConsentItem text="You can reject an incorrect match" /><ConsentItem text="You can request deletion of your recognition data" /></div>
            <button className={styles.primaryButton} onClick={() => setShowPrivacy(false)}>Got it</button>
          </div>
        </div>
      )}

      {showScenarios && (
        <aside className={styles.scenarioPanel} aria-label="UI scenario controls">
          <div><strong>UI preview controls</strong><small>No camera or database logic is active.</small></div>
          <label>Match result<select value={scenario} onChange={(event) => setScenario(event.target.value as Scenario)}><option value="returning">Returning visitor</option><option value="unknown">Unknown visitor</option><option value="ambiguous">Ambiguous match</option></select></label>
          <div className={styles.scenarioButtons}><button onClick={() => setStep("positioning")}>Face guide</button><button onClick={() => setStep("permissionDenied")}>Permission denied</button><button onClick={() => setStep("cameraError")}>Camera error</button></div>
        </aside>
      )}
    </main>
  );
}

function CenteredCard({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children: React.ReactNode }) {
  return <div className={styles.centerWrap}><div className={styles.centerCard}><span className={styles.cardEyebrow}>{eyebrow}</span><h1>{title}</h1><p className={styles.cardDescription}>{description}</p>{children}</div></div>;
}

function PermissionCard({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return <div className={styles.permissionCard}><span>{icon}</span><div><strong>{title}</strong><p>{text}</p></div><CheckCircle2 size={19} className={styles.permissionCheck} /></div>;
}

function ConsentItem({ text }: { text: string }) {
  return <div className={styles.consentItem}><span><Check size={14} /></span>{text}</div>;
}

function ReviewRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return <div className={styles.reviewRow}><span><small>{label}</small><strong>{value}</strong></span><button onClick={onEdit}>Edit <ChevronRight size={15} /></button></div>;
}

function LoadingState({ title, text, captures = false }: { title: string; text: string; captures?: boolean }) {
  return <div className={styles.loadingState}><div className={styles.loadingVisual}>{captures ? <div className={styles.captureDots}>{[0, 1, 2, 3, 4].map((item) => <span key={item} data-complete={item < 3}>{item < 3 && <Check size={14} />}</span>)}</div> : <><div className={styles.scanRing} /><Sparkles size={34} /></>}</div><span className={styles.cardEyebrow}>Just a moment</span><h1>{title}</h1><p>{text}</p><button className={styles.textButton}>Cancel</button></div>;
}

function CameraStage({ title, instruction, progress, liveness = false, children }: { title: string; instruction: string; progress: number; liveness?: boolean; children: React.ReactNode }) {
  return <div className={styles.cameraLayout}><div className={styles.cameraPanel}><div className={styles.cameraNoise} /><div className={styles.faceGuide} data-liveness={liveness}><span className={styles.guideCornerOne} /><span className={styles.guideCornerTwo} /><UserRound size={92} strokeWidth={0.8} /></div><span className={styles.previewBadge}><Camera size={14} /> UI preview</span><span className={styles.mockPerson}><UserRound size={80} /></span></div><div className={styles.cameraInstructions}><span className={styles.cardEyebrow}>{liveness ? "Quick liveness check" : "Camera check"}</span><h1>{title}</h1><p>{instruction}</p><div className={styles.captureBar}><span style={{ width: `${progress}%` }} /></div><small>{liveness ? "Step 2 of 2" : "Face position looks good"}</small>{children}<button className={styles.textButton}><X size={15} /> Cancel face check</button></div></div>;
}

function ResultCard({ icon, tone, eyebrow, title, description, children }: { icon: React.ReactNode; tone: "success" | "warning" | "danger" | "neutral"; eyebrow: string; title: string; description: string; children: React.ReactNode }) {
  return <div className={styles.resultWrap}><div className={styles.resultIcon} data-tone={tone}>{icon}</div><span className={styles.cardEyebrow}>{eyebrow}</span><h1>{title}</h1><p>{description}</p><div className={styles.actionsCentered}>{children}</div></div>;
}
