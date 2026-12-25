import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import Sidebar from '../components/Sidebar';
import ThemeToggle from '../components/ThemeToggle';
import LanguageToggle from '../components/LanguageToggle';
import NotificationBell from '../components/NotificationBell';

export default function DoctorLayout() {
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
        { name: t('dashboard'), icon: 'dashboard', path: '/doctor/dashboard' },
        { name: t('appointments'), icon: 'calendar_month', path: '/doctor/schedule' },
        { name: t('patients'), icon: 'groups', path: '/doctor/patients' },
        { name: t('records'), icon: 'medical_information', path: '/doctor/records' },
        { name: t('lab_vault'), icon: 'biotech', path: '/doctor/labs' },
        { name: t('messages'), icon: 'forum', path: '/doctor/messages' },
        { name: t('profile'), icon: 'person', path: '/doctor/profile' },
        { name: t('settings'), icon: 'settings', path: '/doctor/settings' },
    ];

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 flex transition-colors duration-200">
            <Sidebar
                roleTitle={t('doctor_portal')}
                roleSubtitle={userProfile?.specialization || t('specialist')}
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
                            className="lg:hidden w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                        >
                            <span className="material-symbols-outlined text-2xl" aria-hidden="true">menu</span>
                        </button>
                        <div className="min-w-0">
                            <p className="text-xs font-bold text-cyan-700 dark:text-cyan-400 tracking-wide">
                                {t('doctor_portal')}
                            </p>
                            <p className="text-sm font-bold text-slate-800 dark:text-white truncate">
                                {t('welcome')}، {t('dr')} {userProfile?.fullName?.split(' ')[0] || ''}
                            </p>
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
