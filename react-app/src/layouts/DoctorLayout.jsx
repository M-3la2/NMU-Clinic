import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import Sidebar from '../components/Sidebar';
import TopHeader from '../components/TopHeader';

export default function DoctorLayout() {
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
        { name: t('dashboard'), icon: 'home', path: '/doctor/dashboard' },
        { name: t('appointments'), icon: 'calendar_month', path: '/doctor/schedule' },
        { name: t('patients'), icon: 'groups', path: '/doctor/patients' },
        { name: isAr ? 'السجلات الصحية (EHR)' : 'Electronic Health Records', icon: 'medical_information', path: '/doctor/records' },
        { name: t('lab_vault'), icon: 'biotech', path: '/doctor/labs' },
        { name: t('messages'), icon: 'forum', path: '/doctor/messages' },
        { name: t('profile'), icon: 'person', path: '/doctor/profile' },
        { name: t('settings'), icon: 'settings', path: '/doctor/settings' },
    ];

    return (
        <div className="min-h-screen bg-[#F3F6FA] dark:bg-[#090F1A] text-slate-900 dark:text-slate-100 flex transition-colors duration-200">
            <Sidebar
                roleTitle={t('doctor_portal')}
                roleSubtitle={userProfile?.specialization || t('specialist')}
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
                    ctaPath="/doctor/patients"
                />

                <main className="flex-1 p-4 sm:p-6 max-w-[1480px] w-full mx-auto animate-fade-in">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
