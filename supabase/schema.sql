-- =============================================================================
-- NMU Clinic — Multi-Tenant PostgreSQL / Supabase Production Schema
-- Strict per-clinic isolation via Row-Level Security (RLS)
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. Clinics (Tenants)
create table if not exists public.clinics (
    id uuid primary key default gen_random_uuid(),
    slug text unique not null,
    name text not null,
    branch_name text not null default 'Main Branch - Clinic A',
    plan_tier text not null default 'base' check (plan_tier in ('base', 'pro', 'enterprise')),
    subscription_status text not null default 'active' check (subscription_status in ('trialing', 'active', 'past_due', 'cancelled')),
    emergency_phone text default '19000',
    auto_confirm boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 2. Staff & User Profiles (linked to auth.users)
create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    clinic_id uuid not null references public.clinics(id) on delete restrict,
    role text not null check (role in ('manager', 'doctor', 'receptionist', 'patient')),
    full_name text not null,
    email text not null,
    phone text,
    specialization text,
    commission_rate numeric(5,2) not null default 30.00,
    allergies text,
    chronic_conditions text,
    birth_date date,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_clinic_role on public.profiles (clinic_id, role);

-- Helper: resolve authenticated user's clinic_id safely inside RLS policies
create or replace function public.current_user_clinic_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
    select clinic_id from public.profiles where id = auth.uid() limit 1;
$$;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
    select role from public.profiles where id = auth.uid() limit 1;
$$;

-- 3. Appointments & Clinical Encounters
create table if not exists public.appointments (
    id uuid primary key default gen_random_uuid(),
    clinic_id uuid not null references public.clinics(id) on delete restrict,
    patient_id uuid not null references public.profiles(id) on delete restrict,
    doctor_id uuid not null references public.profiles(id) on delete restrict,
    visit_date date not null,
    visit_time text not null,
    room_name text default 'Room 101',
    visit_mode text not null default 'in_person' check (visit_mode in ('in_person', 'telehealth')),
    visit_type text not null default 'General Consultation',
    status text not null default 'pending' check (status in ('pending', 'confirmed', 'in-progress', 'completed', 'cancelled')),
    arrived boolean not null default false,
    intake jsonb default '{}'::jsonb,
    vitals jsonb default '{}'::jsonb,
    doctor_notes text,
    ai_draft_used boolean not null default false,
    clinician_verified boolean not null default false,
    clinician_verified_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_appointments_clinic_date on public.appointments (clinic_id, visit_date);
create index if not exists idx_appointments_clinic_doctor on public.appointments (clinic_id, doctor_id, visit_date);
create index if not exists idx_appointments_clinic_patient on public.appointments (clinic_id, patient_id);

-- Prevent double-booking the same doctor at the same date & time (unless cancelled)
create unique index if not exists uq_doctor_slot
    on public.appointments (clinic_id, doctor_id, visit_date, visit_time)
    where status <> 'cancelled';

-- 4. Prescriptions (Normalized line items + QR verification token)
create table if not exists public.prescriptions (
    id uuid primary key default gen_random_uuid(),
    clinic_id uuid not null references public.clinics(id) on delete restrict,
    appointment_id uuid not null references public.appointments(id) on delete cascade,
    patient_id uuid not null references public.profiles(id) on delete restrict,
    doctor_id uuid not null references public.profiles(id) on delete restrict,
    medications jsonb not null default '[]'::jsonb,
    verification_code text unique not null default encode(gen_random_bytes(8), 'hex'),
    clinician_signed boolean not null default true,
    created_at timestamptz not null default now()
);

create index if not exists idx_prescriptions_clinic_patient on public.prescriptions (clinic_id, patient_id);

-- 5. Invoices & Billing (ACID-compliant financial ledger)
create table if not exists public.invoices (
    id uuid primary key default gen_random_uuid(),
    clinic_id uuid not null references public.clinics(id) on delete restrict,
    appointment_id uuid references public.appointments(id) on delete set null,
    patient_id uuid not null references public.profiles(id) on delete restrict,
    doctor_id uuid references public.profiles(id) on delete set null,
    service text not null,
    amount_egp numeric(12,2) not null check (amount_egp >= 0),
    doctor_commission_egp numeric(12,2) not null default 0 check (doctor_commission_egp >= 0),
    status text not null default 'pending' check (status in ('pending', 'paid', 'refunded', 'void')),
    payment_method text check (payment_method in ('cash', 'card', 'wallet', 'insurance')),
    billed_date date not null default current_date,
    paid_at timestamptz,
    created_at timestamptz not null default now()
);

create index if not exists idx_invoices_clinic_date on public.invoices (clinic_id, billed_date);
create index if not exists idx_invoices_clinic_status on public.invoices (clinic_id, status);

-- 6. Lab & Radiology Vault
create table if not exists public.lab_reports (
    id uuid primary key default gen_random_uuid(),
    clinic_id uuid not null references public.clinics(id) on delete restrict,
    patient_id uuid not null references public.profiles(id) on delete restrict,
    uploaded_by uuid references public.profiles(id) on delete set null,
    category text not null default 'labs',
    title text not null,
    file_url text,
    ai_draft_summary text,
    clinician_reviewed boolean not null default false,
    report_date date not null default current_date,
    created_at timestamptz not null default now()
);

create index if not exists idx_lab_reports_clinic_patient on public.lab_reports (clinic_id, patient_id);

-- 7. Immutable Security & Clinical Audit Log
create table if not exists public.audit_logs (
    id uuid primary key default gen_random_uuid(),
    clinic_id uuid not null references public.clinics(id) on delete restrict,
    actor_id uuid references public.profiles(id) on delete set null,
    action text not null,
    target_table text,
    target_id uuid,
    metadata jsonb default '{}'::jsonb,
    created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_clinic_created on public.audit_logs (clinic_id, created_at desc);

-- =============================================================================
-- Row-Level Security (RLS) — Strict Tenant Isolation
-- =============================================================================

alter table public.clinics enable row level security;
alter table public.profiles enable row level security;
alter table public.appointments enable row level security;
alter table public.prescriptions enable row level security;
alter table public.invoices enable row level security;
alter table public.lab_reports enable row level security;
alter table public.audit_logs enable row level security;

-- Clinics: users can only view their own clinic; only managers can update clinic settings
create policy "clinics_select_own" on public.clinics
    for select using (id = public.current_user_clinic_id());

create policy "clinics_update_manager" on public.clinics
    for update using (id = public.current_user_clinic_id() and public.current_user_role() = 'manager');

-- Profiles: isolated to same clinic_id
create policy "profiles_select_same_clinic" on public.profiles
    for select using (clinic_id = public.current_user_clinic_id());

create policy "profiles_update_self_or_manager" on public.profiles
    for update using (
        clinic_id = public.current_user_clinic_id()
        and (id = auth.uid() or public.current_user_role() = 'manager')
    );

-- Appointments: isolated by clinic_id; patients only see their own
create policy "appointments_select_tenant" on public.appointments
    for select using (
        clinic_id = public.current_user_clinic_id()
        and (public.current_user_role() <> 'patient' or patient_id = auth.uid())
    );

create policy "appointments_write_tenant" on public.appointments
    for all using (clinic_id = public.current_user_clinic_id())
    with check (clinic_id = public.current_user_clinic_id());

-- Prescriptions: isolated by clinic_id; only doctors/managers can insert
create policy "prescriptions_select_tenant" on public.prescriptions
    for select using (
        clinic_id = public.current_user_clinic_id()
        and (public.current_user_role() <> 'patient' or patient_id = auth.uid())
    );

create policy "prescriptions_insert_clinician" on public.prescriptions
    for insert with check (
        clinic_id = public.current_user_clinic_id()
        and public.current_user_role() in ('doctor', 'manager')
    );

-- Invoices: isolated by clinic_id; patients only see their own; receptionists/managers/doctors can bill
create policy "invoices_select_tenant" on public.invoices
    for select using (
        clinic_id = public.current_user_clinic_id()
        and (public.current_user_role() <> 'patient' or patient_id = auth.uid())
    );

create policy "invoices_write_staff" on public.invoices
    for all using (
        clinic_id = public.current_user_clinic_id()
        and public.current_user_role() in ('manager', 'doctor', 'receptionist')
    )
    with check (clinic_id = public.current_user_clinic_id());

-- Lab Reports: isolated by clinic_id
create policy "lab_reports_select_tenant" on public.lab_reports
    for select using (
        clinic_id = public.current_user_clinic_id()
        and (public.current_user_role() <> 'patient' or patient_id = auth.uid())
    );

create policy "lab_reports_insert_tenant" on public.lab_reports
    for insert with check (clinic_id = public.current_user_clinic_id());

-- Audit Logs: append-only for authenticated tenant users; readable only by clinic managers
create policy "audit_logs_insert_tenant" on public.audit_logs
    for insert with check (clinic_id = public.current_user_clinic_id());

create policy "audit_logs_select_manager" on public.audit_logs
    for select using (
        clinic_id = public.current_user_clinic_id()
        and public.current_user_role() = 'manager'
    );
