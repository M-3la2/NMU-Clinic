import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import Sidebar from '../components/Sidebar';
import TopHeader from '../components/TopHeader';

export default function ManagerLayout() {
    const { userProfile, logout } = useAuth();
    const { language, t } = useLanguage();
    const isAr = language === 'ar';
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
        { name: t('dashboard'), icon: 'home', path: '/manager/dashboard' },
        { name: t('appointments'), icon: 'calendar_month', path: '/manager/appointments' },
        { name: t('patients'), icon: 'groups', path: '/manager/patients' },
        { name: t('doctors'), icon: 'stethoscope', path: '/manager/doctors' },
        { name: t('orders'), icon: 'medication', path: '/manager/orders' },
        { name: t('stock'), icon: 'inventory_2', path: '/manager/inventory' },
        { name: t('reports'), icon: 'analytics', path: '/manager/reports' },
        { name: t('add_user'), icon: 'person_add', path: '/manager/add-user' },
        { name: t('audit_log'), icon: 'policy', path: '/manager/audit-log' },
        { name: t('waiting_display'), icon: 'tv', path: '/display' },
        { name: t('settings'), icon: 'settings', path: '/manager/settings' },
    ];

    return (
        <div className="min-h-screen bg-[#F3F6FA] dark:bg-[#090F1A] text-slate-900 dark:text-slate-100 flex transition-colors duration-200">
            <Sidebar
                roleTitle={t('manager_portal')}
                roleSubtitle={t('system_admin')}
                navItems={navItems}
                userProfile={userProfile}
                handleLogout={handleLogout}
                isOpen={sidebarOpen}
                setIsOpen={setSidebarOpen}
            />

            <div className="flex-1 lg:ms-[252px] min-w-0 flex flex-col min-h-screen">
                <TopHeader
                    onOpenSidebar={() => setSidebarOpen(true)}
                    navItems={navItems}
                    ctaLabel={isAr ? 'موعد جديد' : 'New Appointment'}
                    ctaPath="/manager/appointments"
                />

                <main className="flex-1 p-4 sm:p-6 max-w-[1480px] w-full mx-auto animate-fade-in">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
