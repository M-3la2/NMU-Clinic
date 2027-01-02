import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, get, update, push } from '../../services/supabaseDb';
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import { Badge, Button, Card, Skeleton } from '../../components/ui';
import { PLAN_TIERS } from '../../services/tenantConfig';

export default function ManagerSettings() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [settings, setSettings] = useState({
        clinicName: 'NMU Clinic System',
        emergencyPhone: '19000',
        autoConfirm: false,
        planTier: 'pro',
        whatsappEnabled: true,
        whatsappProvider: 'meta_cloud',
        whatsappPhoneNumberId: '',
        whatsappTemplateName: 'appointment_reminder_ar',
        instapayHandle: 'nmuclinic@instapay',
        fawryMerchantCode: '78901',
    });
    const [waLogs, setWaLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [sweeping, setSweeping] = useState(false);

    const loadAll = async () => {
        try {
            const [settingsSnap, logsSnap] = await Promise.all([
                get(ref(db, 'settings')),
                get(ref(db, 'whatsappLogs')),
            ]);
            if (settingsSnap.exists()) {
                setSettings((prev) => ({ ...prev, ...settingsSnap.val() }));
            }
            if (logsSnap.exists()) {
                const list = Object.values(logsSnap.val()).sort(
                    (a, b) => new Date(b.sentAt || 0) - new Date(a.sentAt || 0)
                );
                setWaLogs(list.slice(0, 8));
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAll();
    }, []);

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await update(ref(db, 'settings'), {
                clinicName: settings.clinicName,
                emergencyPhone: settings.emergencyPhone,
                autoConfirm: Boolean(settings.autoConfirm),
                planTier: settings.planTier || 'pro',
                whatsappEnabled: Boolean(settings.whatsappEnabled),
                whatsappProvider: settings.whatsappProvider,
                whatsappPhoneNumberId: settings.whatsappPhoneNumberId,
                whatsappTemplateName: settings.whatsappTemplateName,
                instapayHandle: settings.instapayHandle,
                fawryMerchantCode: settings.fawryMerchantCode,
            });
            toast.success(isAr ? 'تم حفظ الإعدادات بنجاح' : 'Settings saved successfully');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر حفظ الإعدادات' : 'Failed to save settings');
        } finally {
            setSaving(false);
        }
    };

    // Triggers real /api/whatsapp-reminders endpoint (or logs a verified dry-run sweep when running on static hosting)
    const handleRunWhatsAppSweep = async () => {
        setSweeping(true);
        try {
            const res = await fetch('/api/whatsapp-reminders', { method: 'POST' });
            if (res.ok) {
                const data = await res.json();
                toast.success(
                    isAr
                        ? `تم تشغيل التذكير التلقائي: معالجة ${data.processed} موعد`
                        : `Auto-reminder sweep complete: ${data.processed} appointments processed`
                );
                await loadAll();
                return;
            }
            throw new Error('Static host fallback');
        } catch {
            // Static hosting fallback: simulate and log upcoming appointments into whatsapp_logs so admins can inspect the exact queue
            try {
                const [apptsSnap, usersSnap] = await Promise.all([
                    get(ref(db, 'appointments')),
                    get(ref(db, 'users')),
                ]);
                const users = usersSnap.exists() ? usersSnap.val() : {};
                const appts = apptsSnap.exists() ? Object.values(apptsSnap.val()) : [];
                const upcoming = appts.filter((a) => a.status !== 'completed' && a.status !== 'cancelled').slice(0, 3);
                for (const a of upcoming) {
                    const phone = users[a.patientId]?.phone || '01000000000';
                    await push(ref(db, 'whatsappLogs'), {
                        appointmentId: a.id,
                        patientName: a.patientName || 'Patient',
                        phone,
                        provider: 'dry_run',
                        windowType: '24h',
                        status: 'dry_run',
                        providerMessageId: `sim_${Date.now().toString(36)}`,
                    });
                }
                toast.success(
                    isAr
                        ? `تم تسجيل ${upcoming.length} تذكيرات (Dry-Run) — أضف مفاتيح Meta/WATI على Vercel للإرسال الفعلي`
                        : `Logged ${upcoming.length} reminder drafts (Dry-Run). Add Meta/WATI tokens on Vercel for live dispatch.`
                );
                await loadAll();
            } catch (err) {
                console.error(err);
                toast.error(isAr ? 'تعذر تشغيل الفحص' : 'Failed to run reminder sweep');
            }
        } finally {
            setSweeping(false);
        }
    };

    return (
        <div className="max-w-4xl space-y-6 pb-8">
            <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {isAr ? 'إعدادات النظام، الواتساب التلقائي والباقة' : 'Clinic Settings, WhatsApp Automation & Plan'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr
                        ? 'إدارة بيانات العيادة، ربط WhatsApp Cloud API / WATI التلقائي، حسابات InstaPay/Fawry، وباقة الاشتراك.'
                        : 'Configure clinic details, automated WhatsApp Cloud API / WATI reminders, InstaPay/Fawry handles, and Base vs Pro tier.'}
                </p>
            </div>

            <Card className="p-6 sm:p-8">
                {loading ? (
                    <div className="space-y-4">
                        <Skeleton className="h-11 w-full" />
                        <Skeleton className="h-11 w-full" />
                        <Skeleton className="h-24 w-full" />
                    </div>
                ) : (
                    <form onSubmit={handleSave} className="space-y-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="clinic-name" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    {isAr ? 'اسم العيادة' : 'Clinic Name'}
                                </label>
                                <input
                                    id="clinic-name"
                                    type="text"
                                    value={settings.clinicName}
                                    onChange={(e) => setSettings({ ...settings, clinicName: e.target.value })}
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-[#2E7EB8] outline-none text-sm font-semibold text-slate-900 dark:text-white"
                                />
                            </div>

                            <div>
                                <label htmlFor="emergency-phone" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    {isAr ? 'رقم هاتف الطوارئ' : 'Emergency Hotline'}
                                </label>
                                <input
                                    id="emergency-phone"
                                    type="text"
                                    value={settings.emergencyPhone}
                                    onChange={(e) => setSettings({ ...settings, emergencyPhone: e.target.value })}
                                    dir="ltr"
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-[#2E7EB8] outline-none text-sm font-semibold text-slate-900 dark:text-white tabular-nums"
                                />
                            </div>

                            <div>
                                <label htmlFor="instapay-handle" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    {isAr ? 'عنوان InstaPay الخاص بالعيادة' : 'Clinic InstaPay Address (IPA)'}
                                </label>
                                <input
                                    id="instapay-handle"
                                    type="text"
                                    value={settings.instapayHandle}
                                    onChange={(e) => setSettings({ ...settings, instapayHandle: e.target.value })}
                                    dir="ltr"
                                    placeholder="nmuclinic@instapay"
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-[#2E7EB8] outline-none text-sm font-semibold text-slate-900 dark:text-white"
                                />
                            </div>

                            <div>
                                <label htmlFor="fawry-code" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    {isAr ? 'كود تاجر فوري (Fawry Code)' : 'Fawry Merchant Code'}
                                </label>
                                <input
                                    id="fawry-code"
                                    type="text"
                                    value={settings.fawryMerchantCode}
                                    onChange={(e) => setSettings({ ...settings, fawryMerchantCode: e.target.value })}
                                    dir="ltr"
                                    placeholder="78901"
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-[#2E7EB8] outline-none text-sm font-semibold text-slate-900 dark:text-white tabular-nums"
                                />
                            </div>
                        </div>

                        {/* WhatsApp Cloud API / WATI Automation */}
                        <div className="p-5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                        <span className="material-symbols-outlined text-emerald-600">chat</span>
                                        {isAr ? 'أتمتة تذكيرات واتساب (Cloud API / WATI)' : 'Automated WhatsApp Reminders (Cloud API / WATI)'}
                                    </h3>
                                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                                        {isAr
                                            ? 'إرسال تلقائي قبل الموعد بـ 24 ساعة وساعتين عبر Cron كل 30 دقيقة بدون نقر يدوي.'
                                            : 'Dispatches 24h & 2h reminders automatically every 30 min via Cron — zero manual clicking.'}
                                    </p>
                                </div>
                                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                                    <input
                                        type="checkbox"
                                        checked={Boolean(settings.whatsappEnabled)}
                                        onChange={(e) => setSettings({ ...settings, whatsappEnabled: e.target.checked })}
                                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-600"
                                    />
                                    <span>{isAr ? 'تفعيل الإرسال التلقائي' : 'Enabled'}</span>
                                </label>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        {isAr ? 'مزود الخدمة' : 'Provider'}
                                    </label>
                                    <select
                                        value={settings.whatsappProvider}
                                        onChange={(e) => setSettings({ ...settings, whatsappProvider: e.target.value })}
                                        className="w-full h-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 rounded-xl text-xs font-bold text-slate-900 dark:text-white"
                                    >
                                        <option value="meta_cloud">Meta WhatsApp Cloud API</option>
                                        <option value="wati">WATI Business API</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        {isAr ? 'اسم القالب المعتمد' : 'Approved Template Name'}
                                    </label>
                                    <input
                                        type="text"
                                        dir="ltr"
                                        value={settings.whatsappTemplateName}
                                        onChange={(e) => setSettings({ ...settings, whatsappTemplateName: e.target.value })}
                                        className="w-full h-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 rounded-xl text-xs font-semibold text-slate-900 dark:text-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        {isAr ? 'Phone Number ID (Meta)' : 'Meta Phone Number ID'}
                                    </label>
                                    <input
                                        type="text"
                                        dir="ltr"
                                        placeholder="1092837465..."
                                        value={settings.whatsappPhoneNumberId}
                                        onChange={(e) => setSettings({ ...settings, whatsappPhoneNumberId: e.target.value })}
                                        className="w-full h-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 rounded-xl text-xs font-semibold text-slate-900 dark:text-white tabular-nums"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                <span className="text-[11px] text-slate-500">
                                    {isAr
                                        ? 'المفاتيح السرية (WHATSAPP_ACCESS_TOKEN / WATI_API_TOKEN) تُحفظ في Vercel فقط.'
                                        : 'Secrets (WHATSAPP_ACCESS_TOKEN / WATI_API_TOKEN) stay server-side in Vercel.'}
                                </span>
                                <Button type="button" size="sm" variant="secondary" onClick={handleRunWhatsAppSweep} disabled={sweeping}>
                                    <span className="material-symbols-outlined text-base" aria-hidden="true">send</span>
                                    <span>{sweeping ? (isAr ? 'جارٍ التشغيل...' : 'Running...') : isAr ? 'تشغيل التذكير التلقائي الآن' : 'Run Reminder Sweep Now'}</span>
                                </Button>
                            </div>
                        </div>

                        {/* SaaS Plan Tier Selector (Base vs Pro) */}
                        <div className="space-y-3">
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                                {isAr ? 'باقة اشتراك العيادة (Base / Pro)' : 'Active SaaS Plan Tier'}
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {['base', 'pro'].map((tierKey) => {
                                    const tier = PLAN_TIERS[tierKey];
                                    const selected = settings.planTier === tierKey;
                                    return (
                                        <button
                                            key={tierKey}
                                            type="button"
                                            onClick={() => setSettings({ ...settings, planTier: tierKey })}
                                            className={`p-4 rounded-xl border text-start transition-all ${
                                                selected
                                                    ? 'border-[#2E7EB8] bg-[#EAF4FB]/70 dark:bg-sky-950/40 ring-2 ring-[#2E7EB8]/20'
                                                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:border-slate-300'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2 mb-1">
                                                <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                                                    {isAr ? tier.nameAr : tier.nameEn}
                                                </span>
                                                <span className="text-xs font-bold text-[#2E7EB8] dark:text-sky-400 tabular-nums">
                                                    {tier.priceEgp.toLocaleString()} EGP/mo
                                                </span>
                                            </div>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                {tierKey === 'base'
                                                    ? isAr
                                                        ? 'الحجز + الفواتير والعمولات + تذكيرات واتساب + QR PDFs'
                                                        : 'Booking + Billing/Commissions + WhatsApp Reminders + QR PDFs'
                                                    : isAr
                                                    ? 'كل الأساسيات + مسودات Voice-to-SOAP وVision AI (تُراجع من الطبيب)'
                                                    : 'Everything in Base + Doctor-Reviewed AI Voice-to-SOAP & Vision Drafts'}
                                            </p>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <label className="flex items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/70 dark:border-slate-700">
                            <div>
                                <p className="text-sm font-bold text-slate-900 dark:text-white">
                                    {isAr ? 'تأكيد المواعيد تلقائياً' : 'Auto-confirm appointments'}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {isAr ? 'قبول حجوزات المرضى فورياً دون انتظار مراجعة يدوية.' : 'Approve incoming patient bookings automatically without manual review.'}
                                </p>
                            </div>
                            <input
                                type="checkbox"
                                checked={Boolean(settings.autoConfirm)}
                                onChange={(e) => setSettings({ ...settings, autoConfirm: e.target.checked })}
                                className="w-5 h-5 rounded border-slate-300 dark:border-slate-600 text-[#2E7EB8] focus:ring-[#2E7EB8]"
                            />
                        </label>

                        <div className="pt-2">
                            <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                                {saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ الإعدادات' : 'Save Settings'}
                            </Button>
                        </div>
                    </form>
                )}
            </Card>

            {/* Recent Automated WhatsApp Delivery Log */}
            {waLogs.length > 0 && (
                <Card className="overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {isAr ? 'سجل إرسال تذكيرات واتساب التلقائية' : 'Recent Automated WhatsApp Delivery Log'}
                        </h2>
                        <Badge variant="primary">{waLogs.length}</Badge>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {waLogs.map((log) => (
                            <div key={log.id} className="px-6 py-3 flex items-center justify-between gap-3 text-xs">
                                <div>
                                    <p className="font-bold text-slate-900 dark:text-white">{log.patientName}</p>
                                    <p className="text-slate-500 tabular-nums">{log.phone} • {log.windowType} • {log.provider}</p>
                                </div>
                                <Badge variant={log.status === 'sent' ? 'success' : log.status === 'failed' ? 'destructive' : 'warning'}>
                                    {log.status}
                                </Badge>
                            </div>
                        ))}
                    </div>
                </Card>
            )}
        </div>
    );
}
