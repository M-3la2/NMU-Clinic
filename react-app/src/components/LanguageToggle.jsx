import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';

export default function LanguageToggle() {
    const { language, toggleLanguage } = useLanguage();
    const label = language === 'ar' ? 'Switch to English' : 'التبديل إلى العربية';

    return (
        <button
            type="button"
            onClick={toggleLanguage}
            aria-label={label}
            title={label}
            className="h-11 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-cyan-700 dark:hover:text-cyan-400 hover:border-cyan-300 dark:hover:border-cyan-800 transition-colors shadow-xs text-xs font-bold"
        >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">language</span>
            <span className="uppercase tracking-wider">{language === 'ar' ? 'EN' : 'AR'}</span>
        </button>
    );
}
