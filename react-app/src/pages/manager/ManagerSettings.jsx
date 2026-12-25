import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, get, update } from 'firebase/database';
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import { Button, Card, Skeleton } from '../../components/ui';

export default function ManagerSettings() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [settings, setSettings] = useState({
        clinicName: 'NMU Clinic System',
        emergencyPhone: '19000',
        autoConfirm: false,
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
        <div className="max-w-2xl space-y-6 pb-8">
            <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {isAr ? 'إعدادات النظام' : 'System Settings'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr ? 'التحكم في بيانات العيادة الأساسية وخيارات تأكيد المواعيد.' : 'Configure core clinic details and appointment confirmation behavior.'}
                </p>
            </div>

            <Card className="p-6 sm:p-8">
                {loading ? (
                    <div className="space-y-4">
                        <Skeleton className="h-11 w-full" />
                        <Skeleton className="h-11 w-full" />
                        <Skeleton className="h-14 w-full" />
                    </div>
                ) : (
                    <form onSubmit={handleSave} className="space-y-5">
                        <div>
                            <label htmlFor="clinic-name" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'اسم العيادة' : 'Clinic Name'}
                            </label>
                            <input
                                id="clinic-name"
                                type="text"
                                value={settings.clinicName}
                                onChange={(e) => setSettings({ ...settings, clinicName: e.target.value })}
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 outline-none text-sm font-semibold text-slate-900 dark:text-white"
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
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 outline-none text-sm font-semibold text-slate-900 dark:text-white tabular-nums"
                            />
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
                                className="w-5 h-5 rounded border-slate-300 dark:border-slate-600 text-cyan-700 focus:ring-cyan-600"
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
