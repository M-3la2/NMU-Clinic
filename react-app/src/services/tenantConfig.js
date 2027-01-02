// Commercial SaaS Tier & Tenant Configuration
// Base Plan: Booking + Billing/Commissions + WhatsApp Reminders + QR PDFs
// Pro Plan: Unlocks AI Voice-to-SOAP, Pre-Visit AI Brief, Vision AI, and Drug Interaction Guard (Doctor-Reviewed Drafts)

export const PLAN_TIERS = {
    base: {
        id: 'base',
        nameEn: 'Base — Clinic Core',
        nameAr: 'الباقة الأساسية — تشغيل العيادة',
        priceEgp: 1490,
        featuresEn: [
            'Conflict-free booking & multi-room calendar',
            'Billing, invoices & doctor commission payroll',
            'One-click bilingual WhatsApp reminders',
            'QR-verified PDF prescriptions & receipts',
            'Patient portal & Waiting Room TV display',
        ],
        featuresAr: [
            'حجز مواعيد بدون تضارب وجدول غرف وأطباء مرئي',
            'الفواتير، التسوية اليومية، وحساب عمولات الأطباء',
            'تذكيرات واتساب ثنائية اللغة بنقرة واحدة',
            'روشتات وإيصالات PDF موثقة برمز QR',
            'بوابة المريض وشاشة قاعة الانتظار المباشرة',
        ],
    },
    pro: {
        id: 'pro',
        nameEn: 'Pro — AI Clinical Suite',
        nameAr: 'باقة Pro — المساعد السريري الذكي',
        priceEgp: 2990,
        featuresEn: [
            'Everything in Base Plan',
            'AI Voice-to-SOAP charting drafts (AR / EN)',
            'Pre-Visit AI patient summary drafts',
            'Vision AI lab & radiology draft extraction',
            'AI Drug-Interaction Guard (doctor-reviewed)',
        ],
        featuresAr: [
            'كل مميزات الباقة الأساسية',
            'مسودات التوثيق الصوتي Voice-to-SOAP (عربي / إنجليزي)',
            'ملخصات ذكية قبل الكشف (خاضعة لمراجعة الطبيب)',
            'استخراج مسودات التحاليل والأشعة بـ Vision AI',
            'فحص التعارضات الدوائية (مسودة تعتمد من الطبيب)',
        ],
    },
    enterprise: {
        id: 'enterprise',
        nameEn: 'Enterprise — Multi-Branch',
        nameAr: 'المؤسسات — متعدد الفروع',
        priceEgp: null,
        featuresEn: [
            'Dedicated PostgreSQL (Supabase) clinic isolation (RLS)',
            'Automated daily & Point-in-Time Recovery backups',
            'Multi-branch analytics & custom clinic domain',
            'Priority onboarding & SLA support',
        ],
        featuresAr: [
            'عزل كامل لبيانات كل عيادة على PostgreSQL (RLS)',
            'نسخ احتياطي يومي تلقائي واستعادة لحظية (PITR)',
            'تحليلات متعددة الفروع ونطاق خاص بالعيادة',
            'تدريب الفريق ودعم فني ذو أولوية (SLA)',
        ],
    },
};

export function isProPlan(planTier) {
    return planTier === 'pro' || planTier === 'enterprise';
}
