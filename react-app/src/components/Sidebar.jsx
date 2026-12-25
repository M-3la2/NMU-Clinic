import React from 'react';
import { NavLink } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';

export default function Sidebar({ roleTitle, roleSubtitle, navItems, userProfile, handleLogout, isOpen, setIsOpen }) {
    const { language, t } = useLanguage();
    const isRTL = language === 'ar';

    const displayName =
        !isRTL && userProfile?.fullName === 'مدير النظام'
            ? 'System Admin'
            : userProfile?.fullName || '...';

    const initials = (displayName === '...' ? 'NM' : displayName)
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
                    className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-[60] lg:hidden transition-opacity duration-200"
                    onClick={() => setIsOpen(false)}
                    aria-hidden="true"
                />
            )}

            <aside
                aria-label={roleTitle}
                className={`fixed top-0 bottom-0 ${isRTL ? 'right-0 border-l' : 'left-0 border-r'} w-[264px] bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 flex flex-col z-[70] transition-transform duration-200 ease-out ${
                    isOpen
                        ? 'translate-x-0 shadow-2xl'
                        : isRTL
                        ? 'translate-x-full lg:translate-x-0'
                        : '-translate-x-full lg:translate-x-0'
                }`}
            >
                {/* Brand Header */}
                <div className="h-[72px] px-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-cyan-700 dark:bg-cyan-600 flex items-center justify-center text-white shrink-0 shadow-xs">
                            <span className="material-symbols-outlined text-2xl" aria-hidden="true">local_hospital</span>
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                                {t('clinic_name')}
                            </h2>
                            <p className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400 truncate">
                                {roleTitle}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setIsOpen(false)}
                        aria-label={t('close_menu')}
                        className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <span className="material-symbols-outlined text-xl" aria-hidden="true">close</span>
                    </button>
                </div>

                {/* User Summary Card */}
                <div className="px-4 py-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800">
                        <div className="w-10 h-10 rounded-xl bg-cyan-100 dark:bg-cyan-950 text-cyan-800 dark:text-cyan-300 font-bold text-sm flex items-center justify-center shrink-0">
                            {initials}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {displayName}
                            </p>
                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                                {roleSubtitle}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Navigation Links */}
                <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            onClick={() => setIsOpen(false)}
                            className={({ isActive }) =>
                                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-150 ${
                                    isActive
                                        ? 'bg-cyan-50 dark:bg-cyan-950/70 text-cyan-800 dark:text-cyan-300 border border-cyan-200/70 dark:border-cyan-800/60'
                                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
                                }`
                            }
                        >
                            {({ isActive }) => (
                                <>
                                    <span
                                        className={`material-symbols-outlined text-[20px] ${
                                            isActive ? 'text-cyan-700 dark:text-cyan-400' : 'text-slate-400 dark:text-slate-500'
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

                {/* Sign Out */}
                <div className="p-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center justify-center gap-2.5 h-11 px-4 text-sm font-semibold text-red-600 dark:text-red-400 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-600 hover:text-white dark:hover:bg-red-600 dark:hover:text-white rounded-xl transition-colors duration-150"
                    >
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">logout</span>
                        <span>{t('logout')}</span>
                    </button>
                </div>
            </aside>
        </>
    );
}
