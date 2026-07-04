-- Enable pgvector before creating columns that use vector(n).
-- This must run first because Prisma represents pgvector as an Unsupported type
-- and therefore does not generate the extension statement automatically.
CREATE EXTENSION IF NOT EXISTS vector;

-- CreateEnum
CREATE TYPE "VisitorStatus" AS ENUM ('ACTIVE', 'DISABLED', 'DELETED');

-- CreateEnum
CREATE TYPE "ReceptionSessionStatus" AS ENUM ('STARTED', 'DETECTING_FACE', 'CHECKING_LIVENESS', 'MATCHING', 'RECOGNIZED', 'REQUESTING_CONSENT', 'INTERVIEWING', 'ENROLLING', 'ASSISTING', 'GUEST', 'COMPLETED', 'CANCELLED', 'FAILED');

-- CreateEnum
CREATE TYPE "ConsentType" AS ENUM ('BIOMETRIC_ENROLLMENT', 'BIOMETRIC_RECOGNITION', 'VISIT_HISTORY', 'PRIVACY_NOTICE');

-- CreateEnum
CREATE TYPE "RecognitionOutcome" AS ENUM ('RECOGNIZED', 'UNKNOWN', 'AMBIGUOUS', 'SKIPPED', 'FAILED');

-- CreateEnum
CREATE TYPE "VisitStatus" AS ENUM ('ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "visitors" (
    "id" UUID NOT NULL,
    "full_name" VARCHAR(200) NOT NULL,
    "preferred_name" VARCHAR(100) NOT NULL,
    "organization" VARCHAR(200),
    "status" "VisitorStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "visitors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "face_embeddings" (
    "id" UUID NOT NULL,
    "visitor_id" UUID NOT NULL,
    "embedding" vector(512) NOT NULL,
    "model_name" VARCHAR(100) NOT NULL,
    "model_version" VARCHAR(100) NOT NULL,
    "quality_score" REAL NOT NULL,
    "capture_number" SMALLINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "face_embeddings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_answers" (
    "id" UUID NOT NULL,
    "visitor_id" UUID NOT NULL,
    "question_key" VARCHAR(100) NOT NULL,
    "answer" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "onboarding_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reception_sessions" (
    "id" UUID NOT NULL,
    "visitor_id" UUID,
    "status" "ReceptionSessionStatus" NOT NULL DEFAULT 'STARTED',
    "recognition_outcome" "RecognitionOutcome",
    "best_similarity" REAL,
    "second_similarity" REAL,
    "model_name" VARCHAR(100),
    "model_version" VARCHAR(100),
    "error_code" VARCHAR(100),
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "reception_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consent_events" (
    "id" UUID NOT NULL,
    "visitor_id" UUID,
    "session_id" UUID NOT NULL,
    "consent_type" "ConsentType" NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "notice_version" VARCHAR(50) NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visits" (
    "id" UUID NOT NULL,
    "visitor_id" UUID,
    "session_id" UUID NOT NULL,
    "status" "VisitStatus" NOT NULL DEFAULT 'ARRIVED',
    "recognized" BOOLEAN NOT NULL DEFAULT false,
    "similarity" REAL,
    "purpose" VARCHAR(500),
    "person_to_meet" VARCHAR(200),
    "arrived_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "departed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "visits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "visitors_status_idx" ON "visitors"("status");

-- CreateIndex
CREATE INDEX "visitors_created_at_idx" ON "visitors"("created_at");

-- CreateIndex
CREATE INDEX "face_embeddings_visitor_id_idx" ON "face_embeddings"("visitor_id");

-- CreateIndex
CREATE INDEX "face_embeddings_model_name_model_version_idx" ON "face_embeddings"("model_name", "model_version");

-- CreateIndex
CREATE UNIQUE INDEX "face_embeddings_visitor_id_model_name_model_version_capture_key" ON "face_embeddings"("visitor_id", "model_name", "model_version", "capture_number");

-- CreateIndex
CREATE INDEX "onboarding_answers_visitor_id_idx" ON "onboarding_answers"("visitor_id");

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_answers_visitor_id_question_key_key" ON "onboarding_answers"("visitor_id", "question_key");

-- CreateIndex
CREATE INDEX "reception_sessions_visitor_id_idx" ON "reception_sessions"("visitor_id");

-- CreateIndex
CREATE INDEX "reception_sessions_status_expires_at_idx" ON "reception_sessions"("status", "expires_at");

-- CreateIndex
CREATE INDEX "reception_sessions_started_at_idx" ON "reception_sessions"("started_at");

-- CreateIndex
CREATE INDEX "consent_events_visitor_id_consent_type_idx" ON "consent_events"("visitor_id", "consent_type");

-- CreateIndex
CREATE INDEX "consent_events_session_id_idx" ON "consent_events"("session_id");

-- CreateIndex
CREATE INDEX "consent_events_occurred_at_idx" ON "consent_events"("occurred_at");

-- CreateIndex
CREATE INDEX "visits_visitor_id_arrived_at_idx" ON "visits"("visitor_id", "arrived_at");

-- CreateIndex
CREATE INDEX "visits_session_id_idx" ON "visits"("session_id");

-- CreateIndex
CREATE INDEX "visits_status_arrived_at_idx" ON "visits"("status", "arrived_at");

-- AddForeignKey
ALTER TABLE "face_embeddings" ADD CONSTRAINT "face_embeddings_visitor_id_fkey" FOREIGN KEY ("visitor_id") REFERENCES "visitors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_answers" ADD CONSTRAINT "onboarding_answers_visitor_id_fkey" FOREIGN KEY ("visitor_id") REFERENCES "visitors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reception_sessions" ADD CONSTRAINT "reception_sessions_visitor_id_fkey" FOREIGN KEY ("visitor_id") REFERENCES "visitors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_events" ADD CONSTRAINT "consent_events_visitor_id_fkey" FOREIGN KEY ("visitor_id") REFERENCES "visitors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_events" ADD CONSTRAINT "consent_events_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "reception_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visits" ADD CONSTRAINT "visits_visitor_id_fkey" FOREIGN KEY ("visitor_id") REFERENCES "visitors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visits" ADD CONSTRAINT "visits_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "reception_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
