import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import ThemeToggle from '../../components/ThemeToggle';
import LanguageToggle from '../../components/LanguageToggle';
import { PLAN_TIERS } from '../../services/tenantConfig';

const PORTALS = [
    {
        id: 'doctor',
        icon: 'stethoscope',
        titleAr: 'بوابة الطبيب السريرية',
        titleEn: 'Doctor Clinical Workspace',
        summaryAr: 'مساحة فحص سريعة مصممة لتقليل وقت التوثيق وحماية سلامة المريض.',
        summaryEn: 'A calm, rapid consultation console engineered for clinical safety and zero charting friction.',
        bulletsAr: [
            'شريط تحذير أحمر مثبت للحساسية الدوائية والأمراض المزمنة',
            'قوالب SOAP الجاهزة + الإملاء الصوتي المباشر (عربي / إنجليزي)',
            'ملخص AI قبل الكشف + فحص التعارضات الدوائية + بدائل السوق المصري',
            'مكالمات فيديو مدمجة (Telehealth) + روشتات PDF موثقة برمز QR',
        ],
        bulletsEn: [
            'Pinned red Allergy & Chronic Conditions safety banner in every exam',
            'Specialty SOAP templates + live Voice-to-SOAP speech dictation',
            'Pre-Visit AI Patient Brief + Drug-Interaction Guard + local alternatives',
            'Embedded Telehealth video room + QR-verified PDF prescriptions',
        ],
        metricLabelAr: 'متوسط وقت التوثيق',
        metricLabelEn: 'Charting speed',
        metricValue: '-50%',
    },
    {
        id: 'patient',
        icon: 'favorite',
        titleAr: 'بوابة المريض الرقمية',
        titleEn: 'Digital Patient Portal',
        summaryAr: 'تجربة مريض شفافة من لحظة الحجز وحتى الدفع والمتابعة بعد الزيارة.',
        summaryEn: 'Transparent care from conflict-free online booking to live queue tracking and post-visit follow-up.',
        bulletsAr: [
            'حجز مواعيد بدون تضارب (حضوري أو فيديو) مع استمارة ما قبل الزيارة',
            'بطاقة موقعك المباشر في طابور الانتظار + رسوم مؤشرات النبض والسكر',
            'خزينة دائمة للتحاليل والأشعة مع ملخصات Vision AI',
            'دفع الفواتير أونلاين + طلب توصيل الأدوية وتجديد الروشتات',
        ],
        bulletsEn: [
            'Conflict-free slot booking (In-Person or Video) with digital pre-visit intake',
            'Live waiting room queue position card + 7-day vitals trend charts',
            'Persistent Lab & Radiology Vault with Vision AI extraction',
            'Online invoice checkout + home pharmacy delivery & refill requests',
        ],
        metricLabelAr: 'توافر الخدمة',
        metricLabelEn: 'Self-service access',
        metricValue: '24/7',
    },
    {
        id: 'manager',
        icon: 'monitoring',
        titleAr: 'الإدارة والتقارير المالية',
        titleEn: 'Clinic Operations & Finance',
        summaryAr: 'رؤية لحظية للإيرادات، عمولات الأطباء، المخزون، والامتثال الأمني.',
        summaryEn: 'Real-time oversight across revenue, clinician payroll commissions, pharmacy stock, and security.',
        bulletsAr: [
            'جدول مرئي متعدد الأطباء والغرف مع حجب الإجازات (OOO Blocks)',
            'حساب عمولات الأطباء والتسوية اليومية مع تصدير Excel/CSV بنقرة واحدة',
            'تبديل محرك الذكاء الاصطناعي عالمياً بين Gemini و Llama 3.3',
            'سجل مراجعة أمني كامل (Audit Trail) لتوثيق كل عملية حساسة',
        ],
        bulletsEn: [
            'Multi-doctor & room visual calendar with Out-of-Office blocks',
            'Configurable doctor commission payroll & 14-day reconciliation CSV export',
            'Clinic-wide AI provider switch (Google Gemini / Meta Llama 3.3)',
            'Searchable security Audit Trail logging critical clinical & admin actions',
        ],
        metricLabelAr: 'بوابات متكاملة',
        metricLabelEn: 'Unified role portals',
        metricValue: '04',
    },
    {
        id: 'reception',
        icon: 'desk',
        titleAr: 'مكتب الاستقبال وشاشة الانتظار',
        titleEn: 'Front Desk & Waiting Room TV',
        summaryAr: 'صلاحيات مخصصة لفريق الاستقبال لإدارة التدفق اليومي دون كشف التقارير المالية.',
        summaryEn: 'Dedicated reception workflow for check-ins and queue flow—isolated from sensitive financial settings.',
        bulletsAr: [
            'تسجيل وصول المرضى فورياً مع إشعار لحظي للطبيب',
            'إرسال تذكير واتساب جاهز بالعربي والإنجليزي بنقرة واحدة',
            'شاشة تلفزيون حية لصالة الانتظار (/display) لعرض الدور الحالي والقادم',
            'إضافة ملفات المرضى الجدد وإدارة حجوزات اليوم بسلاسة',
        ],
        bulletsEn: [
            'Instant patient check-in with real-time doctor notifications',
            'One-click bilingual WhatsApp appointment reminders',
            'Dedicated Reception Waiting Room TV display (/display)',
            'Fast new-patient onboarding and daily appointment coordination',
        ],
        metricLabelAr: 'شاشة انتظار حية',
        metricLabelEn: 'Live reception display',
        metricValue: '/display',
    },
];

export default function LandingPage() {
    const { language } = useLanguage();
    const isAr = language === 'ar';
    const [activePortal, setActivePortal] = useState('doctor');

    const current = PORTALS.find((p) => p.id === activePortal) || PORTALS[0];

    return (
        <div className="min-h-screen bg-[#f7fafb] dark:bg-[#071720] text-slate-900 dark:text-slate-100 transition-colors duration-200">
            {/* Top Navigation */}
            <header className="sticky top-0 z-50 bg-white/85 dark:bg-[#071720]/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-700 to-emerald-600 text-white flex items-center justify-center shadow-xs">
                            <span className="material-symbols-outlined text-2xl" aria-hidden="true">local_hospital</span>
                        </div>
                        <div>
                            <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white block leading-none">
                                NMU Clinic
                            </span>
                            <span className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400">
                                {isAr ? 'منصة الإدارة السريرية' : 'Clinical Healthcare OS'}
                            </span>
                        </div>
                    </div>

                    <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600 dark:text-slate-300">
                        <a href="#portals" className="hover:text-cyan-700 dark:hover:text-cyan-400 transition-colors">
                            {isAr ? 'البوابات' : 'Portals'}
                        </a>
                        <a href="#capabilities" className="hover:text-cyan-700 dark:hover:text-cyan-400 transition-colors">
                            {isAr ? 'المميزات' : 'Capabilities'}
                        </a>
                        <a href="#pricing" className="hover:text-cyan-700 dark:hover:text-cyan-400 transition-colors">
                            {isAr ? 'الباقات والأسعار' : 'Pricing'}
                        </a>
                        <Link to="/display" className="hover:text-cyan-700 dark:hover:text-cyan-400 transition-colors">
                            {isAr ? 'شاشة الانتظار' : 'Waiting TV'}
                        </Link>
                        <a href="/presentation.html" className="hover:text-cyan-700 dark:hover:text-cyan-400 transition-colors">
                            {isAr ? 'العرض التقديمي' : 'Presentation'}
                        </a>
                    </nav>

                    <div className="flex items-center gap-2">
                        <LanguageToggle />
                        <ThemeToggle />
                        <Link
                            to="/login"
                            className="h-11 px-5 rounded-xl bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors shadow-xs"
                        >
                            <span>{isAr ? 'دخول المنصة' : 'Sign In'}</span>
                            <span className="material-symbols-outlined text-lg" aria-hidden="true">login</span>
                        </Link>
                    </div>
                </div>
            </header>

            {/* Hero Section */}
            <section className="relative overflow-hidden border-b border-slate-200/70 dark:border-slate-800/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-12 gap-12 items-center">
                    <div className="lg:col-span-7 space-y-6">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200/80 dark:border-cyan-800/70 text-cyan-800 dark:text-cyan-300 text-xs font-bold">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            <span>
                                {isAr
                                    ? 'منصة عيادات ذكية • عربي RTL وإنجليزي LTR'
                                    : 'Bilingual Clinical Platform • Arabic RTL & English LTR'}
                            </span>
                        </div>

                        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1] text-slate-900 dark:text-white">
                            {isAr
                                ? 'إدارة عيادتك بالكامل في مساحة عمل طبية واحدة هادئة وذكية.'
                                : 'Run your entire clinic in one calm, intelligent clinical workspace.'}
                        </h1>

                        <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                            {isAr
                                ? 'اربط المرضى، الأطباء، الاستقبال، والإدارة في نظام سحابي لحظي يشمل الحجز بدون تضارب، مكالمات الفيديو، قوالب SOAP الصوتية، فحص التعارضات الدوائية بالذكاء الاصطناعي، وروشتات PDF موثقة برمز QR.'
                                : 'Unify patients, doctors, front desk reception, and administration in real time—with conflict-free scheduling, embedded telehealth, Voice-to-SOAP charting, AI drug-safety checks, and QR-verified PDFs.'}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            <Link
                                to="/login"
                                className="h-12 px-6 rounded-xl bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors"
                            >
                                <span>{isAr ? 'ابدأ التجربة الآن' : 'Launch Clinic Portal'}</span>
                                <span className="material-symbols-outlined text-lg" aria-hidden="true">arrow_forward</span>
                            </Link>
                            <Link
                                to="/display"
                                className="h-12 px-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-cyan-500 text-slate-800 dark:text-slate-100 text-sm font-bold inline-flex items-center gap-2 transition-colors"
                            >
                                <span className="material-symbols-outlined text-lg text-cyan-700 dark:text-cyan-400" aria-hidden="true">tv</span>
                                <span>{isAr ? 'شاشة صالة الانتظار' : 'Live Waiting TV'}</span>
                            </Link>
                            <a
                                href="/presentation.html"
                                className="h-12 px-5 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold inline-flex items-center gap-2 transition-colors"
                            >
                                <span className="material-symbols-outlined text-lg" aria-hidden="true">slideshow</span>
                                <span>{isAr ? 'العرض التفاعلي' : 'Interactive Deck'}</span>
                            </a>
                        </div>
                    </div>

                    {/* Live Clinical Console Preview Card */}
                    <div className="lg:col-span-5">
                        <div className="rounded-2xl bg-[#071720] text-white border border-cyan-800/40 shadow-2xl overflow-hidden">
                            <div className="px-5 py-3.5 bg-[#0b202c] border-b border-cyan-900/50 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                                    <span className="text-xs font-bold text-cyan-200">
                                        {isAr ? 'بيئة تشغيل حية — Firebase Cloud' : 'Live Production Environment'}
                                    </span>
                                </div>
                                <span className="text-[11px] font-semibold text-slate-400 tabular-nums">v2.0 EHR</span>
                            </div>

                            <div className="p-6 space-y-4">
                                {/* Allergy Safety Banner Preview */}
                                <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-800/60 flex items-center gap-3">
                                    <span className="material-symbols-outlined text-red-400 text-xl" aria-hidden="true">warning</span>
                                    <div className="text-xs">
                                        <p className="font-extrabold text-red-200">
                                            {isAr ? 'تنبيه حساسية دوائية' : 'Allergy Safety Guard'}
                                        </p>
                                        <p className="text-red-300/90 mt-0.5">Penicillin • Mild Hypertension</p>
                                    </div>
                                </div>

                                {/* Key Live Stats */}
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                                        <p className="text-[11px] text-slate-400 font-semibold">
                                            {isAr ? 'البوابات المفعّلة' : 'Role Portals'}
                                        </p>
                                        <p className="text-2xl font-extrabold text-cyan-300 tabular-nums mt-1">4</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            {isAr ? 'طبيب • مريض • استقبال • مدير' : 'Doctor • Patient • Front Desk • Admin'}
                                        </p>
                                    </div>
                                    <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                                        <p className="text-[11px] text-slate-400 font-semibold">
                                            {isAr ? 'محرك AI المزدوج' : 'Dual AI Engine'}
                                        </p>
                                        <p className="text-2xl font-extrabold text-emerald-400 mt-1">Gemini</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">+ Llama 3.3 Serverless Proxy</p>
                                    </div>
                                </div>

                                <div className="p-4 rounded-xl bg-cyan-950/60 border border-cyan-800/50 flex items-center justify-between gap-3">
                                    <div>
                                        <p className="text-xs font-bold text-white">
                                            {isAr ? 'جلسة كشف عن بُعد جاهزة' : 'Telehealth Video Room Ready'}
                                        </p>
                                        <p className="text-[11px] text-cyan-200/80 mt-0.5">
                                            {isAr ? 'مكالمة مشفرة داخل التطبيق + روشتة QR' : 'In-app encrypted call + QR PDF Rx'}
                                        </p>
                                    </div>
                                    <span className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                                        <span className="material-symbols-outlined" aria-hidden="true">videocam</span>
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Interactive Portal Explorer */}
            <section id="portals" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-8">
                <div className="max-w-2xl">
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'أربع بوابات متخصصة في نظام واحد' : 'Four Dedicated Portals, One Clinical System'}
                    </h2>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
                        {isAr
                            ? 'اختر أي دور لاستعراض الأدوات المصممة خصيصاً لطريقة عمله اليومية.'
                            : 'Select a role to inspect the exact workflow built for each team member.'}
                    </p>
                </div>

                {/* Role Tabs */}
                <div className="flex flex-wrap gap-2">
                    {PORTALS.map((p) => {
                        const isActive = p.id === activePortal;
                        return (
                            <button
                                key={p.id}
                                type="button"
                                onClick={() => setActivePortal(p.id)}
                                className={`h-11 px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 border transition-colors ${
                                    isActive
                                        ? 'bg-cyan-700 text-white border-cyan-700 shadow-xs'
                                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-cyan-500'
                                }`}
                            >
                                <span className="material-symbols-outlined text-lg" aria-hidden="true">{p.icon}</span>
                                <span>{isAr ? p.titleAr : p.titleEn}</span>
                            </button>
                        );
                    })}
                </div>

                {/* Active Portal Detail Panel */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 sm:p-8 grid lg:grid-cols-12 gap-8 items-center shadow-xs">
                    <div className="lg:col-span-8 space-y-5">
                        <div>
                            <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                                {isAr ? current.titleAr : current.titleEn}
                            </h3>
                            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-1.5">
                                {isAr ? current.summaryAr : current.summaryEn}
                            </p>
                        </div>

                        <ul className="grid sm:grid-cols-2 gap-3">
                            {(isAr ? current.bulletsAr : current.bulletsEn).map((item, idx) => (
                                <li
                                    key={idx}
                                    className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200"
                                >
                                    <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-lg shrink-0 mt-0.5" aria-hidden="true">
                                        check_circle
                                    </span>
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="lg:col-span-4 rounded-2xl bg-gradient-to-br from-cyan-900 to-slate-900 text-white p-7 space-y-5">
                        <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center text-cyan-300">
                            <span className="material-symbols-outlined text-2xl" aria-hidden="true">{current.icon}</span>
                        </div>
                        <div>
                            <p className="text-xs font-semibold text-cyan-200/80">
                                {isAr ? current.metricLabelAr : current.metricLabelEn}
                            </p>
                            <p className="text-4xl font-extrabold tabular-nums mt-1">{current.metricValue}</p>
                        </div>
                        <Link
                            to="/login"
                            className="w-full h-11 rounded-xl bg-white text-cyan-950 hover:bg-cyan-50 text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                        >
                            <span>{isAr ? 'تسجيل الدخول للتجربة' : 'Sign In to Try'}</span>
                            <span className="material-symbols-outlined text-base" aria-hidden="true">login</span>
                        </Link>
                    </div>
                </div>
            </section>

            {/* Core Technical Capabilities */}
            <section id="capabilities" className="border-t border-slate-200/70 dark:border-slate-800/80 bg-white dark:bg-slate-950/40">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {[
                        {
                            icon: 'qr_code_2',
                            titleAr: 'روشتات وإيصالات QR',
                            titleEn: 'QR-Verified PDFs',
                            descAr: 'توليد فوري لروشتات وإيصالات A4 موثقة برمز تحقق فريد.',
                            descEn: 'Instant branded A4 prescriptions and payment receipts with verification QR codes.',
                        },
                        {
                            icon: 'biotech',
                            titleAr: 'خزينة التحاليل والأشعة',
                            titleEn: 'Lab & Radiology Vault',
                            descAr: 'أرشيف دائم للتحاليل والصور مع استخراج نتائج تلقائي بـ Vision AI.',
                            descEn: 'Permanent diagnostic archive with automatic Vision AI clinical extraction.',
                        },
                        {
                            icon: 'shield_lock',
                            titleAr: 'أمان وصلاحيات دقيقة',
                            titleEn: 'Role-Based Security',
                            descAr: 'قواعد Firebase محكمة، سجل مراجعة أمني، ووكيل AI خادمي لحماية المفاتيح.',
                            descEn: 'Firebase security rules, full audit trail, and server-side AI proxy.',
                        },
                        {
                            icon: 'install_mobile',
                            titleAr: 'تطبيق PWA قابل للتثبيت',
                            titleEn: 'Installable Mobile PWA',
                            descAr: 'يعمل كتطبيق مستقل على iOS وAndroid وسطح المكتب بسرعة فائقة.',
                            descEn: 'Installs cleanly on iOS, Android, and desktop with offline shell caching.',
                        },
                    ].map((cap) => (
                        <div
                            key={cap.icon}
                            className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 space-y-3"
                        >
                            <div className="w-11 h-11 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 flex items-center justify-center">
                                <span className="material-symbols-outlined text-2xl" aria-hidden="true">{cap.icon}</span>
                            </div>
                            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                                {isAr ? cap.titleAr : cap.titleEn}
                            </h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                {isAr ? cap.descAr : cap.descEn}
                            </p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Commercial SaaS Pricing — Sell the Core First, Upsell AI Pro */}
            <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
                <div className="max-w-2xl">
                    <span className="inline-block px-3 py-1 rounded-full bg-[#EAF4FB] dark:bg-sky-950/60 text-[#1E6FA8] dark:text-sky-300 text-xs font-bold mb-3">
                        {isAr ? 'خطط مرنة لكل عيادة' : 'Transparent Clinic Pricing'}
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'ابدأ بالأساسيات التشغيلية، وارتقِ بمساعد AI وقتما تشاء' : 'Start with Core Clinic Operations, Upsell AI Drafts When Ready'}
                    </h2>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
                        {isAr
                            ? 'جميع ميزات الذكاء الاصطناعي في باقة Pro مصممة كمسودات خاضعة لمراجعة واعتماد الطبيب المختص فقط.'
                            : 'All Pro AI capabilities generate doctor-reviewed drafts only—never autonomous medical advice.'}
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {['base', 'pro', 'enterprise'].map((key) => {
                        const tier = PLAN_TIERS[key];
                        const isPro = key === 'pro';
                        return (
                            <div
                                key={key}
                                className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 border ${
                                    isPro
                                        ? 'bg-white dark:bg-slate-900 border-[#2E7EB8] ring-2 ring-[#2E7EB8]/20 shadow-lg'
                                        : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 shadow-xs'
                                }`}
                            >
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between gap-2">
                                        <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                                            {isAr ? tier.nameAr : tier.nameEn}
                                        </h3>
                                        {isPro && (
                                            <span className="px-2.5 py-0.5 rounded-full bg-[#2E7EB8] text-white text-[10px] font-bold uppercase">
                                                {isAr ? 'الأكثر طلباً' : 'Pro Upsell'}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-baseline gap-1.5">
                                        <span className="text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                                            {tier.priceEgp ? `${tier.priceEgp.toLocaleString()} EGP` : isAr ? 'مخصص' : 'Custom'}
                                        </span>
                                        {tier.priceEgp && (
                                            <span className="text-xs font-semibold text-slate-500">
                                                {isAr ? '/ شهرياً' : '/ month'}
                                            </span>
                                        )}
                                    </div>

                                    <ul className="space-y-2.5 pt-2">
                                        {(isAr ? tier.featuresAr : tier.featuresEn).map((feat, idx) => (
                                            <li key={idx} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
                                                <span className="material-symbols-outlined text-[#28B485] text-lg shrink-0 mt-0.5" aria-hidden="true">
                                                    check_circle
                                                </span>
                                                <span>{feat}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <Link
                                    to="/login"
                                    className={`w-full h-11 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                                        isPro
                                            ? 'bg-[#2E7EB8] hover:bg-[#24699C] text-white'
                                            : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white'
                                    }`}
                                >
                                    <span>{isAr ? 'ابدأ التجربة الآن' : 'Get Started'}</span>
                                    <span className="material-symbols-outlined text-base" aria-hidden="true">arrow_forward</span>
                                </Link>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* Footer */}
            <footer className="border-t border-slate-200/70 dark:border-slate-800/80 py-8">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <span>© {new Date().getFullYear()} NMU Clinic Healthcare Systems</span>
                    <div className="flex items-center gap-5 font-semibold">
                        <Link to="/login" className="hover:text-cyan-700 dark:hover:text-cyan-400">
                            {isAr ? 'تسجيل الدخول' : 'Sign In'}
                        </Link>
                        <Link to="/display" className="hover:text-cyan-700 dark:hover:text-cyan-400">
                            {isAr ? 'شاشة الانتظار' : 'Waiting TV'}
                        </Link>
                        <a href="/presentation.html" className="hover:text-cyan-700 dark:hover:text-cyan-400">
                            {isAr ? 'العرض التقديمي' : 'Presentation'}
                        </a>
                    </div>
                </div>
            </footer>
        </div>
    );
}
