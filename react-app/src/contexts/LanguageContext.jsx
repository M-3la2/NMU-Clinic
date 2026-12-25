import React, { createContext, useContext, useState, useEffect } from 'react';

const LanguageContext = createContext();

export const useLanguage = () => useContext(LanguageContext);

const TRANSLATIONS = {
    ar: {
        dashboard: 'لوحة التحكم',
        patients: 'المرضى',
        appointments: 'المواعيد',
        doctors: 'الأطباء',
        settings: 'الإعدادات',
        logout: 'تسجيل الخروج',
        search: 'بحث...',
        welcome: 'مرحباً بك',
        total_patients: 'إجمالي المرضى',
        total_appts: 'إجمالي الحجوزات',
        revenue: 'الإيرادات',
        stock: 'المخزون',
        orders: 'طلبات الأدوية',
        reports: 'التقارير',
        add_user: 'إضافة مستخدم',
        audit_log: 'سجل المراجعة',
        waiting_display: 'شاشة الانتظار',
        pharmacy: 'الصيدلية',
        invoices: 'الفواتير',
        messages: 'الرسائل',
        lab_vault: 'التحاليل والأشعة',
        reception_portal: 'مكتب الاستقبال',
        receptionist_role: 'موظف استقبال',
        active_meds: 'الأدوية النشطة',
        upcoming: 'الموعد القادم',
        finish_exam: 'إنهاء الكشف',
        analyze: 'تحليل الحالة',
        security_check: 'فحص الأمان',
        records: 'السجلات الطبية',
        profile: 'الملف الشخصي',
        dr: 'د.',
        specialist: 'طبيب مختص',
        clinic_name: 'NMU Clinic',
        doctor_portal: 'بوابة الطبيب',
        manager_portal: 'الإدارة العامة',
        patient_portal: 'بوابة المريض',
        system_admin: 'مدير النظام',
        patient_role: 'ملف المريض',
        open_menu: 'فتح القائمة',
        close_menu: 'إغلاق القائمة',
    },
    en: {
        dashboard: 'Dashboard',
        patients: 'Patients',
        appointments: 'Appointments',
        doctors: 'Doctors',
        settings: 'Settings',
        logout: 'Sign Out',
        search: 'Search...',
        welcome: 'Welcome back',
        total_patients: 'Total Patients',
        total_appts: 'Total Appointments',
        revenue: 'Revenue',
        stock: 'Inventory',
        orders: 'Pharmacy Orders',
        reports: 'Reports',
        add_user: 'Add User',
        audit_log: 'Audit Log',
        waiting_display: 'Waiting TV',
        pharmacy: 'Pharmacy',
        invoices: 'Invoices',
        messages: 'Messages',
        lab_vault: 'Lab Vault',
        reception_portal: 'Front Desk',
        receptionist_role: 'Receptionist',
        active_meds: 'Active Medications',
        upcoming: 'Upcoming Appointment',
        finish_exam: 'Finish Exam',
        analyze: 'Analyze Case',
        security_check: 'Security Check',
        records: 'Medical Records',
        profile: 'Profile',
        dr: 'Dr.',
        specialist: 'Specialist',
        clinic_name: 'NMU Clinic',
        doctor_portal: 'Doctor Portal',
        manager_portal: 'Clinic Administration',
        patient_portal: 'Patient Portal',
        system_admin: 'System Manager',
        patient_role: 'Patient Account',
        open_menu: 'Open navigation',
        close_menu: 'Close navigation',
    },
};

export const LanguageProvider = ({ children }) => {
    const [language, setLanguage] = useState(() => localStorage.getItem('lang') || 'ar');

    useEffect(() => {
        localStorage.setItem('lang', language);
        document.documentElement.lang = language;
        document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    }, [language]);

    const toggleLanguage = () => {
        setLanguage((prev) => (prev === 'ar' ? 'en' : 'ar'));
    };

    const t = (key) => TRANSLATIONS[language]?.[key] || key;

    return (
        <LanguageContext.Provider value={{ language, toggleLanguage, t }}>
            {children}
        </LanguageContext.Provider>
    );
};
