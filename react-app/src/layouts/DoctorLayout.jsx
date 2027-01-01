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

    // Exact 10 sections matching the CareSync Clinic sidebar structure
    const navItems = [
        { name: isAr ? 'لوحة التحكم' : 'Dashboard', icon: 'home', path: '/doctor/dashboard' },
        { name: isAr ? 'المواعيد' : 'Appointments', icon: 'calendar_today', path: '/doctor/schedule' },
        { name: isAr ? 'دليل المرضى' : 'Patients Directory', icon: 'groups', path: '/doctor/patients' },
        { name: isAr ? 'السجلات الصحية (EHR)' : 'Electronic Health Records (EHR)', icon: 'ecg_heart', path: '/doctor/records' },
        { name: isAr ? 'جداول الأطباء' : 'Doctor Schedules', icon: 'edit_calendar', path: '/doctor/calendar' },
        { name: isAr ? 'الروشتات والصيدلية' : 'Prescriptions & Pharmacy', icon: 'medication', path: '/doctor/pharmacy' },
        { name: isAr ? 'الفواتير والمدفوعات' : 'Billing & Invoices', icon: 'receipt_long', path: '/doctor/billing' },
        { name: isAr ? 'نتائج التحاليل' : 'Lab Results', icon: 'science', path: '/doctor/labs' },
        { name: isAr ? 'التحليلات' : 'Analytics', icon: 'monitoring', path: '/doctor/analytics' },
        { name: isAr ? 'الإعدادات' : 'Settings', icon: 'settings', path: '/doctor/settings' },
    ];

    const quickSearchItems = [
        ...navItems,
        { name: isAr ? 'الرسائل السريرية' : 'Messages', icon: 'forum', path: '/doctor/messages' },
        { name: isAr ? 'الملف الشخصي' : 'Doctor Profile', icon: 'person', path: '/doctor/profile' },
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
                profilePath="/doctor/profile"
            />

            <div className="flex-1 lg:ms-[264px] min-w-0 flex flex-col min-h-screen">
                <TopHeader
                    onOpenSidebar={() => setSidebarOpen(true)}
                    navItems={quickSearchItems}
                    ctaLabel={isAr ? 'موعد جديد' : 'New Appointment'}
                    ctaPath="/doctor/calendar"
                />

                <main className="flex-1 p-4 sm:p-6 max-w-[1480px] w-full mx-auto animate-fade-in">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
