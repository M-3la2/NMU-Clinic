import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../supabase';
import { setActiveClinicId } from '../../services/supabaseDb';
import toast from 'react-hot-toast';
import ThemeToggle from '../../components/ThemeToggle';
import LanguageToggle from '../../components/LanguageToggle';
import { useLanguage } from '../../contexts/LanguageContext';

export default function Login() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleResetPassword = async () => {
        const trimmed = email.trim();
        if (!trimmed) {
            toast.error(isAr ? 'أدخل بريدك الإلكتروني أولاً لإرسال رابط الاستعادة' : 'Enter your email first to receive a reset link');
            return;
        }
        try {
            const { error: resetErr } = await supabase.auth.resetPasswordForEmail(trimmed, {
                redirectTo: `${window.location.origin}/login`,
            });
            if (resetErr) throw resetErr;
            toast.success(isAr ? 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني' : 'Password reset link sent to your email');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر إرسال رابط الاستعادة. تأكد من صحة البريد الإلكتروني' : 'Could not send reset link. Check your email address');
        }
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const normalizedEmail = email.toLowerCase().trim();

        try {
            const { data: authData, error: signInErr } = await supabase.auth.signInWithPassword({
                email: normalizedEmail,
                password,
            });
            if (signInErr) throw signInErr;

            const user = authData.user;
            const { data: profile, error: profErr } = await supabase
                .from('profiles')
                .select('role, clinic_id')
                .eq('id', user.id)
                .maybeSingle();

            if (profErr) throw profErr;

            if (profile?.clinic_id) setActiveClinicId(profile.clinic_id);
            const role = profile?.role || null;

            if (role === 'doctor') navigate('/doctor/dashboard');
            else if (role === 'manager') navigate('/manager/dashboard');
            else if (role === 'receptionist') navigate('/receptionist/appointments');
            else if (role === 'patient') navigate('/patient/dashboard');
            else setError(isAr ? 'هذا الحساب ليس لديه صلاحيات صحيحة.' : 'This account does not have a valid role.');
        } catch (err) {
            setError(isAr ? 'فشل تسجيل الدخول. تأكد من البريد الإلكتروني وكلمة المرور.' : 'Sign in failed. Verify your email and password.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const highlights = isAr
        ? [
              { icon: 'clinical_notes', title: 'ملفات طبية موحدة (PostgreSQL)', desc: 'قاعدة بيانات علائقية معزولة لكل عيادة مع Row-Level Security.' },
              { icon: 'shield_with_heart', title: 'فحص التعارضات الدوائية', desc: 'مسودات ذكية تخضع لمراجعة واعتماد الطبيب المختص.' },
              { icon: 'local_pharmacy', title: 'إدارة الصيدلية والمخزون', desc: 'ربط مباشر بين روشتات الأطباء وطلبات التوصيل.' },
          ]
        : [
              { icon: 'clinical_notes', title: 'Multi-Tenant PostgreSQL EHR', desc: 'Relational clinic database with strict per-clinic Row-Level Security.' },
              { icon: 'shield_with_heart', title: 'Doctor-Reviewed AI Drafts', desc: 'Voice-to-SOAP & drug interaction drafts verified by licensed physicians.' },
              { icon: 'local_pharmacy', title: 'Integrated Pharmacy & Billing', desc: 'Seamless handoff from prescriptions to invoices and doctor commissions.' },
          ];

    return (
        <div className="min-h-screen bg-[#F3F6FA] dark:bg-[#090F1A] grid lg:grid-cols-12 transition-colors duration-200">
            {/* Brand / Clinical Trust Panel */}
            <section className="hidden lg:flex lg:col-span-5 xl:col-span-6 bg-gradient-to-br from-[#1B5C87] via-[#2E7EB8] to-slate-900 text-white p-12 xl:p-16 flex-col justify-between relative overflow-hidden">
                <div className="relative z-10 flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-xs border border-white/15 flex items-center justify-center">
                        <span className="material-symbols-outlined text-2xl text-sky-100" aria-hidden="true">local_hospital</span>
                    </div>
                    <div>
                        <p className="text-lg font-extrabold tracking-tight">NMU Clinic</p>
                        <p className="text-xs text-sky-100/80 font-medium">
                            {isAr ? 'منصة الإدارة السريرية المتكاملة' : 'Integrated Clinical Management'}
                        </p>
                    </div>
                </div>

                <div className="relative z-10 space-y-8 max-w-lg">
                    <div>
                        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold mb-4">
                            <span className="w-2 h-2 rounded-full bg-emerald-400" />
                            {isAr ? 'مدعوم بـ Supabase PostgreSQL' : 'Powered by Supabase PostgreSQL'}
                        </span>
                        <h2 className="text-3xl xl:text-4xl font-extrabold leading-tight tracking-tight">
                            {isAr
                                ? 'كل ما يحتاجه فريقك الطبي في مساحة عمل واحدة هادئة وسريعة.'
                                : 'Everything your clinical team needs in one calm, fast workspace.'}
                        </h2>
                    </div>

                    <div className="space-y-4">
                        {highlights.map((item) => (
                            <div
                                key={item.icon}
                                className="flex items-start gap-4 p-4 rounded-2xl bg-white/5 border border-white/10"
                            >
                                <div className="w-10 h-10 rounded-xl bg-sky-400/20 text-sky-100 flex items-center justify-center shrink-0">
                                    <span className="material-symbols-outlined text-xl" aria-hidden="true">{item.icon}</span>
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-white">{item.title}</h3>
                                    <p className="text-xs text-sky-100/75 mt-0.5 leading-relaxed">{item.desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <p className="relative z-10 text-xs text-sky-100/60">
                    © {new Date().getFullYear()} NMU Clinic Healthcare Systems
                </p>
            </section>

            {/* Sign-In Form Panel */}
            <section className="lg:col-span-7 xl:col-span-6 flex flex-col justify-between p-6 sm:p-10">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5 lg:hidden">
                        <div className="w-9 h-9 rounded-xl bg-[#2E7EB8] text-white flex items-center justify-center">
                            <span className="material-symbols-outlined text-xl" aria-hidden="true">local_hospital</span>
                        </div>
                        <span className="font-extrabold text-slate-900 dark:text-white">NMU Clinic</span>
                    </div>
                    <div className="flex items-center gap-2 ms-auto">
                        <LanguageToggle />
                        <ThemeToggle />
                    </div>
                </div>

                <div className="w-full max-w-md mx-auto my-auto py-8">
                    <div className="mb-8">
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                            {isAr ? 'تسجيل الدخول' : 'Sign in to NMU Clinic'}
                        </h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                            {isAr
                                ? 'أدخل بيانات حسابك للوصول إلى بوابتك الطبية.'
                                : 'Enter your credentials to access your clinical portal.'}
                        </p>
                    </div>

                    {error && (
                        <div
                            role="alert"
                            className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 px-4 py-3 rounded-xl mb-6 text-sm font-semibold flex items-center gap-2.5 animate-shake"
                        >
                            <span className="material-symbols-outlined text-lg shrink-0" aria-hidden="true">error</span>
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="space-y-5">
                        <div>
                            <label htmlFor="login-email" className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                {isAr ? 'البريد الإلكتروني' : 'Email address'}
                            </label>
                            <div className="relative">
                                <span className="material-symbols-outlined text-[20px] text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">
                                    mail
                                </span>
                                <input
                                    id="login-email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                    autoComplete="email"
                                    dir="ltr"
                                    placeholder="name@nmuclinic.com"
                                    className="w-full h-12 ps-11 pe-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-medium focus:border-[#2E7EB8] focus:ring-2 focus:ring-[#2E7EB8]/20 outline-none transition-colors"
                                />
                            </div>
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                                    {isAr ? 'كلمة المرور' : 'Password'}
                                </label>
                                <button
                                    type="button"
                                    onClick={handleResetPassword}
                                    className="text-xs font-semibold text-[#2E7EB8] dark:text-sky-400 hover:underline"
                                >
                                    {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                                </button>
                            </div>
                            <div className="relative">
                                <span className="material-symbols-outlined text-[20px] text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">
                                    lock
                                </span>
                                <input
                                    id="login-password"
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    autoComplete="current-password"
                                    dir="ltr"
                                    placeholder="••••••••"
                                    className="w-full h-12 ps-11 pe-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-medium focus:border-[#2E7EB8] focus:ring-2 focus:ring-[#2E7EB8]/20 outline-none transition-colors"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    aria-label={showPassword ? (isAr ? 'إخفاء كلمة المرور' : 'Hide password') : (isAr ? 'إظهار كلمة المرور' : 'Show password')}
                                    className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 absolute end-1.5 top-1/2 -translate-y-1/2"
                                >
                                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                                        {showPassword ? 'visibility_off' : 'visibility'}
                                    </span>
                                </button>
                            </div>
                        </div>

                        <label className="inline-flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300 select-none">
                            <input
                                type="checkbox"
                                checked={rememberMe}
                                onChange={(e) => setRememberMe(e.target.checked)}
                                className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-[#2E7EB8] focus:ring-[#2E7EB8]"
                            />
                            <span className="font-medium">{isAr ? 'تذكرني على هذا الجهاز' : 'Keep me signed in'}</span>
                        </label>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full h-12 bg-[#2E7EB8] hover:bg-[#24699C] text-white rounded-xl text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                        >
                            {loading ? (
                                <>
                                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    <span>{isAr ? 'جاري التحقق...' : 'Signing in...'}</span>
                                </>
                            ) : (
                                <>
                                    <span>{isAr ? 'تسجيل الدخول للنظام' : 'Sign In'}</span>
                                    <span className="material-symbols-outlined text-lg" aria-hidden="true">login</span>
                                </>
                            )}
                        </button>
                    </form>
                </div>

                <p className="text-center text-xs text-slate-400 dark:text-slate-500">
                    {isAr ? 'للدعم الفني، تواصل مع إدارة تقنية المعلومات بالعيادة.' : 'For support, contact the clinic IT administrator.'}
                </p>
            </section>
        </div>
    );
}
