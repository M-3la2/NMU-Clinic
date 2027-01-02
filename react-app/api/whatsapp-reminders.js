// Vercel Serverless Function + Cron Job: Automated WhatsApp Appointment Reminders
// Supports Meta WhatsApp Cloud API & WATI with deduplication via PostgreSQL timestamps.
// Scheduled every 30 minutes via react-app/vercel.json ("*/30 * * * *").

function normalizeEgyptPhone(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('0') && digits.length === 11) return `20${digits.slice(1)}`;
    if (digits.startsWith('20')) return digits;
    return digits;
}

async function sendMetaWhatsApp({ phone, phoneNumberId, accessToken, templateName, params }) {
    const res = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: phone,
            type: 'template',
            template: {
                name: templateName || 'appointment_reminder_ar',
                language: { code: 'ar' },
                components: [
                    {
                        type: 'body',
                        parameters: params.map((text) => ({ type: 'text', text: String(text || '-') })),
                    },
                ],
            },
        }),
    });
    const data = await res.json();
    if (!res.ok) {
        throw new Error(data?.error?.message || `Meta Cloud API HTTP ${res.status}`);
    }
    return data?.messages?.[0]?.id || 'meta_sent';
}

async function sendWatiWhatsApp({ phone, endpoint, token, templateName, params }) {
    const base = String(endpoint || '').replace(/\/+$/, '');
    const res = await fetch(`${base}/api/v1/sendTemplateMessage?whatsappNumber=${encodeURIComponent(phone)}`, {
        method: 'POST',
        headers: {
            Authorization: token.startsWith('Bearer ') ? token : `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            template_name: templateName || 'appointment_reminder_ar',
            broadcast_name: 'nmu_clinic_auto_reminder',
            parameters: [
                { name: 'patient_name', value: String(params[0] || '-') },
                { name: 'doctor_name', value: String(params[1] || '-') },
                { name: 'visit_date', value: String(params[2] || '-') },
                { name: 'visit_time', value: String(params[3] || '-') },
            ],
        }),
    });
    const data = await res.json();
    if (!res.ok || data?.result === false) {
        throw new Error(data?.info || `WATI HTTP ${res.status}`);
    }
    return data?.id || 'wati_sent';
}

export default async function handler(req, res) {
    if (req.method !== 'GET' && req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    // Protect scheduled cron invocations when CRON_SECRET is configured
    const cronSecret = process.env.CRON_SECRET;
    if (req.method === 'GET' && cronSecret) {
        const authHeader = req.headers.authorization || '';
        if (authHeader !== `Bearer ${cronSecret}`) {
            return res.status(401).json({ error: 'Unauthorized cron trigger' });
        }
    }

    const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
        return res.status(503).json({
            error: 'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY on server',
        });
    }

    const sbHeaders = {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
    };

    try {
        const today = new Date();
        const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
        const todayStr = today.toISOString().split('T')[0];
        const tomorrowStr = tomorrow.toISOString().split('T')[0];

        // 1. Load enabled clinics
        const clinicsRes = await fetch(
            `${supabaseUrl}/rest/v1/clinics?whatsapp_enabled=eq.true&select=*`,
            { headers: sbHeaders }
        );
        const clinics = (await clinicsRes.json()) || [];
        const clinicMap = Object.fromEntries(clinics.map((c) => [c.id, c]));

        // 2. Load upcoming appointments for today & tomorrow that haven't been reminded yet
        const apptsRes = await fetch(
            `${supabaseUrl}/rest/v1/appointments?visit_date=in.(${todayStr},${tomorrowStr})&status=neq.cancelled&status=neq.completed&reminder_24h_sent_at=is.null&select=*`,
            { headers: sbHeaders }
        );
        const appts = (await apptsRes.json()) || [];

        // 3. Load patient phone numbers
        const profilesRes = await fetch(
            `${supabaseUrl}/rest/v1/profiles?role=eq.patient&select=id,phone,full_name`,
            { headers: sbHeaders }
        );
        const profiles = (await profilesRes.json()) || [];
        const phoneByPatient = Object.fromEntries(profiles.map((p) => [p.id, p.phone]));

        const results = [];

        for (const appt of appts) {
            const clinic = clinicMap[appt.clinic_id];
            if (!clinic) continue;

            const phone = normalizeEgyptPhone(phoneByPatient[appt.patient_id]);
            if (!phone) continue;

            const windowType = appt.visit_date === todayStr ? '2h' : '24h';
            const params = [
                appt.patient_name || 'Patient',
                appt.doctor_name || 'Doctor',
                appt.visit_date,
                appt.visit_time || '',
            ];

            let status = 'dry_run';
            let provider = 'dry_run';
            let providerMessageId = null;
            let errorMessage = null;

            try {
                if (clinic.whatsapp_provider === 'wati' && process.env.WATI_API_ENDPOINT && process.env.WATI_API_TOKEN) {
                    provider = 'wati';
                    providerMessageId = await sendWatiWhatsApp({
                        phone,
                        endpoint: process.env.WATI_API_ENDPOINT,
                        token: process.env.WATI_API_TOKEN,
                        templateName: clinic.whatsapp_template_name,
                        params,
                    });
                    status = 'sent';
                } else if (process.env.WHATSAPP_ACCESS_TOKEN && (clinic.whatsapp_phone_number_id || process.env.WHATSAPP_PHONE_NUMBER_ID)) {
                    provider = 'meta_cloud';
                    providerMessageId = await sendMetaWhatsApp({
                        phone,
                        phoneNumberId: clinic.whatsapp_phone_number_id || process.env.WHATSAPP_PHONE_NUMBER_ID,
                        accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
                        templateName: clinic.whatsapp_template_name,
                        params,
                    });
                    status = 'sent';
                }
            } catch (sendErr) {
                status = 'failed';
                errorMessage = sendErr.message;
            }

            // Record delivery log
            await fetch(`${supabaseUrl}/rest/v1/whatsapp_logs`, {
                method: 'POST',
                headers: sbHeaders,
                body: JSON.stringify({
                    clinic_id: appt.clinic_id,
                    appointment_id: appt.id,
                    patient_name: appt.patient_name || 'Patient',
                    phone,
                    provider,
                    window_type: windowType,
                    status,
                    provider_message_id: providerMessageId,
                    error_message: errorMessage,
                }),
            });

            // Stamp appointment so it is never reminded twice
            if (status === 'sent' || status === 'dry_run') {
                const patch =
                    windowType === '2h'
                        ? { reminder_2h_sent_at: new Date().toISOString(), reminder_24h_sent_at: new Date().toISOString() }
                        : { reminder_24h_sent_at: new Date().toISOString() };
                await fetch(`${supabaseUrl}/rest/v1/appointments?id=eq.${appt.id}`, {
                    method: 'PATCH',
                    headers: sbHeaders,
                    body: JSON.stringify(patch),
                });
            }

            results.push({ appointmentId: appt.id, patient: appt.patient_name, phone, provider, status });
        }

        return res.status(200).json({
            ok: true,
            processed: results.length,
            results,
        });
    } catch (err) {
        console.error('WhatsApp Reminder Cron Error:', err);
        return res.status(500).json({ error: err.message });
    }
}
