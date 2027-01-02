<div align="center">

<img src="./react-app/public/favicon.svg" alt="NMU Clinic Logo" width="84" height="84" />

# 🏥 NMU Clinic

### **The Calm, Multi-Tenant Clinical EHR & Healthcare SaaS Platform**

*Run your entire clinic in one bilingual (**Arabic RTL & English LTR**) workspace — powered by **Supabase PostgreSQL (Multi-Tenant RLS)**, **Realtime Sync**, and **Doctor-Reviewed AI Clinical Drafts**.*

<p>
  <a href="https://github.com/M-3la2/NMU-Clinic/stargazers">
    <img src="https://img.shields.io/github/stars/M-3la2/NMU-Clinic?style=for-the-badge&color=2E7EB8&logo=github" alt="GitHub Stars" />
  </a>
  <a href="https://github.com/M-3la2/NMU-Clinic/network/members">
    <img src="https://img.shields.io/github/forks/M-3la2/NMU-Clinic?style=for-the-badge&color=28B485&logo=github" alt="GitHub Forks" />
  </a>
  <a href="https://github.com/M-3la2/NMU-Clinic/issues">
    <img src="https://img.shields.io/github/issues/M-3la2/NMU-Clinic?style=for-the-badge&color=D97706&logo=github" alt="GitHub Issues" />
  </a>
  <a href="https://nmu-clinic-pro-2026.web.app">
    <img src="https://img.shields.io/badge/Live_Demo-Online-28B485?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo" />
  </a>
  <a href="#-license">
    <img src="https://img.shields.io/badge/License-MIT-0F172A?style=for-the-badge" alt="License" />
  </a>
</p>

<p>
  <a href="#-visual-preview--live-demo">Live Demo</a> •
  <a href="#-core-features">Features</a> •
  <a href="#-architecture--tech-stack">Architecture</a> •
  <a href="#-getting-started">Getting Started</a> •
  <a href="#-core-modules--api-reference">API Reference</a> •
  <a href="#-saas-plans--commercial-model">Pricing Tiers</a> •
  <a href="#-roadmap">Roadmap</a>
</p>

</div>

---

## 🖥️ Visual Preview & Live Demo

<div align="center">

| 🌐 Live Production App | 📺 Live Waiting Room TV |
| :---: | :---: |
| **[nmu-clinic-pro-2026.web.app](https://nmu-clinic-pro-2026.web.app)** | **[nmu-clinic-pro-2026.web.app/display](https://nmu-clinic-pro-2026.web.app/display)** |

<br />

<img src="./react-app/public/og-image.png" alt="NMU Clinic Clinical Command Center Preview" width="90%" />

</div>

<details>
<summary><strong>🔐 Click to view Live Demo Accounts (Supabase PostgreSQL) & Portal Views</strong></summary>

<br />

Test all **4 role-isolated portals** live with pre-seeded appointments, vitals, lab reports, invoices, and pharmacy inventory:

| Role | Portal URL | Email | Password |
| :--- | :--- | :--- | :--- |
| **👨‍⚕️ Doctor** | `/doctor/dashboard` | `doctor@nmuclinic.com` | `NmuDoctor@2026` |
| **📊 Manager** | `/manager/dashboard` | `admin@nmuclinic.com` | `NmuAdmin@2026` |
| **🛎️ Receptionist** | `/receptionist/appointments` | `reception@nmuclinic.com` | `NmuFront@2026` |
| **🧑‍🦱 Patient** | `/patient/dashboard` | `patient@nmuclinic.com` | `NmuPatient@2026` |

> **Tip:** Switch between **English (LTR)** and **Arabic (RTL)** or **Light / Dark Mode** from the top header bar, and press **`Ctrl + K` / `Cmd + K`** anywhere to jump instantly between modules.

</details>

---

## ✨ Core Features

### 🩺 Clinical Command Center & Doctor Workspace
* **CareSync-Style 3-Row Command Dashboard:** 4 segmented-bar KPI cards, an interactive **Live Appointment Queue** with inline actions (`View EHR`, `Check In`, `Prescribe`, `Start Consultation`), a live **Patient Quick View & 5-Vitals Strip** (`BP`, `Heart Rate`, `Temp`, `SpO₂`, `Weight`), hourly **Clinic Capacity & Peak Hours** charts, and `2×2` Quick Tools.
* **Zero-Friction Charting:** Specialty **SOAP Note Templates** (General, Cardiology, Pediatrics, Chronic Care), live **Voice-to-SOAP** speech dictation (Arabic & English), and a pinned red **Allergy & Chronic Conditions Safety Banner** in every consultation.
* **Doctor-Reviewed AI Drafts (Pro Tier):** Pre-Visit AI Patient Briefs, Vision AI radiology/lab draft extraction, AI Drug-Interaction Guard, and Egyptian commercial drug alternatives — strictly positioned as **doctor-reviewed drafts** with a mandatory **Physician Attestation** sign-off before saving.
* **Built-In Telehealth & QR PDFs:** Embedded encrypted **Jitsi Meet Video Consultations**, one-click prescription refill approvals, and branded A4 **QR-Verified PDF Prescriptions & Receipts**.

### 🏢 Clinic Operations, Billing & Reception
* **Conflict-Free Visual Scheduling:** Multi-doctor & multi-room calendar with **Out-of-Office / Room Maintenance Blocks** (`schedule_blocks`) and a database-level unique index (`uq_doctor_slot`) that prevents double-booking atomically.
* **Doctor Commission Payroll & Reconciliation:** Configurable clinician revenue-share `%`, gross vs. doctor payout vs. clinic net breakdown, 14-day daily billing reconciliation, and one-click **UTF-8 CSV exports** (Excel-ready for Arabic & English).
* **Front Desk & Waiting Room TV:** Scoped Receptionist portal with one-click bilingual **WhatsApp Appointment Reminders** and a dedicated live **Waiting Room TV (`/display`)**.
* **Pharmacy & Inventory Control:** Live stock tracking, low-stock alerts, order fulfillment, and automatic inventory deduction.

### 🧑‍🦱 Digital Patient Experience (Installable PWA)
* **Self-Service Booking & Digital Intake:** Conflict-free In-Person or Video booking with a pre-visit digital intake form syncing chief complaints and allergies straight to the physician.
* **Live Queue, Vitals & Online Checkout:** Real-time queue position card, 7-day Pulse & Glucose trend charts, persistent **Lab & Radiology Vault**, in-portal secure messaging, home pharmacy delivery, and online invoice checkout (`Card`, `Wallet / InstaPay`, `Fawry`).

### 🔒 Multi-Tenancy, Security & Compliance
* **Strict Per-Clinic Isolation (PostgreSQL RLS):** Every table carries `clinic_id` enforced via Row-Level Security policies backed by non-exposed `private` schema helper functions (`0` Supabase Security Advisor warnings).
* **Immutable Audit Trail:** Timestamped logging of critical administrative and clinical actions with search and CSV export.
* **Serverless AI Key Protection:** Dedicated Vercel serverless proxy (`react-app/api/ai.js`) keeps `GEMINI_API_KEY` and `GROQ_API_KEY` completely off the client bundle.

---

## 🏗️ Architecture & Tech Stack

### System Flow

```mermaid
flowchart LR
    subgraph Client ["React 19 PWA (AR RTL / EN LTR)"]
        UI["4 Role Portals\nDoctor • Manager • Reception • Patient"]
        RT["Supabase Realtime\nLive Queue & Chat"]
    end

    subgraph Serverless ["API & AI Layer"]
        Proxy["Vercel Serverless Proxy\n/api/ai"]
        AI["Dual AI Engine\nGemini + Llama 3.3\n(Doctor-Reviewed Drafts)"]
        Video["Jitsi Telehealth\n& WhatsApp Deep Links"]
    end

    subgraph Supabase ["Supabase Cloud (eu-central-1)"]
        Auth["Supabase Auth\nJWT + Role Claims"]
        PG[("PostgreSQL 15\n14 Relational Tables\nStrict clinic_id RLS")]
    end

    UI <--> Auth
    UI <--> PG
    RT <--> PG
    UI --> Proxy --> AI
    UI --> Video
```

### Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | ![React](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB) ![Vite](https://img.shields.io/badge/Vite_8-646CFF?style=flat-square&logo=vite&logoColor=white) ![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white) ![React Router](https://img.shields.io/badge/React_Router_v7-CA4245?style=flat-square&logo=reactrouter&logoColor=white) |
| **Database & Auth** | ![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL_RLS-4169E1?style=flat-square&logo=postgresql&logoColor=white) |
| **AI & Clinical Tools** | ![Google Gemini](https://img.shields.io/badge/Google_Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white) ![Meta Llama](https://img.shields.io/badge/Llama_3.3_via_Groq-0467DF?style=flat-square&logo=meta&logoColor=white) ![Recharts](https://img.shields.io/badge/Recharts-22B5BF?style=flat-square) ![jsPDF](https://img.shields.io/badge/jsPDF_QR-DC2626?style=flat-square) |
| **Testing & Hosting** | ![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white) ![Vercel](https://img.shields.io/badge/Vercel_Functions-000000?style=flat-square&logo=vercel&logoColor=white) ![Firebase Hosting](https://img.shields.io/badge/Firebase_Hosting-FFCA28?style=flat-square&logo=firebase&logoColor=black) |

---

## 💼 SaaS Plans & Commercial Model

Built to **sell core clinic operations first** and upsell AI clinical drafting as a Pro tier (live toggleable in **Manager Settings**):

| Plan | Monthly Price | Included Capabilities |
| :--- | :--- | :--- |
| **Base — Clinic Core** | `1,490 EGP / mo` | Conflict-free Booking & Multi-Room Calendar, Billing & Doctor Commissions, WhatsApp Reminders, QR-Verified PDFs, Patient Portal, Waiting Room TV |
| **Pro — AI Clinical Suite** | `2,990 EGP / mo` | Everything in Base + **Doctor-Reviewed** Voice-to-SOAP Drafts, Pre-Visit AI Briefs, Vision AI Lab Drafts, AI Drug-Interaction Guard |
| **Enterprise — Multi-Branch** | `Custom` | Dedicated PostgreSQL Isolation (RLS), Point-in-Time Recovery (PITR) Backups, Multi-Branch Analytics, Custom Domain & SLA |

---

## 🚀 Getting Started

### Prerequisites
* [Node.js 20+](https://nodejs.org/) & `npm`
* A free [Supabase](https://supabase.com/) project (PostgreSQL + Auth + Realtime)
* Optional: [Google AI Studio](https://aistudio.google.com/) (`GEMINI_API_KEY`) or [Groq](https://console.groq.com/) (`GROQ_API_KEY`) for Pro AI Drafts

### Installation & Local Setup

```bash
# 1. Clone the repository
git clone https://github.com/M-3la2/NMU-Clinic.git
cd NMU-Clinic/react-app

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Edit .env with your Supabase URL & Publishable Key

# 4. Apply PostgreSQL multi-tenant schema
# Run ../supabase/schema.sql in your Supabase SQL Editor

# 5. Start the development server
npm run dev
```

### Verification Commands

```bash
npm test        # Runs Vitest unit tests (slot-conflict engine, SOAP templates, WhatsApp helper)
npm run build   # Builds code-split production bundle into dist/
```

### Environment Variables

| Variable | Description | Default | Required |
| :--- | :--- | :--- | :---: |
| `VITE_SUPABASE_URL` | Your Supabase project REST API URL | — | ✅ |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase Publishable (`sb_publishable_...`) or Anon key | — | ✅ |
| `VITE_AI_PROXY_URL` | Serverless AI proxy endpoint (recommended: `/api/ai`) | — | Optional |
| `GEMINI_API_KEY` | Server-side Gemini key for `react-app/api/ai.js` | — | Pro AI |
| `GROQ_API_KEY` | Server-side Groq/Llama 3.3 key for `react-app/api/ai.js` | — | Pro AI |

---

## 📂 Project Structure

```text
NMU-Clinic/
├── design-system/nmu-clinic/          # Design tokens (MASTER.md, tokens.json, tokens.css)
├── docs/
│   └── MULTI_TENANCY_MIGRATION.md     # PostgreSQL RLS, PITR backups & commercial runbook
├── supabase/
│   └── schema.sql                     # Multi-tenant PostgreSQL schema, indexes & RLS policies
└── react-app/
    ├── api/ai.js                      # Vercel serverless AI proxy (keeps AI keys server-side)
    ├── public/                        # PWA manifest.webmanifest, Service Worker, icons & OG image
    └── src/
        ├── components/                # Sidebar, TopHeader (Ctrl+K), AIDraftBanner, TelehealthModal, UI Kit
        ├── contexts/                  # AuthContext (Supabase Auth) & LanguageContext (AR RTL / EN LTR)
        ├── layouts/                   # Doctor, Manager, Patient & Receptionist Shells
        ├── pages/                     # Code-split role pages + LandingPage + WaitingRoomDisplay
        ├── services/                  # supabaseDb.js (PostgreSQL + Realtime), tenantConfig.js, AI router
        ├── utils/                     # Slot-conflict engine, SOAP templates, QR PDF, WhatsApp, Vitest suite
        └── supabase.js                # Supabase client initialization
```

---

## 📡 Core Modules & API Reference

| Module / Endpoint | Type | Description |
| :--- | :--- | :--- |
| `POST /api/ai` | Serverless Function | Proxies Gemini & Llama 3.3 requests server-side so API keys never leak to the browser |
| `public.clinics` | PostgreSQL Table (RLS) | Tenant registry storing clinic branding, `plan_tier` (`base`/`pro`), and `ai_provider` |
| `public.appointments` | PostgreSQL + Realtime | Encounter lifecycle with atomic `uq_doctor_slot` conflict guard & clinician attestation fields |
| `public.invoices` | PostgreSQL Table (RLS) | Financial ledger tracking EGP amounts, doctor commissions, and payment methods |
| `public.lab_reports` | PostgreSQL Table (RLS) | Persistent diagnostic & radiology vault with clinician-reviewed AI draft summaries |
| `public.audit_logs` | PostgreSQL Table (RLS) | Append-only tenant-scoped security and clinical audit trail |
| `src/utils/clinicalTemplates.js` | Core Utility | Slot-conflict detection (`findBookingConflict`), 30-min slot generator, and SOAP templates |
| `src/utils/pdfGenerator.js` | Core Utility | Branded A4 QR-verified PDF generator for prescriptions and payment receipts |

---

## 🗺️ Roadmap

- [x] Bilingual Arabic (RTL) & English (LTR) clinical workspace with Dark/Light themes
- [x] Full migration to Supabase PostgreSQL with strict `clinic_id` Row-Level Security
- [x] CareSync-inspired Clinical Command Center UI & 10-section unified navigation
- [x] AI Liability Guardrails (Doctor-Reviewed Draft banners + Physician Attestation sign-off)
- [x] Tiered Base vs. Pro SaaS packaging with live feature gating
- [ ] Automated Stripe / Paymob recurring subscription billing webhooks
- [ ] Official WhatsApp Cloud API automated reminder cron (24h & 2h before visits)
- [ ] HL7 / FHIR lab integration for direct diagnostic center syncing

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!
1. Fork the repository and create your feature branch (`git checkout -b feat/amazing-feature`).
2. Run `cd react-app && npm test && npm run build` to verify zero regressions.
3. Commit your changes and open a Pull Request.

---

## 📄 License

Distributed under the **MIT License**. See the repository for more details.

---

<div align="center">

**Built with care for modern healthcare teams by [Mohamed Alaa El-Din](https://github.com/M-3la2)**

[![GitHub](https://img.shields.io/badge/GitHub-M--3la2-181717?style=for-the-badge&logo=github)](https://github.com/M-3la2)
[![Live Demo](https://img.shields.io/badge/Live_Platform-NMU_Clinic-2E7EB8?style=for-the-badge&logo=googlechrome&logoColor=white)](https://nmu-clinic-pro-2026.web.app)

</div>
