-- Ticketing roles: IT Technician and Section Supervisor
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'TECHNICIAN';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'SUPERVISOR';
