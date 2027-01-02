import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import ThemeToggle from './ThemeToggle';
import LanguageToggle from './LanguageToggle';
import NotificationBell from './NotificationBell';

const BRANCHES = [
    { id: 'main-a', en: 'Main Branch - Clinic A', ar: 'الفرع الرئيسي - عيادة أ' },
    { id: 'branch-b', en: 'Branch B - Outpatient', ar: 'الفرع الثاني - العيادات الخارجية' },
    { id: 'telehealth', en: 'Telehealth Hub', ar: 'مركز الاستشارات عن بُعد' },
];

export default function TopHeader({
    onOpenSidebar,
    navItems = [],
    ctaLabel,
    ctaPath,
    showBranch = true,
}) {
    const { language, t } = useLanguage();
    const isAr = language === 'ar';
    const navigate = useNavigate();

    const [query, setQuery] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const [branch, setBranch] = useState(() => localStorage.getItem('pulsedesk_branch') || 'main-a');
    const [now, setNow] = useState(() => new Date());
    const inputRef = useRef(null);
    const dropdownRef = useRef(null);

    // Live clock (updates every 30s)
    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 30000);
        return () => clearInterval(timer);
    }, []);

    // Ctrl+K / Cmd+K shortcut to focus global command search
    useEffect(() => {
        const onKeyDown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                inputRef.current?.focus();
                setSearchOpen(true);
            } else if (e.key === 'Escape') {
                setSearchOpen(false);
                inputRef.current?.blur();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    // Close search dropdown on outside click
    useEffect(() => {
        const onClick = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setSearchOpen(false);
            }
        };
        document.addEventListener('mousedown', onClick);
        return () => document.removeEventListener('mousedown', onClick);
    }, []);

    const handleBranchChange = (val) => {
        setBranch(val);
        localStorage.setItem('pulsedesk_branch', val);
    };

    const filteredNav = query.trim()
        ? navItems.filter((item) => item.name.toLowerCase().includes(query.toLowerCase()))
        : navItems.slice(0, 6);

    const formattedDateTime = now.toLocaleString(isAr ? 'ar-EG' : 'en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });

    return (
        <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#0f172a]/95 backdrop-blur-md border-b border-[#E6ECF2] dark:border-slate-800/90 px-4 sm:px-6 flex items-center justify-between gap-3">
            {/* Left / Start: Mobile Menu + Global Ctrl+K Search */}
            <div className="flex items-center gap-3 flex-1 max-w-md min-w-0">
                <button
                    type="button"
                    onClick={onOpenSidebar}
                    aria-label={t('open_menu')}
                    className="lg:hidden w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0"
                >
                    <span className="material-symbols-outlined text-xl" aria-hidden="true">menu</span>
                </button>

                <div ref={dropdownRef} className="relative flex-1 min-w-0">
                    <span
                        className="material-symbols-outlined absolute start-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px] pointer-events-none"
                        aria-hidden="true"
                    >
                        search
                    </span>
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onFocus={() => setSearchOpen(true)}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setSearchOpen(true);
                        }}
                        placeholder={
                            isAr
                                ? 'ابحث عن مريض، موعد، سجل طبي (Ctrl + K)'
                                : 'Search patients, appointments, medical records (Ctrl + K)'
                        }
                        className="w-full h-9.5 bg-[#F8FAFC] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 rounded-lg ps-9 pe-3 text-xs sm:text-[13px] text-slate-700 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#2E7EB8] focus:ring-2 focus:ring-[#2E7EB8]/15 transition-all"
                    />

                    {searchOpen && (
                        <div className="absolute top-full start-0 end-0 mt-1.5 bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl shadow-xl py-1.5 z-50 max-h-72 overflow-y-auto">
                            <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                {isAr ? 'الانتقال السريع' : 'Quick Jump'}
                            </p>
                            {filteredNav.length === 0 ? (
                                <p className="px-3 py-3 text-xs text-slate-400 text-center">
                                    {isAr ? 'لا توجد نتائج مطابقة' : 'No matching sections'}
                                </p>
                            ) : (
                                filteredNav.map((item) => (
                                    <button
                                        key={item.path}
                                        type="button"
                                        onClick={() => {
                                            navigate(item.path);
                                            setSearchOpen(false);
                                            setQuery('');
                                        }}
                                        className="w-full px-3 py-2 flex items-center gap-2.5 text-start text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#EAF4FB] dark:hover:bg-sky-950/50 hover:text-[#1E6FA8] dark:hover:text-sky-300 transition-colors"
                                    >
                                        <span className="material-symbols-outlined text-[17px] text-slate-400" aria-hidden="true">
                                            {item.icon}
                                        </span>
                                        <span>{item.name}</span>
                                    </button>
                                ))
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Right / End: Branch Pill, Live Timestamp, Controls, Primary CTA */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                {showBranch && (
                    <div className="hidden xl:flex items-center gap-1.5 h-9 px-2.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <span className="material-symbols-outlined text-[16px] text-slate-500" aria-hidden="true">
                            apartment
                        </span>
                        <select
                            aria-label={isAr ? 'اختر الفرع' : 'Select branch'}
                            value={branch}
                            onChange={(e) => handleBranchChange(e.target.value)}
                            className="bg-transparent outline-none text-xs font-semibold text-slate-700 dark:text-slate-200 pe-1"
                        >
                            {BRANCHES.map((b) => (
                                <option key={b.id} value={b.id} className="bg-white dark:bg-slate-900">
                                    {isAr ? b.ar : b.en}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                <span className="hidden 2xl:inline-block text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums px-1.5">
                    {formattedDateTime}
                </span>

                <div className="hidden md:block h-5 w-px bg-slate-200 dark:bg-slate-800" />

                <NotificationBell />
                <LanguageToggle />
                <ThemeToggle />

                {ctaLabel && ctaPath && (
                    <button
                        type="button"
                        onClick={() => navigate(ctaPath)}
                        className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#2E7EB8] hover:bg-[#24699C] text-white text-xs font-bold shadow-xs transition-colors shrink-0"
                    >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
                        <span>{ctaLabel}</span>
                    </button>
                )}
            </div>
        </header>
    );
}
