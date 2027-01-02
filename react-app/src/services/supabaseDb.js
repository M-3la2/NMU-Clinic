import { supabase } from '../supabase';

// Cached tenant clinic_id for the active authenticated user
let cachedClinicId = null;

export function setActiveClinicId(id) {
    cachedClinicId = id || null;
}

export async function getActiveClinicId() {
    if (cachedClinicId) return cachedClinicId;
    if (!supabase) return null;

    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user?.id) {
        const { data } = await supabase
            .from('profiles')
            .select('clinic_id')
            .eq('id', session.user.id)
            .maybeSingle();
        if (data?.clinic_id) {
            cachedClinicId = data.clinic_id;
            return cachedClinicId;
        }
    }
    return null;
}

// --- Row Mappers (PostgreSQL snake_case <-> App camelCase) ---

const mapProfileFromDb = (r) => ({
    id: r.id,
    clinicId: r.clinic_id,
    role: r.role,
    fullName: r.full_name,
    email: r.email,
    phone: r.phone || '',
    specialization: r.specialization || '',
    commissionRate: Number(r.commission_rate ?? 30),
    allergies: r.allergies || '',
    chronicConditions: r.chronic_conditions || '',
    birthDate: r.birth_date || '',
    address: r.address || '',
    bio: r.bio || '',
    gender: r.gender || '',
    createdAt: r.created_at,
});

const mapProfileToDb = (d, clinicId) => {
    const out = {};
    if (clinicId) out.clinic_id = clinicId;
    if (d.id) out.id = d.id;
    if (d.role !== undefined) out.role = d.role;
    if (d.fullName !== undefined) out.full_name = d.fullName;
    if (d.email !== undefined) out.email = d.email;
    if (d.phone !== undefined) out.phone = d.phone;
    if (d.specialization !== undefined) out.specialization = d.specialization;
    if (d.commissionRate !== undefined) out.commission_rate = Number(d.commissionRate);
    if (d.allergies !== undefined) out.allergies = d.allergies;
    if (d.chronicConditions !== undefined) out.chronic_conditions = d.chronicConditions;
    if (d.birthDate !== undefined) out.birth_date = d.birthDate || null;
    if (d.address !== undefined) out.address = d.address;
    if (d.bio !== undefined) out.bio = d.bio;
    if (d.gender !== undefined) out.gender = d.gender;
    return out;
};

const mapApptFromDb = (r) => ({
    id: r.id,
    clinicId: r.clinic_id,
    patientId: r.patient_id,
    patientName: r.patient_name || '',
    doctorId: r.doctor_id,
    doctorName: r.doctor_name || '',
    date: r.visit_date,
    time: r.visit_time,
    roomName: r.room_name || '101',
    roomId: r.visit_mode === 'telehealth' ? 'telehealth' : (r.room_name || '101'),
    visitMode: r.visit_mode || 'in_person',
    type: r.visit_type || 'General Consultation',
    status: r.status || 'pending',
    arrived: Boolean(r.arrived),
    intake: r.intake || null,
    vitals: r.vitals || null,
    doctorNotes: r.doctor_notes || '',
    prescriptions: Array.isArray(r.prescriptions) ? r.prescriptions : [],
    labRequests: r.lab_requests || '',
    allergies: r.allergies || '',
    aiDraftUsed: Boolean(r.ai_draft_used),
    clinicianVerified: Boolean(r.clinician_verified),
    clinicianVerifiedAt: r.clinician_verified_at || null,
    createdAt: r.created_at,
});

const mapApptToDb = (d, clinicId) => {
    const out = {};
    if (clinicId) out.clinic_id = clinicId;
    if (d.patientId !== undefined) out.patient_id = d.patientId;
    if (d.patientName !== undefined) out.patient_name = d.patientName;
    if (d.doctorId !== undefined) out.doctor_id = d.doctorId;
    if (d.doctorName !== undefined) out.doctor_name = d.doctorName;
    if (d.date !== undefined) out.visit_date = d.date;
    if (d.time !== undefined) out.visit_time = d.time;
    if (d.roomName !== undefined) out.room_name = d.roomName;
    if (d.roomId !== undefined && d.roomName === undefined) out.room_name = d.roomId;
    if (d.visitMode !== undefined) out.visit_mode = d.visitMode === 'telehealth' ? 'telehealth' : 'in_person';
    if (d.type !== undefined) out.visit_type = d.type;
    if (d.status !== undefined) out.status = d.status;
    if (d.arrived !== undefined) out.arrived = Boolean(d.arrived);
    if (d.intake !== undefined) out.intake = d.intake;
    if (d.vitals !== undefined) out.vitals = d.vitals;
    if (d.doctorNotes !== undefined) out.doctor_notes = d.doctorNotes;
    if (d.prescriptions !== undefined) out.prescriptions = d.prescriptions;
    if (d.labRequests !== undefined) out.lab_requests = d.labRequests;
    if (d.allergies !== undefined) out.allergies = d.allergies;
    if (d.aiDraftUsed !== undefined) out.ai_draft_used = Boolean(d.aiDraftUsed);
    if (d.clinicianVerified !== undefined) out.clinician_verified = Boolean(d.clinicianVerified);
    if (d.clinicianVerifiedAt !== undefined) out.clinician_verified_at = d.clinicianVerifiedAt;
    return out;
};

const mapInvoiceFromDb = (r) => ({
    id: r.id,
    clinicId: r.clinic_id,
    appointmentId: r.appointment_id,
    patientId: r.patient_id,
    patientName: r.patient_name || '',
    doctorId: r.doctor_id,
    doctorName: r.doctor_name || '',
    service: r.service || 'Consultation',
    amount: Number(r.amount_egp || 0),
    doctorCommission: Number(r.doctor_commission_egp || 0),
    status: r.status || 'pending',
    paymentMethod: r.payment_method || null,
    paymentReference: r.payment_reference || '',
    verificationStatus: r.verification_status || (r.status === 'paid' ? 'verified' : 'unpaid'),
    collectedByName: r.collected_by_name || '',
    date: r.billed_date,
    paidAt: r.paid_at,
    createdAt: r.created_at,
});

const mapInvoiceToDb = (d, clinicId) => {
    const out = {};
    if (clinicId) out.clinic_id = clinicId;
    if (d.appointmentId !== undefined) out.appointment_id = d.appointmentId;
    if (d.patientId !== undefined) out.patient_id = d.patientId;
    if (d.patientName !== undefined) out.patient_name = d.patientName;
    if (d.doctorId !== undefined) out.doctor_id = d.doctorId;
    if (d.doctorName !== undefined) out.doctor_name = d.doctorName;
    if (d.service !== undefined) out.service = d.service;
    if (d.amount !== undefined) out.amount_egp = Number(d.amount || 0);
    if (d.doctorCommission !== undefined) out.doctor_commission_egp = Number(d.doctorCommission || 0);
    if (d.status !== undefined) out.status = d.status;
    if (d.paymentMethod !== undefined) out.payment_method = d.paymentMethod;
    if (d.paymentReference !== undefined) out.payment_reference = d.paymentReference;
    if (d.verificationStatus !== undefined) out.verification_status = d.verificationStatus;
    if (d.collectedByName !== undefined) out.collected_by_name = d.collectedByName;
    if (d.date !== undefined) out.billed_date = d.date;
    if (d.paidAt !== undefined) out.paid_at = d.paidAt;
    return out;
};

const mapHealthMetricFromDb = (r) => ({
    id: r.id,
    patientId: r.patient_id,
    bp: r.bp || '',
    pulse: r.pulse || '',
    sugar: r.sugar || '',
    temp: r.temp || '',
    spo2: r.spo2 || '98%',
    weight: r.weight || '',
    age: r.age || null,
    source: r.source || 'manual',
    date: r.recorded_at,
});

const mapHealthMetricToDb = (d, clinicId, patientId) => ({
    clinic_id: clinicId,
    patient_id: patientId || d.patientId,
    bp: d.bp || null,
    pulse: d.pulse || null,
    sugar: d.sugar || null,
    temp: d.temp || null,
    spo2: d.spo2 || '98%',
    weight: d.weight || null,
    age: d.age ? Number(d.age) : null,
    source: d.source || 'manual',
    recorded_at: d.date || new Date().toISOString(),
});

const mapLabFromDb = (r) => ({
    id: r.id,
    patientId: r.patient_id,
    uploadedBy: r.uploaded_by,
    doctorName: r.doctor_name || '',
    category: r.category || 'labs',
    title: r.title || '',
    fileUrl: r.file_url || '',
    imageData: r.file_url || '',
    aiSummary: r.ai_draft_summary || '',
    notes: r.notes || r.ai_draft_summary || '',
    clinicianReviewed: Boolean(r.clinician_reviewed),
    date: r.report_date,
    createdAt: r.created_at,
});

const mapLabToDb = (d, clinicId, patientId) => ({
    clinic_id: clinicId,
    patient_id: patientId || d.patientId,
    uploaded_by: d.uploadedBy || null,
    doctor_name: d.doctorName || d.orderedBy || '',
    category: d.category || 'labs',
    title: d.title || 'Lab Report',
    file_url: d.fileUrl || d.imageData || null,
    ai_draft_summary: d.aiSummary || d.notes || null,
    notes: d.notes || null,
    clinician_reviewed: Boolean(d.clinicianReviewed),
    report_date: d.date || new Date().toISOString().split('T')[0],
});

const mapProductFromDb = (r) => ({
    id: r.id,
    name: r.name,
    category: r.category || 'Medication',
    quantity: Number(r.quantity || 0),
    price: Number(r.price_egp || 0),
    minStock: Number(r.min_stock || 10),
    sku: r.sku || '',
    createdAt: r.created_at,
});

const mapProductToDb = (d, clinicId) => {
    const out = {};
    if (clinicId) out.clinic_id = clinicId;
    if (d.name !== undefined) out.name = d.name;
    if (d.category !== undefined) out.category = d.category;
    if (d.quantity !== undefined) out.quantity = Number(d.quantity || 0);
    if (d.price !== undefined) out.price_egp = Number(d.price || 0);
    if (d.minStock !== undefined) out.min_stock = Number(d.minStock || 10);
    if (d.sku !== undefined) out.sku = d.sku;
    return out;
};

const mapOrderFromDb = (r) => ({
    id: r.id,
    patientId: r.patient_id,
    patientName: r.patient_name || '',
    prescriptionId: r.prescription_id || '',
    address: r.address || '',
    phone: r.phone || '',
    medications: Array.isArray(r.medications) ? r.medications : [],
    status: r.status || 'pending',
    date: r.order_date,
    createdAt: r.created_at,
});

const mapOrderToDb = (d, clinicId) => {
    const out = {};
    if (clinicId) out.clinic_id = clinicId;
    if (d.id) out.id = d.id;
    if (d.patientId !== undefined) out.patient_id = d.patientId;
    if (d.patientName !== undefined) out.patient_name = d.patientName;
    if (d.prescriptionId !== undefined) out.prescription_id = d.prescriptionId;
    if (d.address !== undefined) out.address = d.address;
    if (d.phone !== undefined) out.phone = d.phone;
    if (d.medications !== undefined) out.medications = d.medications;
    if (d.status !== undefined) out.status = d.status;
    if (d.date !== undefined) out.order_date = d.date;
    return out;
};

const mapRefillFromDb = (r) => ({
    id: r.id,
    prescriptionId: r.prescription_id,
    patientId: r.patient_id,
    patientName: r.patient_name || '',
    doctorId: r.doctor_id,
    doctorName: r.doctor_name || '',
    medications: Array.isArray(r.medications) ? r.medications : [],
    status: r.status || 'pending',
    decidedAt: r.decided_at,
    createdAt: r.created_at,
});

const mapRefillToDb = (d, clinicId) => {
    const out = {};
    if (clinicId) out.clinic_id = clinicId;
    if (d.prescriptionId !== undefined) out.prescription_id = d.prescriptionId;
    if (d.patientId !== undefined) out.patient_id = d.patientId;
    if (d.patientName !== undefined) out.patient_name = d.patientName;
    if (d.doctorId !== undefined) out.doctor_id = d.doctorId || null;
    if (d.doctorName !== undefined) out.doctor_name = d.doctorName;
    if (d.medications !== undefined) out.medications = d.medications;
    if (d.status !== undefined) out.status = d.status;
    if (d.decidedAt !== undefined) out.decided_at = d.decidedAt;
    return out;
};

const mapNotifFromDb = (r) => ({
    id: r.id,
    userId: r.user_id,
    title: r.title,
    message: r.message,
    type: r.type || 'general',
    isRead: Boolean(r.is_read),
    date: r.created_at,
});

const mapNotifToDb = (d, clinicId) => {
    const out = {};
    if (clinicId) out.clinic_id = clinicId;
    if (d.userId !== undefined) out.user_id = String(d.userId);
    if (d.title !== undefined) out.title = d.title;
    if (d.message !== undefined) out.message = d.message;
    if (d.type !== undefined) out.type = d.type;
    if (d.isRead !== undefined) out.is_read = Boolean(d.isRead);
    return out;
};

const mapMessageFromDb = (r) => ({
    id: r.id,
    threadId: r.thread_id,
    senderId: r.sender_id,
    senderName: r.sender_name || '',
    senderRole: r.sender_role || '',
    recipientId: r.recipient_id,
    text: r.body,
    body: r.body,
    timestamp: r.created_at,
    createdAt: r.created_at,
});

const mapMessageToDb = (d, clinicId, threadId) => ({
    clinic_id: clinicId,
    thread_id: threadId || d.threadId || 'general',
    sender_id: d.senderId || null,
    sender_name: d.senderName || '',
    sender_role: d.senderRole || '',
    recipient_id: d.recipientId || null,
    body: d.text || d.body || '',
});

const mapBlockFromDb = (r) => ({
    id: r.id,
    doctorId: r.doctor_id || '',
    doctorName: r.doctor_name || '',
    roomName: r.room_name || '',
    date: r.block_date,
    startTime: r.start_time || '',
    endTime: r.end_time || '',
    reason: r.reason || '',
    createdAt: r.created_at,
});

const mapBlockToDb = (d, clinicId) => ({
    clinic_id: clinicId,
    doctor_id: d.doctorId || null,
    doctor_name: d.doctorName || null,
    room_name: d.roomName || d.roomId || null,
    block_date: d.date,
    start_time: d.startTime || null,
    end_time: d.endTime || null,
    reason: d.reason || '',
});

const mapAuditFromDb = (r) => ({
    id: r.id,
    action: r.action,
    target: r.target_table || '',
    actorId: r.actor_id,
    actorName: r.metadata?.actorName || 'System',
    actorRole: r.metadata?.actorRole || '',
    details: r.metadata?.details || '',
    timestamp: r.created_at,
});

const mapAuditToDb = (d, clinicId) => ({
    clinic_id: clinicId,
    actor_id: d.actorId || null,
    action: d.action || 'event',
    target_table: d.target || '',
    metadata: {
        actorName: d.actorName || 'System',
        actorRole: d.actorRole || '',
        details: d.details || '',
    },
});

const mapWhatsappLogFromDb = (r) => ({
    id: r.id,
    appointmentId: r.appointment_id,
    patientName: r.patient_name,
    phone: r.phone,
    provider: r.provider,
    windowType: r.window_type,
    status: r.status,
    providerMessageId: r.provider_message_id || '',
    errorMessage: r.error_message || '',
    sentAt: r.sent_at,
});

const mapWhatsappLogToDb = (d, clinicId) => ({
    clinic_id: clinicId,
    appointment_id: d.appointmentId || null,
    patient_name: d.patientName || 'Patient',
    phone: d.phone || '',
    provider: d.provider || 'dry_run',
    window_type: d.windowType || 'manual',
    status: d.status || 'dry_run',
    provider_message_id: d.providerMessageId || null,
    error_message: d.errorMessage || null,
});

const mapShiftClosureFromDb = (r) => ({
    id: r.id,
    cashierId: r.cashier_id,
    cashierName: r.cashier_name,
    shiftDate: r.shift_date,
    expectedCash: Number(r.expected_cash_egp || 0),
    actualCash: Number(r.actual_cash_egp || 0),
    cashVariance: Number(r.cash_variance_egp || 0),
    instapayTotal: Number(r.instapay_total_egp || 0),
    fawryTotal: Number(r.fawry_total_egp || 0),
    cardTotal: Number(r.card_total_egp || 0),
    grandTotal: Number(r.grand_total_egp || 0),
    pendingVerificationsCount: Number(r.pending_verifications_count || 0),
    notes: r.notes || '',
    closedAt: r.closed_at,
});

const mapShiftClosureToDb = (d, clinicId) => ({
    clinic_id: clinicId,
    cashier_id: d.cashierId || null,
    cashier_name: d.cashierName || 'Receptionist',
    shift_date: d.shiftDate || new Date().toISOString().split('T')[0],
    expected_cash_egp: Number(d.expectedCash || 0),
    actual_cash_egp: Number(d.actualCash || 0),
    cash_variance_egp: Number(d.cashVariance || 0),
    instapay_total_egp: Number(d.instapayTotal || 0),
    fawry_total_egp: Number(d.fawryTotal || 0),
    card_total_egp: Number(d.cardTotal || 0),
    grand_total_egp: Number(d.grandTotal || 0),
    pending_verifications_count: Number(d.pendingVerificationsCount || 0),
    notes: d.notes || '',
});

const TABLE_MAP = {
    users: { table: 'profiles', fromDb: mapProfileFromDb, toDb: mapProfileToDb },
    appointments: { table: 'appointments', fromDb: mapApptFromDb, toDb: mapApptToDb },
    invoices: { table: 'invoices', fromDb: mapInvoiceFromDb, toDb: mapInvoiceToDb },
    products: { table: 'products', fromDb: mapProductFromDb, toDb: mapProductToDb },
    pharmacyOrders: { table: 'pharmacy_orders', fromDb: mapOrderFromDb, toDb: mapOrderToDb },
    refillRequests: { table: 'refill_requests', fromDb: mapRefillFromDb, toDb: mapRefillToDb },
    notifications: { table: 'notifications', fromDb: mapNotifFromDb, toDb: mapNotifToDb },
    scheduleBlocks: { table: 'schedule_blocks', fromDb: mapBlockFromDb, toDb: mapBlockToDb },
    auditLogs: { table: 'audit_logs', fromDb: mapAuditFromDb, toDb: mapAuditToDb },
    whatsappLogs: { table: 'whatsapp_logs', fromDb: mapWhatsappLogFromDb, toDb: mapWhatsappLogToDb },
    shiftClosures: { table: 'shift_closures', fromDb: mapShiftClosureFromDb, toDb: mapShiftClosureToDb },
};

// Snapshot wrapper compatible with existing Firebase-style consumers
function makeSnapshot(data, key = null) {
    const existsFlag = data !== null && data !== undefined && (typeof data !== 'object' || Object.keys(data).length > 0);
    return {
        key,
        exists: () => existsFlag,
        val: () => data,
        forEach: (cb) => {
            if (!data || typeof data !== 'object') return;
            for (const [k, v] of Object.entries(data)) {
                cb(makeSnapshot(v, k));
            }
        },
    };
}

function parsePath(rawPath) {
    const clean = String(rawPath || '').replace(/^\/+|\/+$/g, '');
    return clean ? clean.split('/') : [];
}

function rowsToMap(rows, mapper) {
    const map = {};
    (rows || []).forEach((r) => {
        const item = mapper(r);
        map[item.id] = item;
    });
    return map;
}

// --- Public API (Drop-in replacement for firebase/database backed by Supabase PostgreSQL) ---

export const db = { __provider: 'supabase' };

export function ref(_db, path = '') {
    const parts = parsePath(path);
    return {
        path: parts.join('/'),
        parts,
        key: parts[parts.length - 1] || null,
    };
}

export async function get(dbRef) {
    if (!supabase) return makeSnapshot(null);
    const [root, second, third] = dbRef.parts;

    try {
        // Settings mapped directly to public.clinics row
        if (root === 'settings') {
            const clinicId = await getActiveClinicId();
            if (!clinicId) return makeSnapshot(null);
            const { data } = await supabase.from('clinics').select('*').eq('id', clinicId).maybeSingle();
            if (!data) return makeSnapshot(null);
            const settingsObj = {
                clinicName: data.name,
                branchName: data.branch_name,
                emergencyPhone: data.emergency_phone || '19000',
                autoConfirm: Boolean(data.auto_confirm),
                planTier: data.plan_tier || 'pro',
                whatsappEnabled: Boolean(data.whatsapp_enabled),
                whatsappProvider: data.whatsapp_provider || 'meta_cloud',
                whatsappPhoneNumberId: data.whatsapp_phone_number_id || '',
                whatsappTemplateName: data.whatsapp_template_name || 'appointment_reminder_ar',
                instapayHandle: data.instapay_handle || 'nmuclinic@instapay',
                fawryMerchantCode: data.fawry_merchant_code || '78901',
                ai_config: { provider: data.ai_provider || 'gemini' },
            };
            if (second === 'planTier') return makeSnapshot(settingsObj.planTier, 'planTier');
            if (second === 'ai_config') return makeSnapshot(settingsObj.ai_config, 'ai_config');
            return makeSnapshot(settingsObj, 'settings');
        }

        // Nested by patientId: healthMetrics/{patientId}
        if (root === 'healthMetrics') {
            let query = supabase.from('health_metrics').select('*').order('recorded_at', { ascending: true });
            if (second) query = query.eq('patient_id', second);
            const { data } = await query;
            return makeSnapshot(rowsToMap(data, mapHealthMetricFromDb), second || root);
        }

        // Nested by patientId: labReports/{patientId}
        if (root === 'labReports') {
            let query = supabase.from('lab_reports').select('*').order('report_date', { ascending: false });
            if (second) query = query.eq('patient_id', second);
            const { data } = await query;
            if (!second) {
                const grouped = {};
                (data || []).forEach((r) => {
                    const m = mapLabFromDb(r);
                    if (!grouped[m.patientId]) grouped[m.patientId] = {};
                    grouped[m.patientId][m.id] = m;
                });
                return makeSnapshot(grouped, root);
            }
            return makeSnapshot(rowsToMap(data, mapLabFromDb), second);
        }

        // Nested by threadId: messages/{threadId}
        if (root === 'messages') {
            let query = supabase.from('messages').select('*').order('created_at', { ascending: true });
            if (second) query = query.eq('thread_id', second);
            const { data } = await query;
            if (!second) {
                const grouped = {};
                (data || []).forEach((r) => {
                    const m = mapMessageFromDb(r);
                    if (!grouped[m.threadId]) grouped[m.threadId] = {};
                    grouped[m.threadId][m.id] = m;
                });
                return makeSnapshot(grouped, root);
            }
            return makeSnapshot(rowsToMap(data, mapMessageFromDb), second);
        }

        // Standard top-level tables
        const cfg = TABLE_MAP[root];
        if (!cfg) return makeSnapshot(null);

        if (second) {
            const { data } = await supabase.from(cfg.table).select('*').eq('id', second).maybeSingle();
            if (!data) return makeSnapshot(null, second);
            const mapped = cfg.fromDb(data);
            if (third) return makeSnapshot(mapped[third] ?? null, third);
            return makeSnapshot(mapped, second);
        }

        const { data, error } = await supabase.from(cfg.table).select('*');
        // Fallback for anonymous Waiting Room TV (/display)
        if ((error || !data || data.length === 0) && root === 'appointments') {
            const { data: pubQueue } = await supabase.from('waiting_room_queue').select('*');
            if (pubQueue && pubQueue.length > 0) {
                return makeSnapshot(rowsToMap(pubQueue, mapApptFromDb), root);
            }
        }
        return makeSnapshot(rowsToMap(data, cfg.fromDb), root);
    } catch (err) {
        console.error('Supabase get error:', dbRef.path, err);
        return makeSnapshot(null);
    }
}

export async function set(dbRef, payload) {
    if (!supabase) return;
    const [root, second] = dbRef.parts;
    const clinicId = await getActiveClinicId();

    if (root === 'settings') {
        if (!clinicId) return;
        if (second === 'ai_config') {
            await supabase.from('clinics').update({ ai_provider: payload?.provider || 'gemini' }).eq('id', clinicId);
            return;
        }
        if (second === 'planTier') {
            await supabase.from('clinics').update({ plan_tier: payload }).eq('id', clinicId);
            return;
        }
        return update(dbRef, payload);
    }

    if (root === 'healthMetrics' && second) {
        const row = mapHealthMetricToDb(payload, clinicId, second);
        await supabase.from('health_metrics').insert(row);
        return;
    }

    if (root === 'labReports' && second) {
        const row = mapLabToDb(payload, clinicId, second);
        await supabase.from('lab_reports').insert(row);
        return;
    }

    if (root === 'messages' && second) {
        const row = mapMessageToDb(payload, clinicId, second);
        await supabase.from('messages').insert(row);
        return;
    }

    const cfg = TABLE_MAP[root];
    if (!cfg) return;

    const row = cfg.toDb(payload, clinicId);
    if (second) row.id = second;
    const { error } = await supabase.from(cfg.table).upsert(row, { onConflict: 'id' });
    if (error) throw error;
}

export async function update(dbRef, payload) {
    if (!supabase) return;
    const [root, second] = dbRef.parts;
    const clinicId = await getActiveClinicId();

    if (root === 'settings') {
        if (!clinicId) return;
        const patch = {};
        if (payload.clinicName !== undefined) patch.name = payload.clinicName;
        if (payload.emergencyPhone !== undefined) patch.emergency_phone = payload.emergencyPhone;
        if (payload.autoConfirm !== undefined) patch.auto_confirm = Boolean(payload.autoConfirm);
        if (payload.planTier !== undefined) patch.plan_tier = payload.planTier;
        if (payload.whatsappEnabled !== undefined) patch.whatsapp_enabled = Boolean(payload.whatsappEnabled);
        if (payload.whatsappProvider !== undefined) patch.whatsapp_provider = payload.whatsappProvider;
        if (payload.whatsappPhoneNumberId !== undefined) patch.whatsapp_phone_number_id = payload.whatsappPhoneNumberId;
        if (payload.whatsappTemplateName !== undefined) patch.whatsapp_template_name = payload.whatsappTemplateName;
        if (payload.instapayHandle !== undefined) patch.instapay_handle = payload.instapayHandle;
        if (payload.fawryMerchantCode !== undefined) patch.fawry_merchant_code = payload.fawryMerchantCode;
        if (payload.ai_config?.provider) patch.ai_provider = payload.ai_config.provider;
        if (Object.keys(patch).length > 0) {
            const { error } = await supabase.from('clinics').update(patch).eq('id', clinicId);
            if (error) throw error;
        }
        return;
    }

    const cfg = TABLE_MAP[root];
    if (!cfg || !second) return;

    const patch = cfg.toDb(payload, null);
    const { error } = await supabase.from(cfg.table).update(patch).eq('id', second);
    if (error) throw error;
}

export async function remove(dbRef) {
    if (!supabase) return;
    const [root, second, third] = dbRef.parts;

    if (root === 'labReports' && third) {
        await supabase.from('lab_reports').delete().eq('id', third);
        return;
    }

    const cfg = TABLE_MAP[root];
    if (!cfg || !second) return;
    const { error } = await supabase.from(cfg.table).delete().eq('id', second);
    if (error) throw error;
}

export function push(dbRef, payload) {
    const newId = crypto.randomUUID();
    const childRef = ref(db, `${dbRef.path}/${newId}`);

    if (payload === undefined) {
        return childRef;
    }

    const promise = (async () => {
        if (!supabase) return childRef;
        const [root, second] = dbRef.parts;
        const clinicId = await getActiveClinicId();

        if (root === 'healthMetrics') {
            await supabase.from('health_metrics').insert({ id: newId, ...mapHealthMetricToDb(payload, clinicId, second) });
            return childRef;
        }
        if (root === 'labReports') {
            await supabase.from('lab_reports').insert({ id: newId, ...mapLabToDb(payload, clinicId, second) });
            return childRef;
        }
        if (root === 'messages') {
            await supabase.from('messages').insert({ id: newId, ...mapMessageToDb(payload, clinicId, second) });
            return childRef;
        }

        const cfg = TABLE_MAP[root];
        if (!cfg) return childRef;

        const row = { id: newId, ...cfg.toDb(payload, clinicId) };
        const { error } = await supabase.from(cfg.table).insert(row);
        if (error) throw error;
        return childRef;
    })();

    promise.key = newId;
    return promise;
}

export function onValue(dbRef, callback) {
    let active = true;
    const fetchAndEmit = async () => {
        const snap = await get(dbRef);
        if (active) callback(snap);
    };

    fetchAndEmit();

    if (!supabase) return () => { active = false; };

    const [root] = dbRef.parts;
    const tableMap = {
        users: 'profiles',
        appointments: 'appointments',
        invoices: 'invoices',
        healthMetrics: 'health_metrics',
        labReports: 'lab_reports',
        products: 'products',
        pharmacyOrders: 'pharmacy_orders',
        refillRequests: 'refill_requests',
        notifications: 'notifications',
        messages: 'messages',
        scheduleBlocks: 'schedule_blocks',
        auditLogs: 'audit_logs',
        settings: 'clinics',
    };
    const pgTable = tableMap[root];
    if (!pgTable) return () => { active = false; };

    const channel = supabase
        .channel(`rt-${pgTable}-${Math.random().toString(36).slice(2, 8)}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: pgTable }, () => {
            fetchAndEmit();
        })
        .subscribe();

    return () => {
        active = false;
        supabase.removeChannel(channel);
    };
}
