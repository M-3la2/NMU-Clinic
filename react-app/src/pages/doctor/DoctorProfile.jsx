import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { db } from '../../firebase';
import { ref, update } from "../../services/supabaseDb";
import toast from 'react-hot-toast';
import { Badge, Button, Card } from '../../components/ui';

export default function DoctorProfile() {
    const { currentUser, userProfile } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [formData, setFormData] = useState({
        fullName: userProfile?.fullName || '',
        specialization: userProfile?.specialization || '',
        phone: userProfile?.phone || '',
        bio: userProfile?.bio || '',
    });
    const [loading, setLoading] = useState(false);

    const handleUpdate = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await update(ref(db, `users/${currentUser.uid}`), formData);
            toast.success(isAr ? 'تم تحديث بياناتك المهنية بنجاح' : 'Professional profile updated');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'فشل التحديث، يرجى المحاولة لاحقاً' : 'Update failed, please try again');
        } finally {
            setLoading(false);
        }
    };

    const initials = (userProfile?.fullName || 'DR')
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase();

    return (
        <div className="space-y-6 pb-8">
            <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {isAr ? 'ملفي المهني' : 'Doctor Profile'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr ? 'إدارة بياناتك الطبية وتخصصك المهني الذي يظهر للمرضى.' : 'Manage your public clinical profile and specialty.'}
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <Card className="lg:col-span-4 p-6 flex flex-col items-center text-center h-fit">
                    <div className="w-24 h-24 rounded-2xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 font-extrabold text-3xl flex items-center justify-center mb-4 border border-cyan-200/70 dark:border-cyan-800/60">
                        {initials}
                    </div>
                    <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                        {isAr ? `د. ${userProfile?.fullName}` : `Dr. ${userProfile?.fullName}`}
                    </h3>
                    <p className="text-xs font-bold text-cyan-700 dark:text-cyan-400 mt-1">
                        {userProfile?.specialization || (isAr ? 'طبيب متخصص' : 'Specialist')}
                    </p>
                    <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 w-full flex justify-center gap-2">
                        <Badge variant="success">{isAr ? 'نشط' : 'Active'}</Badge>
                        <Badge variant="primary">{isAr ? 'معتمد' : 'Certified'}</Badge>
                    </div>
                </Card>

                <Card className="lg:col-span-8 p-6 sm:p-8">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white mb-5">
                        {isAr ? 'المعلومات المهنية المعتمدة' : 'Professional Credentials'}
                    </h2>

                    <form onSubmit={handleUpdate} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    {isAr ? 'الاسم المهني الرسمي' : 'Full Name'}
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
                                    {isAr ? 'التخصص الدقيق' : 'Specialty'}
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
                                    {isAr ? 'رقم التواصل المباشر' : 'Phone Number'}
                                </label>
                                <input
                                    type="tel"
                                    value={formData.phone}
                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                    dir="ltr"
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-cyan-600 tabular-nums"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'نبذة مهنية (Bio)' : 'Professional Bio'}
                            </label>
                            <textarea
                                rows={4}
                                value={formData.bio}
                                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                                placeholder={isAr ? 'اكتب نبذة مختصرة عن خبراتك...' : 'Short summary of your clinical experience...'}
                                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none focus:border-cyan-600 resize-none"
                            />
                        </div>

                        <div className="pt-2">
                            <Button type="submit" disabled={loading}>
                                {loading ? (isAr ? 'جاري التحديث...' : 'Saving...') : isAr ? 'حفظ التعديلات' : 'Save Changes'}
                            </Button>
                        </div>
                    </form>
                </Card>
            </div>
        </div>
    );
}
