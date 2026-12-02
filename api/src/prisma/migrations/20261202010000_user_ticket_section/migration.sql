-- Ticketing section (Hardware / Software / Web) for Section Supervisors and IT Technicians
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "ticketSection" TEXT;
