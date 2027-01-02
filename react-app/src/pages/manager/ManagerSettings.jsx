import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, get, update } from "../../services/supabaseDb";
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import { Button, Card, Skeleton } from '../../components/ui';
import { PLAN_TIERS } from '../../services/tenantConfig';

export default function ManagerSettings() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [settings, setSettings] = useState({
        clinicName: 'NMU Clinic System',
        emergencyPhone: '19000',
        autoConfirm: false,
        planTier: 'pro',
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const snapshot = await get(ref(db, 'settings'));
                if (snapshot.exists()) {
                    setSettings((prev) => ({ ...prev, ...snapshot.val() }));
                }
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchSettings();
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
            });
            toast.success(isAr ? 'تم حفظ الإعدادات بنجاح' : 'Settings saved successfully');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر حفظ الإعدادات' : 'Failed to save settings');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="max-w-3xl space-y-6 pb-8">
            <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {isAr ? 'إعدادات النظام والباقة' : 'Clinic Settings & Subscription Tier'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr
                        ? 'التحكم في بيانات العيادة، تأكيد المواعيد، وتفعيل باقة Base أو Pro.'
                        : 'Configure clinic details, booking confirmation, and Base vs Pro SaaS capabilities.'}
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
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-[#2E7EB8] focus:ring-2 focus:ring-[#2E7EB8]/20 outline-none text-sm font-semibold text-slate-900 dark:text-white"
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
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-[#2E7EB8] focus:ring-2 focus:ring-[#2E7EB8]/20 outline-none text-sm font-semibold text-slate-900 dark:text-white tabular-nums"
                                />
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
        </div>
    );
}
