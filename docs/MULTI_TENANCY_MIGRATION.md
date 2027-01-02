# Multi-Tenant PostgreSQL / Supabase Migration & Backup Runbook

Before onboarding paying clinics, patient medical records and financial ledgers should run on a **relational PostgreSQL database (Supabase)** with strict Row-Level Security (`RLS`) and automated point-in-time backups.

## 1. Provision Supabase & Apply Schema
1. Create a Supabase project in your target region (`eu-central-1` / `eu-west-1` for lowest latency to Egypt/MENA).
2. Run [`supabase/schema.sql`](../supabase/schema.sql) in the Supabase SQL Editor.
3. Verify RLS is enabled on all 7 tables (`clinics`, `profiles`, `appointments`, `prescriptions`, `invoices`, `lab_reports`, `audit_logs`).
4. Note the unique partial index `uq_doctor_slot` — PostgreSQL enforces **zero double-booking** atomically at the database layer.

## 2. Automated Backups & Disaster Recovery
- **Supabase Pro (Recommended for production clinics):** Enable **Point-in-Time Recovery (PITR)** for 1-minute RPO and encrypted daily WAL archiving.
- **Self-managed / Extra Off-site Backup:** Run an encrypted daily `pg_dump` via GitHub Actions or cron to S3 / Cloudflare R2:
  ```bash
  pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner | gzip > "nmu-clinic-$(date +%F).dump.gz"
  ```

## 3. Clinical AI Liability Policy
- All AI outputs (**Voice-to-SOAP**, **Pre-Visit Briefs**, **Vision AI**, and **Drug Interaction Checks**) are strictly **clinician-reviewed drafts**.
- The database records `ai_draft_used`, `clinician_verified`, and `clinician_verified_at` on `appointments` to maintain a defensible audit trail that a licensed physician reviewed and approved every note and prescription.

## 4. Packaging & Monetization Strategy
- **Base Plan (Clinic Core):** Conflict-free Booking, Room/Doctor Schedules, Billing & Doctor Commissions, WhatsApp Reminders, QR-Verified PDFs, and Patient Portal.
- **Pro Plan (AI Clinical Suite):** Everything in Base + AI Voice-to-SOAP Drafts, Pre-Visit AI Patient Briefs, Vision AI Lab Drafts, and AI Drug Interaction Guard (doctor-reviewed).
- **Enterprise:** Multi-branch isolation, dedicated PostgreSQL backup SLA, and custom clinic domain.
