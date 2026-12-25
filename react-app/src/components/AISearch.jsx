import React, { useState } from 'react';
import { smartSearch } from '../services/ai_service';
import { useLanguage } from '../contexts/LanguageContext';

export default function AISearch({ contextData, placeholder, role }) {
    const [query, setQuery] = useState('');
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const { t, language } = useLanguage();
    const isAr = language === 'ar';

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!query.trim()) return;

        setLoading(true);
        try {
            const response = await smartSearch(query, contextData, role);
            setResult(response);
        } catch {
            setResult(isAr ? 'عذراً، حدث خطأ أثناء معالجة طلبك.' : 'Sorry, an error occurred while processing your query.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="w-full">
            <form onSubmit={handleSearch} className="relative flex items-center">
                <span
                    className="material-symbols-outlined text-cyan-700 dark:text-cyan-400 text-xl absolute start-4 pointer-events-none"
                    aria-hidden="true"
                >
                    auto_awesome
                </span>
                <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={placeholder || t('search')}
                    aria-label={placeholder || t('search')}
                    className="w-full h-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl ps-12 pe-28 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 outline-none transition-colors text-sm font-medium text-slate-800 dark:text-slate-100 shadow-xs"
                />
                <button
                    type="submit"
                    disabled={loading || !query.trim()}
                    className="absolute end-1.5 h-9 px-4 bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                    {loading ? (
                        <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                        <span className="material-symbols-outlined text-base" aria-hidden="true">search</span>
                    )}
                    <span>{isAr ? 'تحليل' : 'Ask AI'}</span>
                </button>
            </form>

            {result && (
                <div className="mt-3 p-5 bg-cyan-950 dark:bg-slate-900 text-white border border-cyan-800/60 dark:border-slate-700 rounded-2xl shadow-lg animate-fade-in">
                    <div className="flex items-center justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2 text-cyan-300 text-xs font-bold">
                            <span className="material-symbols-outlined text-base" aria-hidden="true">neurology</span>
                            <span>{isAr ? 'تحليل المساعد الذكي' : 'AI Assistant Insight'}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setResult(null)}
                            aria-label={isAr ? 'إغلاق' : 'Dismiss'}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                        >
                            <span className="material-symbols-outlined text-base" aria-hidden="true">close</span>
                        </button>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-100 whitespace-pre-line">
                        {result._error === 'rate_limit'
                            ? isAr
                                ? 'عذراً، تجاوزنا حد الطلبات المسموح به حالياً. يرجى الانتظار دقيقة واحدة.'
                                : 'Rate limit reached. Please wait a minute and try again.'
                            : typeof result === 'object'
                            ? result.summary || result.analysis || JSON.stringify(result)
                            : result}
                    </p>
                    {typeof result === 'object' && !result._error && result.warnings?.length > 0 && (
                        <ul className="mt-3 pt-3 border-t border-white/10 text-xs text-amber-200 space-y-1">
                            {result.warnings.map((w, i) => (
                                <li key={i}>• {w}</li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
}
