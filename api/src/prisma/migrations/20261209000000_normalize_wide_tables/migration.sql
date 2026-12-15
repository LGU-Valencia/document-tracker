-- Normalize the wide tables: TicketServiceRequest (42 cols), TicketBorrowRequest (38 cols), SystemSetting (39 cols).
-- All existing rows are copied into the new tables BEFORE the old columns are dropped. Runs in one transaction.

-- =====================================================================
-- 1. TicketRequester  (who asked; shared by service + borrow requests)
-- =====================================================================
CREATE TABLE "TicketRequester" (
  "id"            TEXT NOT NULL,
  "name"          TEXT NOT NULL,
  "office"        TEXT,
  "contactNumber" TEXT,
  CONSTRAINT "TicketRequester_pkey" PRIMARY KEY ("id")
);

-- =====================================================================
-- 2. Service request: main + detail + resolution + assignment + events
-- =====================================================================
ALTER TABLE "TicketServiceRequest" ADD COLUMN "requesterId" TEXT;
UPDATE "TicketServiceRequest" SET "requesterId" = gen_random_uuid()::text;
INSERT INTO "TicketRequester"("id","name","office","contactNumber")
  SELECT "requesterId", COALESCE("name",''), "office", "contactNumber" FROM "TicketServiceRequest";
ALTER TABLE "TicketServiceRequest" ALTER COLUMN "requesterId" SET NOT NULL;

CREATE TABLE "TicketServiceDetail" (
  "requestId"      TEXT NOT NULL,
  "isrfNo"         TEXT,
  "requestDate"    TEXT,
  "tagNumber"      TEXT,
  "requestDetails" TEXT,
  "withPowerCord"  TEXT,
  "level"          TEXT,
  "serviceType"    TEXT,
  "category"       TEXT,
  "equipment"      TEXT,
  CONSTRAINT "TicketServiceDetail_pkey" PRIMARY KEY ("requestId")
);
INSERT INTO "TicketServiceDetail"
  SELECT "id","isrfNo","requestDate","tagNumber","requestDetails","withPowerCord","level","serviceType","category","equipment"
  FROM "TicketServiceRequest";

CREATE TABLE "TicketServiceResolution" (
  "requestId"        TEXT NOT NULL,
  "diagnosis"        TEXT,
  "action"           TEXT,
  "remarks"          TEXT,
  "resolved"         BOOLEAN NOT NULL DEFAULT false,
  "partsReplacement" BOOLEAN NOT NULL DEFAULT false,
  "partsSpecify"     TEXT,
  "underWarranty"    BOOLEAN NOT NULL DEFAULT false,
  "disposal"         BOOLEAN NOT NULL DEFAULT false,
  "others"           BOOLEAN NOT NULL DEFAULT false,
  "techName"         TEXT,
  CONSTRAINT "TicketServiceResolution_pkey" PRIMARY KEY ("requestId")
);
INSERT INTO "TicketServiceResolution"
  SELECT "id","diagnosis","action","remarks","resolved","partsReplacement","partsSpecify","underWarranty","disposal","others","techName"
  FROM "TicketServiceRequest"
  WHERE "diagnosis" IS NOT NULL OR "action" IS NOT NULL OR "remarks" IS NOT NULL OR "resolved" OR "partsReplacement"
     OR "partsSpecify" IS NOT NULL OR "underWarranty" OR "disposal" OR "others" OR "techName" IS NOT NULL;

CREATE TABLE "TicketServiceAssignment" (
  "requestId"        TEXT NOT NULL,
  "sectionName"      TEXT,
  "assignedToUserId" TEXT,
  "assignedToName"   TEXT,
  CONSTRAINT "TicketServiceAssignment_pkey" PRIMARY KEY ("requestId")
);
INSERT INTO "TicketServiceAssignment"
  SELECT r."id", r."sectionName",
         CASE WHEN u."id" IS NULL THEN NULL ELSE r."assignedToUserId" END,
         r."assignedToName"
  FROM "TicketServiceRequest" r LEFT JOIN "User" u ON u."id" = r."assignedToUserId"
  WHERE r."sectionName" IS NOT NULL OR r."assignedToUserId" IS NOT NULL OR r."assignedToName" IS NOT NULL;

-- One history table for both kinds of requests (who did what, when).
CREATE TABLE "TicketEvent" (
  "id"              TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "serviceRequestId" TEXT,
  "borrowRequestId"  TEXT,
  "type"            TEXT NOT NULL,
  "actorName"       TEXT,
  "note"            TEXT,
  "at"              TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TicketEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "TicketEvent_one_parent" CHECK (("serviceRequestId" IS NULL) <> ("borrowRequestId" IS NULL))
);

INSERT INTO "TicketEvent"("serviceRequestId","type","actorName","at")
  SELECT "id",'accepted',"acceptedBy","acceptedAt" FROM "TicketServiceRequest" WHERE "acceptedAt" IS NOT NULL;
INSERT INTO "TicketEvent"("serviceRequestId","type","actorName","note","at")
  SELECT "id",'rejected',"rejectedBy","rejectReason","updatedAt" FROM "TicketServiceRequest"
  WHERE "rejectedBy" IS NOT NULL OR "rejectReason" IS NOT NULL OR "status" = 'rejected';
INSERT INTO "TicketEvent"("serviceRequestId","type","actorName","at")
  SELECT "id",'assigned',"assignedBy","assignedAt" FROM "TicketServiceRequest" WHERE "assignedAt" IS NOT NULL;
INSERT INTO "TicketEvent"("serviceRequestId","type","at")
  SELECT "id",'started',"startedAt" FROM "TicketServiceRequest" WHERE "startedAt" IS NOT NULL;
INSERT INTO "TicketEvent"("serviceRequestId","type","at")
  SELECT "id",'completed',"accomplishedAt" FROM "TicketServiceRequest" WHERE "accomplishedAt" IS NOT NULL;
INSERT INTO "TicketEvent"("serviceRequestId","type","actorName","at")
  SELECT "id",'received',"receivedBy","receivedAt" FROM "TicketServiceRequest" WHERE "receivedAt" IS NOT NULL;

ALTER TABLE "TicketServiceRequest"
  DROP COLUMN "isrfNo", DROP COLUMN "office", DROP COLUMN "name", DROP COLUMN "contactNumber",
  DROP COLUMN "requestDate", DROP COLUMN "tagNumber", DROP COLUMN "requestDetails", DROP COLUMN "withPowerCord",
  DROP COLUMN "level", DROP COLUMN "serviceType", DROP COLUMN "category", DROP COLUMN "equipment",
  DROP COLUMN "diagnosis", DROP COLUMN "action", DROP COLUMN "remarks", DROP COLUMN "resolved",
  DROP COLUMN "partsReplacement", DROP COLUMN "partsSpecify", DROP COLUMN "underWarranty", DROP COLUMN "disposal",
  DROP COLUMN "others", DROP COLUMN "techName", DROP COLUMN "sectionName", DROP COLUMN "assignedToUserId",
  DROP COLUMN "assignedToName", DROP COLUMN "rejectReason", DROP COLUMN "rejectedBy",
  DROP COLUMN "acceptedAt", DROP COLUMN "acceptedBy", DROP COLUMN "assignedAt", DROP COLUMN "assignedBy",
  DROP COLUMN "startedAt", DROP COLUMN "accomplishedAt", DROP COLUMN "receivedAt", DROP COLUMN "receivedBy";

-- =====================================================================
-- 3. Borrow request: main + slip + equipment types + events
-- =====================================================================
ALTER TABLE "TicketBorrowRequest" ADD COLUMN "requesterId" TEXT;
UPDATE "TicketBorrowRequest" SET "requesterId" = gen_random_uuid()::text;
INSERT INTO "TicketRequester"("id","name","office","contactNumber")
  SELECT "requesterId","name","office","contactNumber" FROM "TicketBorrowRequest";
ALTER TABLE "TicketBorrowRequest" ALTER COLUMN "requesterId" SET NOT NULL;

CREATE TABLE "TicketBorrowSlip" (
  "requestId"     TEXT NOT NULL,
  "otherSpecify"  TEXT,
  "tagNumber"     TEXT,
  "serialNumber"  TEXT,
  "brand"         TEXT,
  "model"         TEXT,
  "parNumber"     TEXT,
  "parAssignedTo" TEXT,
  "amount"        TEXT,
  "borrowedBy"    TEXT,
  "returnedBy"    TEXT,
  "returnedDate"  TEXT,
  "submittedAt"   TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TicketBorrowSlip_pkey" PRIMARY KEY ("requestId")
);
INSERT INTO "TicketBorrowSlip"
  SELECT "id","otherSpecify","tagNumber","serialNumber","brand","model","parNumber","parAssignedTo","amount",
         "borrowedBy","returnedBy","returnedDate","slipSubmittedAt"
  FROM "TicketBorrowRequest" WHERE "slipSubmittedAt" IS NOT NULL;

CREATE TABLE "TicketBorrowEquipmentType" (
  "requestId" TEXT NOT NULL,
  "key"       TEXT NOT NULL,
  CONSTRAINT "TicketBorrowEquipmentType_pkey" PRIMARY KEY ("requestId","key")
);
INSERT INTO "TicketBorrowEquipmentType"("requestId","key")
  SELECT DISTINCT "id", k FROM "TicketBorrowRequest", unnest("equipmentTypes") AS k
  WHERE "slipSubmittedAt" IS NOT NULL;

INSERT INTO "TicketEvent"("borrowRequestId","type","actorName","note","at")
  SELECT "id", CASE WHEN "status" = 'rejected' THEN 'rejected' ELSE 'accepted' END, "reviewedBy",
         CASE WHEN "status" = 'rejected' THEN "rejectReason" END, "reviewedAt"
  FROM "TicketBorrowRequest" WHERE "reviewedAt" IS NOT NULL OR "status" = 'rejected';
-- (a rejected row with no reviewedAt still gets an event, stamped with updatedAt)
UPDATE "TicketEvent" e SET "at" = b."updatedAt"
  FROM "TicketBorrowRequest" b WHERE e."borrowRequestId" = b."id" AND b."reviewedAt" IS NULL;
INSERT INTO "TicketEvent"("borrowRequestId","type","actorName","at")
  SELECT "id",'released',"releasedBy","releasedAt" FROM "TicketBorrowRequest" WHERE "releasedAt" IS NOT NULL;
INSERT INTO "TicketEvent"("borrowRequestId","type","actorName","at")
  SELECT "id",'returned',"returnedBy","returnedAt" FROM "TicketBorrowRequest" WHERE "returnedAt" IS NOT NULL;
INSERT INTO "TicketEvent"("borrowRequestId","type","actorName","at")
  SELECT "id",'client_signed',"clientSignedBy","clientSignedAt" FROM "TicketBorrowRequest" WHERE "clientSignedAt" IS NOT NULL;
INSERT INTO "TicketEvent"("borrowRequestId","type","actorName","at")
  SELECT "id",'completed',"receivedBy","completedAt" FROM "TicketBorrowRequest" WHERE "completedAt" IS NOT NULL;

ALTER TABLE "TicketBorrowRequest"
  DROP COLUMN "office", DROP COLUMN "name", DROP COLUMN "contactNumber", DROP COLUMN "equipmentTypes",
  DROP COLUMN "otherSpecify", DROP COLUMN "tagNumber", DROP COLUMN "serialNumber", DROP COLUMN "brand",
  DROP COLUMN "model", DROP COLUMN "parNumber", DROP COLUMN "parAssignedTo", DROP COLUMN "amount",
  DROP COLUMN "borrowedBy", DROP COLUMN "returnedBy", DROP COLUMN "returnedDate", DROP COLUMN "slipSubmittedAt",
  DROP COLUMN "reviewedBy", DROP COLUMN "reviewedAt", DROP COLUMN "rejectReason", DROP COLUMN "releasedBy",
  DROP COLUMN "releasedAt", DROP COLUMN "returnedAt", DROP COLUMN "clientSignedBy", DROP COLUMN "clientSignedAt",
  DROP COLUMN "receivedBy", DROP COLUMN "completedAt";

-- keys / indexes
CREATE INDEX "TicketServiceRequest_requesterId_idx" ON "TicketServiceRequest"("requesterId");
CREATE INDEX "TicketBorrowRequest_requesterId_idx" ON "TicketBorrowRequest"("requesterId");
CREATE INDEX "TicketServiceDetail_category_idx" ON "TicketServiceDetail"("category");
CREATE INDEX "TicketServiceAssignment_assignedToUserId_idx" ON "TicketServiceAssignment"("assignedToUserId");
CREATE INDEX "TicketEvent_serviceRequestId_idx" ON "TicketEvent"("serviceRequestId");
CREATE INDEX "TicketEvent_borrowRequestId_idx" ON "TicketEvent"("borrowRequestId");

ALTER TABLE "TicketServiceRequest" ADD CONSTRAINT "TicketServiceRequest_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "TicketRequester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TicketBorrowRequest"  ADD CONSTRAINT "TicketBorrowRequest_requesterId_fkey"  FOREIGN KEY ("requesterId") REFERENCES "TicketRequester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TicketServiceDetail" ADD CONSTRAINT "TicketServiceDetail_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "TicketServiceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TicketServiceResolution" ADD CONSTRAINT "TicketServiceResolution_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "TicketServiceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TicketServiceAssignment" ADD CONSTRAINT "TicketServiceAssignment_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "TicketServiceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TicketServiceAssignment" ADD CONSTRAINT "TicketServiceAssignment_assignedToUserId_fkey" FOREIGN KEY ("assignedToUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TicketBorrowSlip" ADD CONSTRAINT "TicketBorrowSlip_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "TicketBorrowRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TicketBorrowEquipmentType" ADD CONSTRAINT "TicketBorrowEquipmentType_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "TicketBorrowRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TicketEvent" ADD CONSTRAINT "TicketEvent_serviceRequestId_fkey" FOREIGN KEY ("serviceRequestId") REFERENCES "TicketServiceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TicketEvent" ADD CONSTRAINT "TicketEvent_borrowRequestId_fkey" FOREIGN KEY ("borrowRequestId") REFERENCES "TicketBorrowRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- =====================================================================
-- 4. SystemSetting: split into core + document + mail + security (1-to-1, same key)
-- =====================================================================
CREATE TABLE "SystemSettingDocument" (
  "settingId"                 TEXT NOT NULL,
  "trackingPrefix"            TEXT NOT NULL DEFAULT 'DMS',
  "trackingYearFormat"        TEXT NOT NULL DEFAULT 'YYYY',
  "trackingNumberPadding"     INTEGER NOT NULL DEFAULT 4,
  "defaultDocumentPriority"   "DocumentPriority" NOT NULL DEFAULT 'normal',
  "maxAttachmentSizeMb"       INTEGER NOT NULL DEFAULT 25,
  "allowedAttachmentTypes"    TEXT[] DEFAULT ARRAY['pdf','doc','docx','xls','xlsx','png','jpg','jpeg']::TEXT[],
  "documentRegistrationPrefs" JSONB,
  "autoArchiveEnabled"        BOOLEAN NOT NULL DEFAULT true,
  "autoArchiveDays"           INTEGER NOT NULL DEFAULT 7,
  "retentionPolicyDays"       INTEGER NOT NULL DEFAULT 365,
  CONSTRAINT "SystemSettingDocument_pkey" PRIMARY KEY ("settingId")
);
INSERT INTO "SystemSettingDocument"
  SELECT "id","trackingPrefix","trackingYearFormat","trackingNumberPadding","defaultDocumentPriority","maxAttachmentSizeMb",
         "allowedAttachmentTypes","documentRegistrationPrefs","autoArchiveEnabled","autoArchiveDays","retentionPolicyDays"
  FROM "SystemSetting";

CREATE TABLE "SystemSettingMail" (
  "settingId"                 TEXT NOT NULL,
  "smtpHost"                  TEXT,
  "smtpPort"                  INTEGER DEFAULT 587,
  "smtpSecure"                BOOLEAN NOT NULL DEFAULT false,
  "smtpUser"                  TEXT,
  "smtpPass"                  TEXT,
  "smtpFromEmail"             TEXT,
  "smtpFromName"              TEXT,
  "emailNotificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "SystemSettingMail_pkey" PRIMARY KEY ("settingId")
);
INSERT INTO "SystemSettingMail"
  SELECT "id","smtpHost","smtpPort","smtpSecure","smtpUser","smtpPass","smtpFromEmail","smtpFromName","emailNotificationsEnabled"
  FROM "SystemSetting";

CREATE TABLE "SystemSettingSecurity" (
  "settingId"                TEXT NOT NULL,
  "passwordMinLength"        INTEGER NOT NULL DEFAULT 8,
  "passwordRequireUppercase" BOOLEAN NOT NULL DEFAULT true,
  "passwordRequireLowercase" BOOLEAN NOT NULL DEFAULT true,
  "passwordRequireNumber"    BOOLEAN NOT NULL DEFAULT true,
  "passwordRequireSymbol"    BOOLEAN NOT NULL DEFAULT false,
  "sessionTimeoutMinutes"    INTEGER NOT NULL DEFAULT 480,
  "loginAttemptLimit"        INTEGER NOT NULL DEFAULT 5,
  "loginLockoutMinutes"      INTEGER NOT NULL DEFAULT 15,
  CONSTRAINT "SystemSettingSecurity_pkey" PRIMARY KEY ("settingId")
);
INSERT INTO "SystemSettingSecurity"
  SELECT "id","passwordMinLength","passwordRequireUppercase","passwordRequireLowercase","passwordRequireNumber",
         "passwordRequireSymbol","sessionTimeoutMinutes","loginAttemptLimit","loginLockoutMinutes"
  FROM "SystemSetting";

ALTER TABLE "SystemSettingDocument" ADD CONSTRAINT "SystemSettingDocument_settingId_fkey" FOREIGN KEY ("settingId") REFERENCES "SystemSetting"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SystemSettingMail" ADD CONSTRAINT "SystemSettingMail_settingId_fkey" FOREIGN KEY ("settingId") REFERENCES "SystemSetting"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SystemSettingSecurity" ADD CONSTRAINT "SystemSettingSecurity_settingId_fkey" FOREIGN KEY ("settingId") REFERENCES "SystemSetting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SystemSetting"
  DROP COLUMN "trackingPrefix", DROP COLUMN "trackingYearFormat", DROP COLUMN "trackingNumberPadding",
  DROP COLUMN "defaultDocumentPriority", DROP COLUMN "maxAttachmentSizeMb", DROP COLUMN "allowedAttachmentTypes",
  DROP COLUMN "documentRegistrationPrefs", DROP COLUMN "autoArchiveEnabled", DROP COLUMN "autoArchiveDays",
  DROP COLUMN "retentionPolicyDays", DROP COLUMN "smtpHost", DROP COLUMN "smtpPort", DROP COLUMN "smtpSecure",
  DROP COLUMN "smtpUser", DROP COLUMN "smtpPass", DROP COLUMN "smtpFromEmail", DROP COLUMN "smtpFromName",
  DROP COLUMN "emailNotificationsEnabled", DROP COLUMN "passwordMinLength", DROP COLUMN "passwordRequireUppercase",
  DROP COLUMN "passwordRequireLowercase", DROP COLUMN "passwordRequireNumber", DROP COLUMN "passwordRequireSymbol",
  DROP COLUMN "sessionTimeoutMinutes", DROP COLUMN "loginAttemptLimit", DROP COLUMN "loginLockoutMinutes";
