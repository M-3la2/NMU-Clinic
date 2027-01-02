import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';

/**
 * Reusable clinical liability banner displayed on every AI-assisted feature.
 * Clearly positions AI outputs as doctor-reviewed drafts, never autonomous medical advice.
 */
export function AIDraftBanner({ compact = false, variant = 'clinical' }) {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const copy =
        variant === 'patient'
            ? isAr
                ? 'معلومات إرشادية عامة فقط — ليست تشخيصاً أو وصفة طبية. استشر طبيباً مرخصاً قبل تناول أي دواء.'
                : 'General wellness information only — not a medical diagnosis or prescription. Always consult a licensed physician.'
            : isAr
            ? 'مسودة ذكاء اصطناعي — تتطلب مراجعة واعتماد الطبيب المختص قبل الحفظ أو الصرف. ليست قراراً طبياً مستقلاً.'
            : 'AI-Generated Draft — Requires licensed physician review & verification before saving. Not autonomous medical advice.';

    return (
        <div
            role="note"
            className={`flex items-start gap-2 rounded-xl border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 ${
                compact ? 'px-3 py-2 text-[11px]' : 'px-3.5 py-2.5 text-xs'
            }`}
        >
            <span className="material-symbols-outlined text-amber-600 dark:text-amber-400 text-base shrink-0 mt-0.5" aria-hidden="true">
                verified_user
            </span>
            <span className="font-semibold leading-snug">{copy}</span>
        </div>
    );
}

/**
 * Inline upsell card when a clinic is on the Base Plan and accesses a Pro AI feature.
 */
export function ProUpsellNotice({ featureName, onUpgradeClick }) {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    return (
        <div className="p-4 rounded-xl border border-[#2E7EB8]/30 bg-[#EAF4FB]/70 dark:bg-sky-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
                <span className="material-symbols-outlined text-[#2E7EB8] dark:text-sky-400 text-xl shrink-0" aria-hidden="true">
                    workspace_premium
                </span>
                <div>
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {isAr ? `ميزة Pro: ${featureName}` : `Pro Tier Feature: ${featureName}`}
                    </p>
                    <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                        {isAr
                            ? 'عيادتك تعمل حالياً على الباقة الأساسية (Base). قم بالترقية إلى باقة Pro لتفعيل مسودات الذكاء الاصطناعي.'
                            : 'Your clinic is on the Base Plan. Upgrade to Pro in Settings to unlock doctor-reviewed AI drafts.'}
                    </p>
                </div>
            </div>
            {onUpgradeClick && (
                <button
                    type="button"
                    onClick={onUpgradeClick}
                    className="h-8 px-3.5 rounded-lg bg-[#2E7EB8] hover:bg-[#24699C] text-white text-xs font-bold shrink-0 transition-colors"
                >
                    {isAr ? 'الترقية إلى Pro' : 'Upgrade to Pro'}
                </button>
            )}
        </div>
    );
}
