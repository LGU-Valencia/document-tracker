-- Ticketing: ITSD service requests and equipment borrow slips.
-- Requesters fill the public forms; the DMS Ticketing pages manage them.

-- CreateTable
CREATE TABLE "TicketServiceRequest" (
    "id" TEXT NOT NULL,
    "ticketNo" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "isrfNo" TEXT,
    "office" TEXT,
    "name" TEXT,
    "contactNumber" TEXT,
    "requestDate" TEXT,
    "tagNumber" TEXT,
    "requestDetails" TEXT,
    "withPowerCord" TEXT,
    "level" TEXT,
    "serviceType" TEXT,
    "category" TEXT,
    "equipment" TEXT,
    "diagnosis" TEXT,
    "action" TEXT,
    "remarks" TEXT,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "partsReplacement" BOOLEAN NOT NULL DEFAULT false,
    "partsSpecify" TEXT,
    "underWarranty" BOOLEAN NOT NULL DEFAULT false,
    "disposal" BOOLEAN NOT NULL DEFAULT false,
    "others" BOOLEAN NOT NULL DEFAULT false,
    "techName" TEXT,
    "sectionName" TEXT,
    "assignedToUserId" TEXT,
    "assignedToName" TEXT,
    "rejectReason" TEXT,
    "rejectedBy" TEXT,
    "createdByUserId" TEXT,
    "acceptedAt" TIMESTAMP(3),
    "acceptedBy" TEXT,
    "assignedAt" TIMESTAMP(3),
    "assignedBy" TEXT,
    "startedAt" TIMESTAMP(3),
    "accomplishedAt" TIMESTAMP(3),
    "receivedAt" TIMESTAMP(3),
    "receivedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TicketServiceRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TicketBorrowRequest" (
    "id" TEXT NOT NULL,
    "refNo" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "office" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contactNumber" TEXT,
    "equipmentRequested" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "activity" TEXT NOT NULL,
    "activityDate" DATE,
    "returnDate" DATE,
    "purpose" TEXT,
    "equipmentTypes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "otherSpecify" TEXT,
    "tagNumber" TEXT,
    "serialNumber" TEXT,
    "brand" TEXT,
    "model" TEXT,
    "parNumber" TEXT,
    "parAssignedTo" TEXT,
    "amount" TEXT,
    "borrowedBy" TEXT,
    "returnedBy" TEXT,
    "returnedDate" TEXT,
    "slipSubmittedAt" TIMESTAMP(3),
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "rejectReason" TEXT,
    "releasedBy" TEXT,
    "releasedAt" TIMESTAMP(3),
    "returnedAt" TIMESTAMP(3),
    "clientSignedBy" TEXT,
    "clientSignedAt" TIMESTAMP(3),
    "receivedBy" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TicketBorrowRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TicketServiceRequest_ticketNo_key" ON "TicketServiceRequest"("ticketNo");
CREATE INDEX "TicketServiceRequest_status_idx" ON "TicketServiceRequest"("status");
CREATE INDEX "TicketServiceRequest_createdAt_idx" ON "TicketServiceRequest"("createdAt");
CREATE UNIQUE INDEX "TicketBorrowRequest_refNo_key" ON "TicketBorrowRequest"("refNo");
CREATE INDEX "TicketBorrowRequest_status_idx" ON "TicketBorrowRequest"("status");
CREATE INDEX "TicketBorrowRequest_returnDate_idx" ON "TicketBorrowRequest"("returnDate");
CREATE INDEX "TicketBorrowRequest_createdAt_idx" ON "TicketBorrowRequest"("createdAt");
