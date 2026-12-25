import React, { useState } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { ref, set } from 'firebase/database';
import { db } from '../../firebase';
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import { logAuditEvent } from '../../utils/auditLog';
import { Button, Card } from '../../components/ui';

const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
    databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
};

const secondaryApp =
    getApps().find((a) => a.name === 'SecondaryApp') || initializeApp(firebaseConfig, 'SecondaryApp');
const secondaryAuth = getAuth(secondaryApp);

export default function ManagerAddUser() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        password: '',
        role: 'patient',
        phone: '',
        specialization: '',
    });
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const userCredential = await createUserWithEmailAndPassword(
                secondaryAuth,
                formData.email.trim(),
                formData.password
            );
            const user = userCredential.user;

            const userData = {
                fullName: formData.fullName.trim(),
                email: formData.email.trim(),
                role: formData.role,
                phone: formData.phone.trim(),
                createdAt: new Date().toISOString(),
            };

            if (formData.role === 'doctor') {
                userData.specialization = formData.specialization.trim();
            }

            await set(ref(db, 'users/' + user.uid), userData);
            await secondaryAuth.signOut();
            await logAuditEvent({
                action: 'user_created',
                actorName: 'Manager',
                actorRole: 'manager',
                target: userData.email,
                details: `Created ${userData.role} account for ${userData.fullName}`,
            });

            toast.success(
                isAr
                    ? `تم إنشاء حساب ${formData.role === 'doctor' ? 'الطبيب' : 'المريض'} بنجاح`
                    : `${formData.role === 'doctor' ? 'Doctor' : 'Patient'} account created successfully`
            );
            setFormData({ fullName: '', email: '', password: '', role: 'patient', phone: '', specialization: '' });
        } catch (error) {
            console.error(error);
            toast.error(
                isAr
                    ? 'فشل إنشاء الحساب. تأكد من أن البريد الإلكتروني غير مستخدم مسبقاً.'
                    : 'Failed to create account. Ensure the email is not already in use.'
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-3xl space-y-6 pb-8">
            <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {isAr ? 'إضافة مستخدم جديد' : 'Add New User'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr ? 'إنشاء حسابات جديدة للأطباء والمرضى للوصول إلى بوابات العيادة.' : 'Create new doctor or patient accounts to access the clinic portals.'}
                </p>
            </div>

            <Card className="p-6 sm:p-8">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'نوع الحساب' : 'Account Role'}
                            </label>
                            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/70 dark:border-slate-700">
                                <button
                                    type="button"
                                    onClick={() => setFormData({ ...formData, role: 'patient' })}
                                    className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-colors ${
                                        formData.role === 'patient'
                                            ? 'bg-white dark:bg-slate-900 text-cyan-700 dark:text-cyan-400 shadow-xs'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                                    }`}
                                >
                                    {isAr ? 'مريض' : 'Patient'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setFormData({ ...formData, role: 'doctor' })}
                                    className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-colors ${
                                        formData.role === 'doctor'
                                            ? 'bg-white dark:bg-slate-900 text-cyan-700 dark:text-cyan-400 shadow-xs'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                                    }`}
                                >
                                    {isAr ? 'طبيب' : 'Doctor'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setFormData({ ...formData, role: 'receptionist' })}
                                    className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-colors ${
                                        formData.role === 'receptionist'
                                            ? 'bg-white dark:bg-slate-900 text-cyan-700 dark:text-cyan-400 shadow-xs'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                                    }`}
                                >
                                    {isAr ? 'استقبال' : 'Reception'}
                                </button>
                            </div>
                        </div>

                        <div>
                            <label htmlFor="add-fullname" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'الاسم الرباعي' : 'Full Name'}
                            </label>
                            <input
                                id="add-fullname"
                                type="text"
                                required
                                value={formData.fullName}
                                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                                placeholder={isAr ? 'أدخل الاسم الكامل' : 'Enter full name'}
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 outline-none text-sm font-semibold text-slate-900 dark:text-white"
                            />
                        </div>

                        <div>
                            <label htmlFor="add-email" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                            </label>
                            <input
                                id="add-email"
                                type="email"
                                required
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                placeholder="example@nmuclinic.com"
                                dir="ltr"
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 outline-none text-sm font-semibold text-slate-900 dark:text-white"
                            />
                        </div>

                        <div>
                            <label htmlFor="add-password" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'كلمة المرور المؤقتة' : 'Temporary Password'}
                            </label>
                            <input
                                id="add-password"
                                type="text"
                                required
                                minLength={6}
                                value={formData.password}
                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                placeholder={isAr ? '6 أحرف على الأقل' : 'Minimum 6 characters'}
                                dir="ltr"
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 outline-none text-sm font-semibold text-slate-900 dark:text-white"
                            />
                        </div>

                        <div>
                            <label htmlFor="add-phone" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'رقم الهاتف' : 'Phone Number'}
                            </label>
                            <input
                                id="add-phone"
                                type="tel"
                                required
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                placeholder="010XXXXXXXX"
                                dir="ltr"
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 outline-none text-sm font-semibold text-slate-900 dark:text-white tabular-nums"
                            />
                        </div>

                        {formData.role === 'doctor' && (
                            <div className="animate-fade-in">
                                <label htmlFor="add-spec" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    {isAr ? 'التخصص الطبي' : 'Medical Specialty'}
                                </label>
                                <input
                                    id="add-spec"
                                    type="text"
                                    required
                                    value={formData.specialization}
                                    onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
                                    placeholder={isAr ? 'مثال: استشاري قلب وأوعية دموية' : 'e.g. Cardiology Consultant'}
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 outline-none text-sm font-semibold text-slate-900 dark:text-white"
                                />
                            </div>
                        )}
                    </div>

                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                        <Button type="submit" disabled={loading} size="lg" className="w-full sm:w-auto">
                            {loading ? (
                                <>
                                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    <span>{isAr ? 'جاري إنشاء الحساب...' : 'Creating account...'}</span>
                                </>
                            ) : (
                                <>
                                    <span className="material-symbols-outlined text-lg" aria-hidden="true">person_add_alt</span>
                                    <span>{isAr ? 'تسجيل المستخدم بالنظام' : 'Create User Account'}</span>
                                </>
                            )}
                        </Button>
                    </div>
                </form>
            </Card>
        </div>
    );
}
