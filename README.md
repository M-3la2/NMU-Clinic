# NMU Clinic — Clinical Management & EHR Platform

A modern, bilingual (**Arabic RTL / English LTR**) multi-role healthcare SaaS platform built with **React 19**, **Vite**, **Tailwind CSS v4**, **Firebase Auth & Realtime Database**, **Recharts**, and **AI Clinical Decision Support** (Google Gemini & Meta Llama 3.3).

**Live Demo:** https://nmu-clinic-pro-2026.web.app  
**Live Waiting Room TV Display:** https://nmu-clinic-pro-2026.web.app/display

---

## Core Portals & Capabilities

### 1. Manager Portal (`/manager/*`)
* **Executive Analytics Dashboard:** 7-day revenue area chart, appointment status breakdown, live invoice activity feed, global AI provider switcher (`Gemini` / `Llama 3.3`), and AI natural-language search.
* **Visual Multi-Doctor Calendar & OOO Blocks:** Day-view grid across doctors/rooms, patient check-in, one-click **WhatsApp Appointment Reminders**, and Out-of-Office / Room Maintenance blocks (`scheduleBlocks`) that immediately pause online booking.
* **Doctor Commission Payroll & Daily Reconciliation:** Configurable clinician revenue-share `%`, gross vs. doctor payout vs. clinic net breakdown, 14-day daily billing reconciliation, and one-click **UTF-8 CSV exports** (Excel-ready for Arabic & English).
* **Inventory & Pharmacy Orders:** Live stock tracking, low-stock alerts, AI drug profiles, and order fulfillment with automatic inventory deduction.
* **Security Audit Trail (`/manager/audit-log`):** Timestamped log of critical administrative and clinical actions with search and CSV export.

### 2. Doctor Portal (`/doctor/*`)
* **Consultation Workspace & SOAP Templates:** Specialty SOAP templates (General, Cardiology, Pediatrics, Diabetes & Chronic Care) + **Voice-to-SOAP** live speech dictation (Arabic & English).
* **Clinical Safety Guardrails:** Pinned red **Allergy & Chronic Conditions Banner**, **Pre-Visit Digital Intake Summary**, **Pre-Visit AI Patient Brief**, **AI Drug-Interaction Checker**, and Egyptian commercial drug alternatives.
* **Telehealth & Prescriptions:** Built-in **Telehealth Video Consultation Room** (`Jitsi Meet`), one-click **Prescription Refill Approvals**, and **QR-Verified Branded PDF Prescriptions**.
* **Persistent Lab & Radiology Vault (`/doctor/labs`):** Archive lab work and scans with automatic **Vision AI** extraction.
* **Secure Clinical Messaging (`/doctor/messages`):** Real-time in-portal patient follow-up chat.

### 3. Receptionist / Front Desk Portal (`/receptionist/*`)
* Scoped access to **Visual Schedule & Check-In**, **Patient Directory**, **Add User**, **WhatsApp Reminders**, and **Waiting Room TV (`/display`)**—isolated from financial reports, commissions, audit logs, and system settings.

### 4. Patient Portal (`/patient/*`)
* **Conflict-Free Online Booking & Digital Intake:** Visual calendar + real-time slot-conflict protection (doctor & room), In-Person or **Telehealth Video** visits, and a **Pre-Visit Digital Intake Form** syncing allergies and symptoms directly to the doctor.
* **Live Queue Position & Vitals Tracking:** Real-time queue position banner (`#X in line — Est. wait`), 7-day Pulse & Glucose trend chart, and active medications.
* **Online Invoice Checkout & QR Receipts:** Pay unpaid invoices (`Card`, `Wallet / InstaPay`, `Fawry`) and download **QR-Verified PDF Receipts**.
* **Smart Pharmacy, Lab Vault & Secure Messaging:** Order home delivery, request prescription refills, download QR PDF prescriptions, view lab reports, and message doctors in-app.
* **Installable PWA:** Supports Add-to-Home-Screen on iOS, Android, and desktop.

---

## Demo Accounts (Live Deployment)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Manager** | `admin@nmuclinic.com` | `NmuAdmin@2026` |
| **Doctor** | `doctor@nmuclinic.com` | `NmuDoctor@2026` |
| **Receptionist** | `reception@nmuclinic.com` | `NmuFront@2026` |
| **Patient** | `patient@nmuclinic.com` | `NmuPatient@2026` |

---

## Project Structure

```text
NMU-Clinic/
├── design-system/nmu-clinic/   # Master design system, W3C tokens.json & tokens.css
├── docs/                       # Role design documentation
└── react-app/
    ├── api/ai.js               # Vercel serverless AI proxy (keeps AI keys server-side)
    ├── public/                 # PWA manifest.webmanifest, sw.js, icons
    ├── src/
    │   ├── components/         # Accessible UI primitives, Modals, Telehealth, Sidebar
    │   ├── contexts/           # AuthContext (Firebase Auth) & LanguageContext (AR/EN)
    │   ├── layouts/            # Doctor, Manager, Patient, Receptionist App Shells
    │   ├── pages/              # Lazy-loaded role pages + WaitingRoomDisplay + LabVault + Messages
    │   ├── services/           # AI router (Gemini + Groq/Llama 3.3)
    │   └── utils/              # Slot-conflict engine, SOAP templates, QR PDF, WhatsApp, Audit Log + Vitest tests
    ├── database.rules.json     # Role-based Firebase Realtime Database Security Rules
    ├── firebase.json           # Firebase Hosting & Database configuration
    └── vercel.json             # Vercel SPA + /api/* serverless rewrites
```

---

## Local Setup & Commands

```bash
cd react-app
cp .env.example .env
# Fill in your Firebase keys in react-app/.env
npm install
npm run dev
```

### Testing & Production Build
```bash
cd react-app
npm test        # Runs Vitest unit test suite
npm run build   # Produces code-split production bundle in dist/
```

---

## Protecting AI Keys in Production

To keep `GEMINI_API_KEY` and `GROQ_API_KEY` completely off the browser bundle:
1. Deploy `react-app/` to **Vercel** (root directory: `react-app`).
2. Add `VITE_AI_PROXY_URL=/api/ai` along with your `VITE_FIREBASE_*` variables.
3. Add **`GEMINI_API_KEY`** and **`GROQ_API_KEY`** (without the `VITE_` prefix) as **Server Environment Variables** in Vercel. All AI requests automatically route through [react-app/api/ai.js](react-app/api/ai.js).
4. Alternatively, if deploying purely on Firebase Hosting, restrict your Gemini API key by **HTTP Referrer** (`https://nmu-clinic-pro-2026.web.app/*`) in Google Cloud Console.
