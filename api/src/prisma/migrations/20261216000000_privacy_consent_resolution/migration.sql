-- Record when the client agreed to the Privacy Notice (Data Privacy Act, RA 10173).
ALTER TABLE "TicketEmailOtp" ADD COLUMN "consentAt" TIMESTAMP(3);
ALTER TABLE "TicketRequester" ADD COLUMN "privacyConsentAt" TIMESTAMP(3);
