import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import Sidebar from '../components/Sidebar';
import TopHeader from '../components/TopHeader';

export default function ReceptionistLayout() {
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
        { name: t('appointments'), icon: 'calendar_month', path: '/receptionist/appointments' },
        { name: t('patients'), icon: 'groups', path: '/receptionist/patients' },
        { name: isAr ? 'تسوية الوردية والتحويلات' : 'Shift Reconciliation', icon: 'point_of_sale', path: '/receptionist/reconciliation' },
        { name: t('add_user'), icon: 'person_add', path: '/receptionist/add-user' },
        { name: t('waiting_display'), icon: 'tv', path: '/display' },
    ];

    return (
        <div className="min-h-screen bg-[#F3F6FA] dark:bg-[#090F1A] text-slate-900 dark:text-slate-100 flex transition-colors duration-200">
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
                <TopHeader
                    onOpenSidebar={() => setSidebarOpen(true)}
                    navItems={navItems}
                    ctaLabel={isAr ? 'حجز جديد' : 'New Appointment'}
                    ctaPath="/receptionist/appointments"
                />

                <main className="flex-1 p-4 sm:p-6 max-w-[1480px] w-full mx-auto animate-fade-in">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
