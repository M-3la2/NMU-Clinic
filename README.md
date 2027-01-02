# NMU Clinic — Multi-Tenant Clinical EHR & Healthcare SaaS

A modern, bilingual (**Arabic RTL / English LTR**) clinical management and Electronic Health Records (EHR) SaaS platform built with **React 19**, **Vite**, **Tailwind CSS v4**, **Supabase PostgreSQL (Multi-Tenant RLS + Auth + Realtime)**, **Recharts**, and **Doctor-Reviewed AI Clinical Drafts** (Google Gemini & Meta Llama 3.3).

**Live Application:** https://nmu-clinic-pro-2026.web.app  
**Live Waiting Room TV Display:** https://nmu-clinic-pro-2026.web.app/display

---

## Architecture & Commercial Readiness

* **Multi-Tenant PostgreSQL Backend (`Supabase`):** All 14 clinical, operational, and financial tables (`clinics`, `profiles`, `appointments`, `prescriptions`, `invoices`, `lab_reports`, `audit_logs`, `health_metrics`, `products`, `pharmacy_orders`, `refill_requests`, `notifications`, `messages`, `schedule_blocks`) enforce strict per-clinic isolation via **Row-Level Security (`RLS`)** using a non-exposed `private` schema and atomic database-level double-booking prevention (`uq_doctor_slot`).
* **AI Liability Compliance (Doctor-Reviewed Drafts Only):** Voice-to-SOAP dictation, Pre-Visit AI Briefs, Vision AI lab extraction, and Drug-Interaction Checks are explicitly labeled as **doctor-reviewed drafts**—never autonomous medical advice. Saving any consultation where an AI tool was used requires an explicit **Physician Attestation** checkbox, recorded with `ai_draft_used`, `clinician_verified`, and `clinician_verified_at`.
* **Tiered SaaS Packaging (Base Core + Pro AI Upsell):**
  * **Base — Clinic Core (`1,490 EGP/mo`):** Conflict-free booking & multi-room calendar, billing & doctor commission payroll, one-click bilingual WhatsApp reminders, QR-verified PDF prescriptions/receipts, Patient Portal, and Waiting Room TV.
  * **Pro — AI Clinical Suite (`2,990 EGP/mo`):** Everything in Base + Doctor-Reviewed Voice-to-SOAP drafts, Pre-Visit AI summaries, Vision AI lab extraction, and AI Drug-Interaction Guard (live toggleable in **Settings**).
  * **Enterprise — Multi-Branch:** Dedicated PostgreSQL clinic isolation, Point-in-Time Recovery (PITR) automated backups, multi-branch analytics, and custom domain.

---

## Portals & Features

### Clinical Command Center UI (CareSync-Inspired)
* **Unified App Shell:** Clean clinical palette (`#F3F6FA` canvas, `#2E7EB8` clinical blue, `#28B485` health emerald), 10 standardized sidebar sections (`Dashboard`, `Appointments`, `Patients Directory`, `Electronic Health Records (EHR)`, `Doctor Schedules`, `Prescriptions & Pharmacy`, `Billing & Invoices`, `Lab Results`, `Analytics`, `Settings`), bottom-pinned clinician profile with `• Online` indicator, `Ctrl + K` global command search, clinic branch switcher, live clock, and `+ New Appointment` CTA.
* **3-Row Command Dashboard (Doctor & Manager):**
  1. **4 Segmented-Bar KPI Cards:** Today's Appointments, Patients in Clinic, Available Rooms & Doctors, Revenue & Billing.
  2. **Live Appointment Queue + Patient Quick View & Vitals Panel:** Clicking any row highlights it and immediately loads the patient's 5-tile vitals strip (`BP`, `Heart Rate`, `Temp`, `SpO₂`, `Weight`), medical history & allergy chips, lab sparkline, active prescriptions, and inline actions (`View EHR`, `Check In`, `Prescribe`, `Start Consultation`).
  3. **Clinic Capacity & Peak Hours Chart + Quick Tools (`2×2`):** Dual-series hourly patient flow / 7-day revenue chart alongside one-click `Add New Patient`, `Telehealth Call`, `Generate Prescription (QR PDF)`, and `Emergency Alert`.

### 1. Doctor Portal (`/doctor/*`)
* **Consultation Workspace:** Specialty SOAP templates (General, Cardiology, Pediatrics, Chronic Care), **Voice-to-SOAP** live speech dictation (AR/EN), pinned red **Allergy & Chronic Conditions Banner**, and **Pre-Visit Digital Intake Summary**.
* **Doctor-Reviewed AI Drafts (Pro):** Pre-Visit AI Patient Brief, Vision AI radiology/lab draft extraction, AI Drug-Interaction Guard, Egyptian commercial drug alternatives, and mandatory clinician sign-off.
* **Telehealth & Prescriptions:** Embedded **Jitsi Meet Telehealth Video Room**, one-click **Prescription Refill Approvals**, and **QR-Verified Branded A4 PDF Prescriptions**.
* **Lab Vault, EHR Archive & Messaging:** Persistent Lab & Radiology Vault (`/doctor/labs`), AI-searchable EHR Archive (`/doctor/records`), and real-time in-portal patient chat (`/doctor/messages`).

### 2. Manager Portal (`/manager/*`)
* **Operations & Visual Calendar:** Multi-doctor/room visual schedule with Out-of-Office / Room Maintenance blocks (`schedule_blocks`), check-in workflow, and one-click bilingual **WhatsApp Appointment Reminders**.
* **Financials & Commissions:** Configurable doctor revenue-share `%`, gross vs. clinician payout vs. clinic net breakdown, 14-day daily billing reconciliation, and **UTF-8 CSV exports** (Excel-ready for Arabic & English).
* **Pharmacy, Inventory & Audit Log:** Live stock levels, low-stock alerts, pharmacy order fulfillment, global AI engine switcher (`Gemini` / `Llama 3.3`), Base/Pro subscription tier toggle, and immutable **Security Audit Log** (`/manager/audit-log`).

### 3. Receptionist / Front Desk Portal (`/receptionist/*`)
* Scoped access to **Appointments & Check-In**, **Patient Directory**, **Add User**, **WhatsApp Reminders**, and **Waiting Room TV (`/display`)**—isolated from financial reports, commissions, and system settings.

### 4. Patient Portal (`/patient/*`)
* **Conflict-Free Online Booking & Digital Intake:** Real-time slot-conflict checking (doctor & room), In-Person or **Telehealth Video** visits, and a digital pre-visit intake form syncing allergies and symptoms straight to the physician.
* **Live Queue & Vitals:** Real-time waiting queue position banner, 7-day Pulse & Glucose charts, active prescriptions, and online invoice checkout (`Card`, `Wallet / InstaPay`, `Fawry`) with **QR-Verified PDF Receipts**.
* **Smart Pharmacy, Lab Vault & PWA:** Home delivery ordering, one-click refill requests, lab report viewing, secure doctor messaging, and full **Installable PWA** support.

---

## Demo Accounts (Live Supabase PostgreSQL)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Doctor** | `doctor@nmuclinic.com` | `NmuDoctor@2026` |
| **Manager** | `admin@nmuclinic.com` | `NmuAdmin@2026` |
| **Receptionist** | `reception@nmuclinic.com` | `NmuFront@2026` |
| **Patient** | `patient@nmuclinic.com` | `NmuPatient@2026` |

---

## Project Structure

```text
NMU-Clinic/
├── design-system/nmu-clinic/       # Design tokens (MASTER.md, tokens.json, tokens.css)
├── docs/
│   └── MULTI_TENANCY_MIGRATION.md  # Supabase PostgreSQL RLS, PITR backups & SaaS runbook
├── supabase/
│   └── schema.sql                  # Production multi-tenant PostgreSQL schema & RLS policies
└── react-app/
    ├── api/ai.js                   # Vercel serverless AI proxy (keeps AI keys off client)
    ├── public/                     # PWA manifest, Service Worker, favicons & OG assets
    └── src/
        ├── components/             # Sidebar, TopHeader (Ctrl+K), AIDraftBanner, TelehealthModal, UI kit
        ├── contexts/               # AuthContext (Supabase Auth) & LanguageContext (AR/EN)
        ├── layouts/                # Doctor, Manager, Patient, Receptionist layouts
        ├── pages/                  # Code-split pages for all 4 portals + Landing + WaitingRoomDisplay
        ├── services/               # supabaseDb (PostgreSQL + Realtime), tenantConfig, AI router
        ├── utils/                  # Slot-conflict engine, SOAP templates, QR PDF, WhatsApp, Vitest tests
        └── supabase.js             # Supabase JS client initialization
```

---

## Local Setup & Commands

```bash
cd react-app
cp .env.example .env
# Add VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, and AI keys in react-app/.env
npm install
npm run dev
```

### Testing & Production Build
```bash
cd react-app
npm test        # Runs Vitest unit test suite (9 tests)
npm run build   # Builds code-split production bundle in dist/
```

---

## Production Security Checklist

1. **Database Isolation & Backups:** Apply [supabase/schema.sql](supabase/schema.sql) in Supabase and enable **Point-in-Time Recovery (PITR)** or scheduled encrypted `pg_dump` backups (see [docs/MULTI_TENANCY_MIGRATION.md](docs/MULTI_TENANCY_MIGRATION.md)).
2. **Server-Side AI Proxy:** Deploy `react-app/` on **Vercel** with `VITE_AI_PROXY_URL=/api/ai` and set `GEMINI_API_KEY` / `GROQ_API_KEY` as server-only environment variables so no AI key is ever bundled into the browser.
3. **Auth Hardening:** Enable **Leaked Password Protection** in Supabase Auth settings before onboarding live clinics.
