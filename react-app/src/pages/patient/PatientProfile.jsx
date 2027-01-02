import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { db } from '../../firebase';
import { ref, update } from "../../services/supabaseDb";
import toast from 'react-hot-toast';
import { Badge, Button, Card } from '../../components/ui';

export default function PatientProfile() {
    const { currentUser, userProfile } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [formData, setFormData] = useState({
        fullName: userProfile?.fullName || '',
        phone: userProfile?.phone || '',
        address: userProfile?.address || '',
        birthDate: userProfile?.birthDate || '',
        allergies: userProfile?.allergies || '',
        chronicConditions: userProfile?.chronicConditions || '',
    });
    const [loading, setLoading] = useState(false);

    const handleUpdate = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await update(ref(db, `users/${currentUser.uid}`), formData);
            toast.success(isAr ? 'تم تحديث الملف الشخصي بنجاح' : 'Profile updated successfully');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'فشل التحديث، يرجى المحاولة لاحقاً' : 'Failed to update profile');
        } finally {
            setLoading(false);
        }
    };

    const initials = (userProfile?.fullName || 'P')
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase();

    return (
        <div className="space-y-6 pb-8">
            <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {isAr ? 'الملف الشخصي والبيانات الطبية' : 'Patient Profile & Medical Info'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr ? 'إدارة معلومات التواصل والحساسية الدوائية التي تظهر لطبيبك.' : 'Manage your contact info, allergies, and chronic conditions.'}
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <Card className="lg:col-span-4 p-6 flex flex-col items-center text-center h-fit">
                    <div className="w-24 h-24 rounded-2xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 font-extrabold text-3xl flex items-center justify-center mb-4 border border-cyan-200/70 dark:border-cyan-800/60">
                        {initials}
                    </div>
                    <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">{userProfile?.fullName}</h3>
                    <div className="mt-2">
                        <Badge variant="primary">{isAr ? 'مريض مسجل' : 'Registered Patient'}</Badge>
                    </div>
                    <div className="w-full mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                        <div className="flex justify-between">
                            <span className="text-slate-400 font-semibold">{isAr ? 'البريد:' : 'Email:'}</span>
                            <span className="font-bold text-slate-700 dark:text-slate-300 truncate max-w-[180px]">{userProfile?.email}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-400 font-semibold">{isAr ? 'الحساسية:' : 'Allergies:'}</span>
                            <span className="font-bold text-red-600 dark:text-red-400 truncate max-w-[160px]">
                                {formData.allergies || (isAr ? 'لا يوجد' : 'None')}
                            </span>
                        </div>
                    </div>
                </Card>

                <Card className="lg:col-span-8 p-6 sm:p-8">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white mb-5">
                        {isAr ? 'تعديل البيانات الأساسية والطبية' : 'Personal & Clinical Details'}
                    </h2>

                    <form onSubmit={handleUpdate} className="space-y-4">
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
                                    {isAr ? 'تاريخ الميلاد' : 'Date of Birth'}
                                </label>
                                <input
                                    type="date"
                                    value={formData.birthDate}
                                    onChange={(e) => setFormData({ ...formData, birthDate: e.target.value })}
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-cyan-600 tabular-nums"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    {isAr ? 'العنوان' : 'Address'}
                                </label>
                                <input
                                    type="text"
                                    value={formData.address}
                                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                    placeholder={isAr ? 'المحافظة، الحي، الشارع...' : 'City, Street...'}
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-cyan-600"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-red-700 dark:text-red-400 mb-1.5">
                                    {isAr ? 'الحساسية الدوائية أو الغذائية' : 'Known Allergies'}
                                </label>
                                <input
                                    type="text"
                                    value={formData.allergies}
                                    onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                                    placeholder={isAr ? 'مثلاً: بنسلين، أسبرين' : 'e.g. Penicillin, Aspirin'}
                                    className="w-full h-11 bg-white dark:bg-slate-800 border border-red-200 dark:border-red-900/60 px-4 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-red-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    {isAr ? 'الأمراض المزمنة' : 'Chronic Conditions'}
                                </label>
                                <input
                                    type="text"
                                    value={formData.chronicConditions}
                                    onChange={(e) => setFormData({ ...formData, chronicConditions: e.target.value })}
                                    placeholder={isAr ? 'مثلاً: ضغط، سكر' : 'e.g. Hypertension, Diabetes'}
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-cyan-600"
                                />
                            </div>
                        </div>

                        <div className="pt-2">
                            <Button type="submit" disabled={loading}>
                                {loading ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ التغييرات' : 'Save Changes'}
                            </Button>
                        </div>
                    </form>
                </Card>
            </div>
        </div>
    );
}
