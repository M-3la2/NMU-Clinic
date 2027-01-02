import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { db } from '../../firebase';
import { ref, update } from "../../services/supabaseDb";
import toast from 'react-hot-toast';
import { Button, Card } from '../../components/ui';

export default function DoctorSettings() {
    const { currentUser, userProfile } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [formData, setFormData] = useState({
        fullName: userProfile?.fullName || '',
        specialization: userProfile?.specialization || '',
        bio: userProfile?.bio || '',
        phone: userProfile?.phone || '',
    });
    const [loading, setLoading] = useState(false);

    const handleSave = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await update(ref(db, `users/${currentUser.uid}`), formData);
            toast.success(isAr ? 'تم تحديث إعدادات الحساب بنجاح' : 'Account settings updated');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'حدث خطأ أثناء الحفظ' : 'Failed to save changes');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-3xl space-y-6 pb-8">
            <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {isAr ? 'إعدادات الحساب' : 'Account Settings'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr ? 'تخصيص ملفك الشخصي وبيانات التواصل كطبيب في المنظومة.' : 'Customize your clinician profile and contact details.'}
                </p>
            </div>

            <Card className="p-6 sm:p-8">
                <form onSubmit={handleSave} className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'الاسم الكامل' : 'Full Name'}
                            </label>
                            <input
                                type="text"
                                value={formData.fullName}
                                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-cyan-600"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'التخصص الطبي' : 'Medical Specialty'}
                            </label>
                            <input
                                type="text"
                                value={formData.specialization}
                                onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-cyan-600"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'رقم الهاتف' : 'Phone Number'}
                            </label>
                            <input
                                type="tel"
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                dir="ltr"
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-cyan-600 tabular-nums"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                            </label>
                            <input
                                type="text"
                                value={currentUser?.email || ''}
                                disabled
                                dir="ltr"
                                className="w-full h-11 bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 px-4 rounded-xl text-sm font-medium text-slate-400"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'نبذة تعريفية (Bio)' : 'Bio'}
                        </label>
                        <textarea
                            rows={4}
                            value={formData.bio}
                            onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none focus:border-cyan-600 resize-none"
                        />
                    </div>

                    <Button type="submit" disabled={loading}>
                        {loading ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ التعديلات' : 'Save Settings'}
                    </Button>
                </form>
            </Card>
        </div>
    );
}
