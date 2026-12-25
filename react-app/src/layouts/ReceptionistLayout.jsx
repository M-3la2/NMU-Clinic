import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import Sidebar from '../components/Sidebar';
import ThemeToggle from '../components/ThemeToggle';
import LanguageToggle from '../components/LanguageToggle';
import NotificationBell from '../components/NotificationBell';

export default function ReceptionistLayout() {
    const { userProfile, logout } = useAuth();
    const { t } = useLanguage();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const handleLogout = async () => {
        try {
            await logout();
            navigate('/login');
        } catch (error) {
            console.error('Logout failed', error);
        }
    };

    const navItems = [
        { name: t('appointments'), icon: 'calendar_view_day', path: '/receptionist/appointments' },
        { name: t('patients'), icon: 'groups', path: '/receptionist/patients' },
        { name: t('add_user'), icon: 'person_add', path: '/receptionist/add-user' },
        { name: t('waiting_display'), icon: 'tv', path: '/display' },
    ];

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 flex transition-colors duration-200">
            <Sidebar
                roleTitle={t('reception_portal')}
                roleSubtitle={t('receptionist_role')}
                navItems={navItems}
                userProfile={userProfile}
                handleLogout={handleLogout}
                isOpen={sidebarOpen}
                setIsOpen={setSidebarOpen}
            />

            <div className="flex-1 lg:ms-[264px] min-w-0 flex flex-col min-h-screen">
                <header className="sticky top-0 z-40 h-[72px] bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            aria-label={t('open_menu')}
                            className="lg:hidden w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center"
                        >
                            <span className="material-symbols-outlined text-2xl" aria-hidden="true">menu</span>
                        </button>
                        <div className="min-w-0">
                            <p className="text-xs font-bold text-cyan-700 dark:text-cyan-400 tracking-wide">
                                {t('clinic_name')}
                            </p>
                            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                                {t('reception_portal')}
                            </h1>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <NotificationBell />
                        <LanguageToggle />
                        <ThemeToggle />
                    </div>
                </header>

                <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto animate-fade-in">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
