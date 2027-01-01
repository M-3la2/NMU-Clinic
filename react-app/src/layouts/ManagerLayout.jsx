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

    // Exact 10 sections matching the CareSync Clinic sidebar structure
    const navItems = [
        { name: isAr ? 'لوحة التحكم' : 'Dashboard', icon: 'home', path: '/manager/dashboard' },
        { name: isAr ? 'المواعيد' : 'Appointments', icon: 'calendar_today', path: '/manager/appointments' },
        { name: isAr ? 'دليل المرضى' : 'Patients Directory', icon: 'groups', path: '/manager/patients' },
        { name: isAr ? 'السجلات الصحية (EHR)' : 'Electronic Health Records (EHR)', icon: 'ecg_heart', path: '/manager/records' },
        { name: isAr ? 'جداول الأطباء' : 'Doctor Schedules', icon: 'edit_calendar', path: '/manager/doctors' },
        { name: isAr ? 'الروشتات والصيدلية' : 'Prescriptions & Pharmacy', icon: 'medication', path: '/manager/orders' },
        { name: isAr ? 'الفواتير والمدفوعات' : 'Billing & Invoices', icon: 'receipt_long', path: '/manager/reports' },
        { name: isAr ? 'نتائج التحاليل' : 'Lab Results', icon: 'science', path: '/manager/labs' },
        { name: isAr ? 'التحليلات' : 'Analytics', icon: 'monitoring', path: '/manager/analytics' },
        { name: isAr ? 'الإعدادات' : 'Settings', icon: 'settings', path: '/manager/settings' },
    ];

    const quickSearchItems = [
        ...navItems,
        { name: isAr ? 'إدارة المخزون' : 'Inventory', icon: 'inventory_2', path: '/manager/inventory' },
        { name: isAr ? 'إضافة مستخدم' : 'Add User', icon: 'person_add', path: '/manager/add-user' },
        { name: isAr ? 'سجل الأمان' : 'Audit Log', icon: 'policy', path: '/manager/audit-log' },
        { name: isAr ? 'شاشة قاعة الانتظار' : 'Waiting Room TV', icon: 'tv', path: '/display' },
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
                profilePath="/manager/settings"
            />

            <div className="flex-1 lg:ms-[264px] min-w-0 flex flex-col min-h-screen">
                <TopHeader
                    onOpenSidebar={() => setSidebarOpen(true)}
                    navItems={quickSearchItems}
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
