-- Public ticket forms now require a verified email (one-time code). The email is kept on the requester.
ALTER TABLE "TicketRequester" ADD COLUMN "email" TEXT;

CREATE TABLE "TicketEmailOtp" (
  "email"          TEXT NOT NULL,
  "codeHash"       TEXT NOT NULL,
  "expiresAt"      TIMESTAMP(3) NOT NULL,
  "lastSentAt"     TIMESTAMP(3) NOT NULL,
  "attempts"       INTEGER NOT NULL DEFAULT 0,
  "tokenHash"      TEXT,
  "tokenExpiresAt" TIMESTAMP(3),
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TicketEmailOtp_pkey" PRIMARY KEY ("email")
);
CREATE INDEX "TicketEmailOtp_expiresAt_idx" ON "TicketEmailOtp"("expiresAt");
