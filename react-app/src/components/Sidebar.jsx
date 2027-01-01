import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';

export default function Sidebar({ roleTitle, roleSubtitle, navItems, userProfile, handleLogout, isOpen, setIsOpen, profilePath }) {
    const { language, t } = useLanguage();
    const isRTL = language === 'ar';
    const navigate = useNavigate();

    const displayName =
        !isRTL && userProfile?.fullName === 'مدير النظام'
            ? 'System Admin'
            : userProfile?.fullName || (isRTL ? 'مستخدم' : 'User');

    const initials = (displayName || 'NM')
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase();

    return (
        <>
            {/* Mobile Backdrop */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-[60] lg:hidden transition-opacity duration-200"
                    onClick={() => setIsOpen(false)}
                    aria-hidden="true"
                />
            )}

            <aside
                aria-label={roleTitle}
                className={`fixed top-0 bottom-0 ${isRTL ? 'right-0 border-l' : 'left-0 border-r'} w-[264px] bg-white dark:bg-[#0f172a] border-[#E6ECF2] dark:border-slate-800/90 flex flex-col z-[70] transition-transform duration-200 ease-out ${
                    isOpen
                        ? 'translate-x-0 shadow-2xl'
                        : isRTL
                        ? 'translate-x-full lg:translate-x-0'
                        : '-translate-x-full lg:translate-x-0'
                }`}
            >
                {/* Brand Header — single crisp line like CareSync Clinic */}
                <div className="h-16 px-5 flex items-center justify-between border-b border-[#E6ECF2] dark:border-slate-800/90 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#2E86AB] to-[#24B493] flex items-center justify-center text-white shrink-0 shadow-xs">
                            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572" fill="currentColor" fillOpacity="0.18" />
                                <path d="M6 12h3l1.5 -3l3 6l1.5 -3h3" />
                            </svg>
                        </div>
                        <h2 className="text-[18px] font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                            {t('clinic_name')}
                        </h2>
                    </div>

                    <button
                        type="button"
                        onClick={() => setIsOpen(false)}
                        aria-label={t('close_menu')}
                        className="lg:hidden w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <span className="material-symbols-outlined text-xl" aria-hidden="true">close</span>
                    </button>
                </div>

                {/* Navigation Links — exact CareSync vertical rhythm */}
                <nav className="flex-1 px-3 py-3.5 space-y-0.5 overflow-y-auto">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            onClick={() => setIsOpen(false)}
                            className={({ isActive }) =>
                                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] transition-colors duration-150 ${
                                    isActive
                                        ? 'bg-[#EAF4FB] dark:bg-sky-950/60 text-[#1E6FA8] dark:text-sky-300 font-bold'
                                        : 'text-slate-600 dark:text-slate-400 font-medium hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                                }`
                            }
                        >
                            {({ isActive }) => (
                                <>
                                    <span
                                        className={`material-symbols-outlined text-[19px] shrink-0 ${
                                            isActive
                                                ? 'text-[#2E7EB8] dark:text-sky-400'
                                                : 'text-slate-500 dark:text-slate-500'
                                        }`}
                                        aria-hidden="true"
                                    >
                                        {item.icon}
                                    </span>
                                    <span className="truncate">{item.name}</span>
                                </>
                            )}
                        </NavLink>
                    ))}
                </nav>

                {/* Bottom Pinned User Profile + Online Pill + Sign Out */}
                <div className="p-3.5 border-t border-[#E6ECF2] dark:border-slate-800/90 bg-white dark:bg-[#0f172a] shrink-0">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => profilePath && navigate(profilePath)}
                            className="flex items-center gap-2.5 min-w-0 text-start hover:opacity-85 transition-opacity"
                        >
                            <div className="relative shrink-0">
                                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#2E7EB8]/15 to-[#28B485]/20 border border-[#2E7EB8]/20 text-[#1E6FA8] dark:text-sky-300 font-extrabold text-xs flex items-center justify-center">
                                    {initials}
                                </div>
                                <span className="absolute bottom-0 end-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0f172a]" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[13px] font-bold text-slate-900 dark:text-white truncate leading-tight">
                                    {displayName}
                                </p>
                                <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 truncate">
                                    {roleSubtitle}
                                </p>
                            </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold border border-emerald-200/70 dark:border-emerald-900/50">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                {isRTL ? 'متصل' : 'Online'}
                            </span>
                            <button
                                type="button"
                                onClick={handleLogout}
                                title={t('logout')}
                                aria-label={t('logout')}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                            >
                                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">logout</span>
                            </button>
                        </div>
                    </div>
                </div>
            </aside>
        </>
    );
}
