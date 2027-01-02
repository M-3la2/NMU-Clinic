import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, get, push } from "../../services/supabaseDb";
import ViewPatientModal from '../../components/ViewPatientModal';
import Modal from '../../components/Modal';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { Card, Button, EmptyState, Skeleton } from '../../components/ui';
import toast from 'react-hot-toast';

export default function DoctorPatients() {
    const { currentUser, userProfile } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [patients, setPatients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [viewModal, setViewModal] = useState({ isOpen: false, data: null });
    const [bookModal, setBookModal] = useState({ isOpen: false, data: null });
    const [bookingForm, setBookingForm] = useState({ date: '', time: '', type: 'general' });
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        const fetchPatients = async () => {
            try {
                const usersSnap = await get(ref(db, 'users'));
                const results = [];
                if (usersSnap.exists()) {
                    usersSnap.forEach(u => {
                        const data = u.val();
                        if (data.role === 'patient') {
                            results.push({ id: u.key, ...data });
                        }
                    });
                }
                setPatients(results);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchPatients();
    }, []);

    const visitTypeLabel = (val) => {
        const map = {
            general: isAr ? 'كشف عام' : 'General Consultation',
            consultation: isAr ? 'استشارة' : 'Specialist Consult',
            followup: isAr ? 'متابعة' : 'Follow-up',
            emergency: isAr ? 'طوارئ' : 'Urgent Care',
        };
        return map[val] || val;
    };

    const handleBookAppointment = async (e) => {
        e.preventDefault();
        if (!bookingForm.date || !bookingForm.time) return;

        setActionLoading(true);
        try {
            const typeLabel = visitTypeLabel(bookingForm.type);
            const apptData = {
                patientId: bookModal.data.id,
                patientName: bookModal.data.fullName,
                doctorId: currentUser.uid,
                doctorName: userProfile.fullName,
                date: bookingForm.date,
                time: bookingForm.time,
                type: typeLabel,
                status: 'pending',
                createdAt: new Date().toISOString(),
            };
            await push(ref(db, 'appointments'), apptData);

            await push(ref(db, 'notifications'), {
                userId: bookModal.data.id,
                title: isAr ? 'موعد جديد' : 'New Appointment',
                message: isAr
                    ? `تم حجز موعد لك مع د. ${userProfile.fullName} بتاريخ ${bookingForm.date} الساعة ${bookingForm.time}`
                    : `An appointment has been booked with Dr. ${userProfile.fullName} on ${bookingForm.date} at ${bookingForm.time}`,
                date: new Date().toISOString(),
                isRead: false,
                type: 'appointment',
            });

            await push(ref(db, 'notifications'), {
                userId: currentUser.uid,
                title: isAr ? 'موعد جديد محجوز' : 'Appointment Booked',
                message: isAr
                    ? `تم حجز موعد للمريض ${bookModal.data.fullName} بتاريخ ${bookingForm.date} الساعة ${bookingForm.time}`
                    : `Booked appointment for ${bookModal.data.fullName} on ${bookingForm.date} at ${bookingForm.time}`,
                date: new Date().toISOString(),
                isRead: false,
                type: 'appointment',
            });

            toast.success(isAr ? 'تم حجز الموعد بنجاح' : 'Appointment booked successfully');
            setBookModal({ isOpen: false, data: null });
            setBookingForm({ date: '', time: '', type: 'general' });
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'حدث خطأ أثناء حجز الموعد' : 'Failed to book appointment');
        } finally {
            setActionLoading(false);
        }
    };

    const filteredPatients = patients.filter(p =>
        p.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.phone?.includes(searchTerm)
    );

    return (
        <div className="space-y-8 pb-10">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'سجل المرضى' : 'Patient Directory'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {isAr
                            ? 'قاعدة بيانات شاملة لكافة المرضى المسجلين في العيادة.'
                            : 'Complete clinical directory of all registered patients in the clinic.'}
                    </p>
                </div>
                <div className="relative w-full md:w-80 group">
                    <span className="material-symbols-outlined absolute start-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-cyan-600 transition-colors text-xl">
                        search
                    </span>
                    <input
                        type="text"
                        placeholder={isAr ? 'ابحث باسم المريض أو رقم الهاتف...' : 'Search by patient name or phone...'}
                        className="w-full h-11 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 ps-11 pe-4 rounded-xl focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-600 transition-all outline-none text-sm font-medium text-slate-800 dark:text-white shadow-xs"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {loading ? (
                    Array.from({ length: 6 }).map((_, i) => (
                        <Card key={i} className="space-y-4">
                            <div className="flex items-center gap-4">
                                <Skeleton className="w-14 h-14 rounded-2xl" />
                                <div className="flex-1 space-y-2">
                                    <Skeleton className="h-4 w-36" />
                                    <Skeleton className="h-3 w-24" />
                                </div>
                            </div>
                            <Skeleton className="h-12 w-full rounded-xl" />
                            <div className="grid grid-cols-2 gap-3">
                                <Skeleton className="h-10 rounded-xl" />
                                <Skeleton className="h-10 rounded-xl" />
                            </div>
                        </Card>
                    ))
                ) : filteredPatients.length === 0 ? (
                    <div className="col-span-full">
                        <Card>
                            <EmptyState
                                icon="person_off"
                                title={isAr ? 'لا توجد سجلات مطابقة للبحث' : 'No matching patients found'}
                                description={
                                    isAr
                                        ? 'جرب البحث باسم آخر أو رقم هاتف مختلف.'
                                        : 'Try searching with a different patient name or phone number.'
                                }
                            />
                        </Card>
                    </div>
                ) : (
                    filteredPatients.map(patient => {
                        const initials = (patient.fullName || 'P')
                            .split(' ')
                            .slice(0, 2)
                            .map(n => n[0])
                            .join('')
                            .toUpperCase();
                        return (
                            <Card
                                key={patient.id}
                                className="hover:border-cyan-500/40 hover:shadow-md transition-all group relative overflow-hidden"
                            >
                                <div className="flex items-center gap-4 mb-6">
                                    <div className="relative shrink-0">
                                        <div className="w-14 h-14 rounded-2xl bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200/70 dark:border-cyan-800/40 flex items-center justify-center text-cyan-700 dark:text-cyan-400 font-extrabold text-lg">
                                            {initials}
                                        </div>
                                        <span className="absolute -bottom-1 -end-1 w-5 h-5 bg-white dark:bg-slate-900 rounded-md flex items-center justify-center shadow-xs border border-slate-100 dark:border-slate-800">
                                            <span className="material-symbols-outlined text-[12px] text-cyan-600">verified</span>
                                        </span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight truncate">
                                            {patient.fullName}
                                        </h4>
                                        <p className="text-[11px] font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider mt-0.5 tabular-nums">
                                            {isAr ? 'معرف المريض:' : 'Patient ID:'} {patient.id.slice(-6).toUpperCase()}
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 mb-6 bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="material-symbols-outlined text-base text-slate-400 shrink-0">call</span>
                                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate tabular-nums">
                                            {patient.phone || (isAr ? 'غير مسجل' : 'Not set')}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="material-symbols-outlined text-base text-slate-400 shrink-0">calendar_today</span>
                                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate tabular-nums">
                                            {patient.birthDate || '--/--/----'}
                                        </span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        className="w-full"
                                        onClick={() => setViewModal({ isOpen: true, data: patient })}
                                    >
                                        {isAr ? 'عرض الملف الكامل' : 'View Profile'}
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        className="w-full"
                                        onClick={() => setBookModal({ isOpen: true, data: patient })}
                                    >
                                        {isAr ? 'حجز موعد جديد' : 'Book Visit'}
                                    </Button>
                                </div>
                            </Card>
                        );
                    })
                )}
            </div>

            <ViewPatientModal
                isOpen={viewModal.isOpen}
                patient={viewModal.data}
                onClose={() => setViewModal({ isOpen: false, data: null })}
            />

            <Modal
                isOpen={bookModal.isOpen}
                onClose={() => setBookModal({ isOpen: false, data: null })}
                title={
                    isAr
                        ? `حجز موعد لـ ${bookModal.data?.fullName || ''}`
                        : `Book Appointment for ${bookModal.data?.fullName || ''}`
                }
                maxWidth="max-w-md"
            >
                <form onSubmit={handleBookAppointment} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                            {isAr ? 'تاريخ الموعد' : 'Appointment Date'}
                        </label>
                        <input
                            type="date"
                            required
                            className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 transition-all text-sm font-semibold text-slate-800 dark:text-white tabular-nums"
                            value={bookingForm.date}
                            onChange={e => setBookingForm({ ...bookingForm, date: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                            {isAr ? 'وقت الموعد' : 'Appointment Time'}
                        </label>
                        <input
                            type="time"
                            required
                            className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 transition-all text-sm font-semibold text-slate-800 dark:text-white tabular-nums"
                            value={bookingForm.time}
                            onChange={e => setBookingForm({ ...bookingForm, time: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                            {isAr ? 'نوع الاستشارة' : 'Visit Type'}
                        </label>
                        <select
                            className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 transition-all text-sm font-semibold text-slate-800 dark:text-white"
                            value={bookingForm.type}
                            onChange={e => setBookingForm({ ...bookingForm, type: e.target.value })}
                        >
                            <option value="general">{isAr ? 'كشف عام' : 'General Consultation'}</option>
                            <option value="consultation">{isAr ? 'استشارة' : 'Specialist Consult'}</option>
                            <option value="followup">{isAr ? 'متابعة' : 'Follow-up'}</option>
                            <option value="emergency">{isAr ? 'طوارئ' : 'Urgent Care'}</option>
                        </select>
                    </div>
                    <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        loading={actionLoading}
                        icon="event_available"
                        className="w-full mt-2"
                    >
                        {isAr ? 'تأكيد الحجز للمريض' : 'Confirm Booking'}
                    </Button>
                </form>
            </Modal>
        </div>
    );
}
