import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../../firebase';
import { ref, push, onValue, update, set } from "../../services/supabaseDb";
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import toast from 'react-hot-toast';
import ConfirmModal from '../../components/ConfirmModal';
import TelehealthModal from '../../components/TelehealthModal';
import { Badge, Button, Card, EmptyState } from '../../components/ui';
import { CLINIC_ROOMS, TIME_SLOTS, findSlotConflict, getBookedTimesForDoctor } from '../../utils/clinicalTemplates';

export default function PatientAppointments() {
    const { currentUser, userProfile } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [doctors, setDoctors] = useState([]);
    const [allAppointments, setAllAppointments] = useState([]);
    const [doctorBlocks, setDoctorBlocks] = useState([]);
    const [loading, setLoading] = useState(true);

    // Booking state
    const [selectedDoctor, setSelectedDoctor] = useState('');
    const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [selectedTime, setSelectedTime] = useState('');
    const [selectedRoom, setSelectedRoom] = useState(CLINIC_ROOMS[0].id);
    const [visitType, setVisitType] = useState('in-person');
    const [viewDate, setViewDate] = useState(new Date());

    // Pre-Visit Digital Intake Form state
    const [intake, setIntake] = useState({
        chiefComplaint: '',
        allergies: userProfile?.allergies || '',
        chronicConditions: userProfile?.chronicConditions || '',
        currentMedications: '',
        severity: 3,
    });

    const [isBooking, setIsBooking] = useState(false);
    const [cancelModal, setCancelModal] = useState({ isOpen: false, data: null });
    const [videoAppt, setVideoAppt] = useState(null);

    useEffect(() => {
        if (userProfile) {
            setIntake((prev) => ({
                ...prev,
                allergies: prev.allergies || userProfile.allergies || '',
                chronicConditions: prev.chronicConditions || userProfile.chronicConditions || '',
            }));
        }
    }, [userProfile]);

    useEffect(() => {
        const unsubUsers = onValue(ref(db, 'users'), (snap) => {
            const docs = [];
            if (snap.exists()) {
                snap.forEach((u) => {
                    if (u.val().role === 'doctor') docs.push({ id: u.key, ...u.val() });
                });
            }
            setDoctors(docs);
            setLoading(false);
        });

        const unsubAppts = onValue(ref(db, 'appointments'), (snap) => {
            const list = [];
            if (snap.exists()) {
                snap.forEach((child) => list.push({ id: child.key, ...child.val() }));
            }
            setAllAppointments(list);
        });

        const unsubBlocks = onValue(ref(db, 'scheduleBlocks'), (snap) => {
            const list = [];
            if (snap.exists()) {
                snap.forEach((child) => list.push({ id: child.key, ...child.val() }));
            }
            setDoctorBlocks(list);
        });

        return () => {
            unsubUsers();
            unsubAppts();
            unsubBlocks();
        };
    }, []);

    const myAppointments = useMemo(() => {
        if (!currentUser) return [];
        return allAppointments
            .filter((a) => a.patientId === currentUser.uid)
            .sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));
    }, [allAppointments, currentUser]);

    // Check booked slots + blocked OOO slots for the selected doctor & date
    const bookedTimes = useMemo(() => {
        const setTimes = getBookedTimesForDoctor(allAppointments, selectedDoctor, selectedDate);
        doctorBlocks.forEach((b) => {
            if (b.date === selectedDate && (b.doctorId === selectedDoctor || b.roomId === selectedRoom)) {
                if (b.fullDay) {
                    TIME_SLOTS.forEach((s) => setTimes.add(s));
                } else if (b.time) {
                    setTimes.add(b.time);
                }
            }
        });
        return setTimes;
    }, [allAppointments, doctorBlocks, selectedDoctor, selectedDate, selectedRoom]);

    const handleBook = async (e) => {
        e.preventDefault();
        if (!selectedDoctor || !selectedDate || !selectedTime) {
            toast.error(isAr ? 'يرجى اختيار الطبيب والتاريخ والوقت' : 'Please select doctor, date, and time slot');
            return;
        }

        // Strict conflict guard (zero double-booking for doctor or room)
        const conflict = findSlotConflict(allAppointments, {
            doctorId: selectedDoctor,
            date: selectedDate,
            time: selectedTime,
            roomId: visitType === 'in-person' ? selectedRoom : null,
        });
        if (conflict) {
            toast.error(
                conflict.type === 'doctor'
                    ? isAr
                        ? 'هذا الموعد محجوز بالفعل لدى الطبيب. اختر وقتاً آخر.'
                        : 'This slot is already booked for the selected doctor.'
                    : isAr
                    ? 'غرفة الكشف مشغولة في هذا التوقيت. اختر غرفة أو وقتاً آخر.'
                    : 'The selected room is occupied at this time.'
            );
            return;
        }

        setIsBooking(true);
        try {
            const doc = doctors.find((d) => d.id === selectedDoctor);
            const roomObj = CLINIC_ROOMS.find((r) => r.id === selectedRoom);

            const cleanIntake = {
                chiefComplaint: intake.chiefComplaint.trim(),
                allergies: intake.allergies.trim(),
                chronicConditions: intake.chronicConditions.trim(),
                currentMedications: intake.currentMedications.trim(),
                severity: Number(intake.severity) || 3,
                submittedAt: new Date().toISOString(),
            };

            const newAppt = {
                doctorId: selectedDoctor,
                doctorName: doc?.fullName || 'Doctor',
                patientId: currentUser.uid,
                patientName: userProfile?.fullName || 'Patient',
                date: selectedDate,
                time: selectedTime,
                roomId: visitType === 'in-person' ? selectedRoom : 'telehealth',
                roomName: visitType === 'in-person' ? (isAr ? roomObj?.nameAr : roomObj?.nameEn) : 'Video Visit',
                visitMode: visitType,
                type: cleanIntake.chiefComplaint || (isAr ? 'استشارة عامة' : 'General Consultation'),
                intake: cleanIntake,
                allergies: cleanIntake.allergies,
                status: 'pending',
                createdAt: new Date().toISOString(),
            };

            await push(ref(db, 'appointments'), newAppt);

            // Persist patient allergies & chronic conditions on profile for future visits
            if (cleanIntake.allergies || cleanIntake.chronicConditions) {
                await update(ref(db, `users/${currentUser.uid}`), {
                    allergies: cleanIntake.allergies,
                    chronicConditions: cleanIntake.chronicConditions,
                });
            }

            // Notify Doctor
            await set(push(ref(db, 'notifications')), {
                userId: selectedDoctor,
                title: isAr ? 'حجز موعد جديد مع استمارة ما قبل الزيارة' : 'New Appointment with Pre-Visit Intake',
                message: isAr
                    ? `حجز ${userProfile?.fullName} موعداً يوم ${selectedDate} الساعة ${selectedTime}`
                    : `${userProfile?.fullName} booked a visit on ${selectedDate} at ${selectedTime}`,
                date: new Date().toISOString(),
                isRead: false,
                type: 'new_appointment',
                patientId: currentUser.uid,
            });

            toast.success(isAr ? 'تم تأكيد الحجز وإرسال استمارة ما قبل الزيارة للطبيب' : 'Appointment booked and pre-visit intake sent to doctor');
            setSelectedTime('');
            setIntake((prev) => ({ ...prev, chiefComplaint: '', currentMedications: '', severity: 3 }));
        } catch (error) {
            console.error(error);
            toast.error(isAr ? 'فشل الحجز، يرجى المحاولة لاحقاً' : 'Booking failed, please try again');
        } finally {
            setIsBooking(false);
        }
    };

    const handleCancel = async () => {
        setIsBooking(true);
        try {
            await update(ref(db, `appointments/${cancelModal.data.id}`), {
                status: 'cancelled',
                updatedAt: new Date().toISOString(),
            });
            toast.success(isAr ? 'تم إلغاء الموعد' : 'Appointment cancelled');
            setCancelModal({ isOpen: false, data: null });
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر إلغاء الموعد' : 'Could not cancel appointment');
        } finally {
            setIsBooking(false);
        }
    };

    const calendarDays = useMemo(() => {
        const year = viewDate.getFullYear();
        const month = viewDate.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const firstDay = new Date(year, month, 1).getDay();
        const days = [];
        for (let i = 0; i < firstDay; i++) days.push(null);
        for (let i = 1; i <= daysInMonth; i++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
            days.push({ day: i, dateStr });
        }
        return days;
    }, [viewDate]);

    const todayStr = new Date().toISOString().split('T')[0];

    const getStatusBadge = (status) => {
        switch (status) {
            case 'completed':
                return <Badge variant="success">{isAr ? 'مكتمل' : 'Completed'}</Badge>;
            case 'in-progress':
                return <Badge variant="primary">{isAr ? 'قيد الكشف' : 'In Progress'}</Badge>;
            case 'cancelled':
                return <Badge variant="destructive">{isAr ? 'ملغي' : 'Cancelled'}</Badge>;
            default:
                return <Badge variant="warning">{isAr ? 'قيد الانتظار' : 'Scheduled'}</Badge>;
        }
    };

    return (
        <div className="space-y-6 pb-8">
            <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {isAr ? 'حجز المواعيد واستمارة ما قبل الزيارة' : 'Book Appointment & Pre-Visit Intake'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr
                        ? 'اختر الطبيب والموعد المتاح بدون تعارض، وأكمل استمارة الفحص المبدئي قبل وصولك.'
                        : 'Select an available conflict-free slot and complete your digital intake form before arrival.'}
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Booking + Visual Calendar + Intake Form */}
                <Card className="lg:col-span-7 p-6">
                    <form onSubmit={handleBook} className="space-y-6">
                        {/* Step 1: Doctor & Visit Mode */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="select-doctor" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    {isAr ? 'اختر الطبيب' : 'Select Doctor'}
                                </label>
                                <select
                                    id="select-doctor"
                                    required
                                    value={selectedDoctor}
                                    onChange={(e) => {
                                        setSelectedDoctor(e.target.value);
                                        setSelectedTime('');
                                    }}
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-cyan-600"
                                >
                                    <option value="">{loading ? (isAr ? 'جاري التحميل...' : 'Loading...') : isAr ? '-- اختر الطبيب --' : '-- Choose a doctor --'}</option>
                                    {doctors.map((d) => (
                                        <option key={d.id} value={d.id}>
                                            {isAr ? `د. ${d.fullName}` : `Dr. ${d.fullName}`} {d.specialization ? `(${d.specialization})` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    {isAr ? 'نوع الزيارة والعيادة' : 'Visit Mode & Room'}
                                </label>
                                <div className="flex gap-2">
                                    <select
                                        value={visitType}
                                        onChange={(e) => setVisitType(e.target.value)}
                                        className="w-32 h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-cyan-600"
                                    >
                                        <option value="in-person">{isAr ? 'حضوري' : 'In-Person'}</option>
                                        <option value="telehealth">{isAr ? 'فيديو' : 'Telehealth'}</option>
                                    </select>
                                    {visitType === 'in-person' && (
                                        <select
                                            value={selectedRoom}
                                            onChange={(e) => setSelectedRoom(e.target.value)}
                                            className="flex-1 h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 rounded-xl text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-cyan-600"
                                        >
                                            {CLINIC_ROOMS.map((r) => (
                                                <option key={r.id} value={r.id}>
                                                    {isAr ? r.nameAr : r.nameEn}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Step 2: Visual Mini Calendar */}
                        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800">
                            <div className="flex items-center justify-between mb-3">
                                <button
                                    type="button"
                                    onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))}
                                    className="w-8 h-8 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center"
                                    aria-label="Previous month"
                                >
                                    <span className="material-symbols-outlined text-lg" aria-hidden="true">chevron_left</span>
                                </button>
                                <span className="text-sm font-bold text-slate-800 dark:text-white">
                                    {viewDate.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' })}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))}
                                    className="w-8 h-8 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center"
                                    aria-label="Next month"
                                >
                                    <span className="material-symbols-outlined text-lg" aria-hidden="true">chevron_right</span>
                                </button>
                            </div>

                            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-400 mb-1.5">
                                {(isAr ? ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']).map((d) => (
                                    <div key={d}>{d}</div>
                                ))}
                            </div>
                            <div className="grid grid-cols-7 gap-1">
                                {calendarDays.map((item, i) => {
                                    if (!item) return <div key={i} />;
                                    const isPast = item.dateStr < todayStr;
                                    const isSelected = selectedDate === item.dateStr;
                                    return (
                                        <button
                                            key={item.dateStr}
                                            type="button"
                                            disabled={isPast}
                                            onClick={() => {
                                                setSelectedDate(item.dateStr);
                                                setSelectedTime('');
                                            }}
                                            className={`h-9 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                                                isSelected
                                                    ? 'bg-cyan-700 text-white'
                                                    : isPast
                                                    ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                                                    : 'text-slate-700 dark:text-slate-200 hover:bg-cyan-50 dark:hover:bg-cyan-950/50'
                                            }`}
                                        >
                                            {item.day}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Step 3: Conflict-Free Time Slots */}
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                    {isAr ? 'الأوقات المتاحة (حماية ضد التضارب)' : 'Available Time Slots (Conflict-Protected)'}
                                </label>
                                <span className="text-[11px] text-slate-400 tabular-nums">{selectedDate}</span>
                            </div>
                            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                                {TIME_SLOTS.map((slot) => {
                                    const isTaken = bookedTimes.has(slot);
                                    const isSelected = selectedTime === slot;
                                    return (
                                        <button
                                            key={slot}
                                            type="button"
                                            disabled={!selectedDoctor || isTaken}
                                            onClick={() => setSelectedTime(slot)}
                                            className={`h-10 rounded-xl text-xs font-bold tabular-nums border transition-colors ${
                                                isSelected
                                                    ? 'bg-cyan-700 text-white border-cyan-700'
                                                    : isTaken
                                                    ? 'bg-slate-100 dark:bg-slate-800/60 text-slate-400 border-slate-200/60 dark:border-slate-800 line-through cursor-not-allowed'
                                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-cyan-500'
                                            }`}
                                        >
                                            {slot}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Step 4: Pre-Visit Digital Intake Form */}
                        <div className="p-4 rounded-xl bg-cyan-50/60 dark:bg-cyan-950/20 border border-cyan-200/70 dark:border-cyan-900/50 space-y-4">
                            <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-cyan-700 dark:text-cyan-400 text-xl" aria-hidden="true">assignment</span>
                                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                    {isAr ? 'استمارة ما قبل الزيارة الرقمية' : 'Pre-Visit Digital Intake Form'}
                                </h3>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="sm:col-span-2">
                                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        {isAr ? 'الشكوى الرئيسية / سبب الزيارة' : 'Chief Complaint / Reason for Visit'}
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={intake.chiefComplaint}
                                        onChange={(e) => setIntake({ ...intake, chiefComplaint: e.target.value })}
                                        placeholder={isAr ? 'مثلاً: صداع مستمر منذ 3 أيام، متابعة ضغط...' : 'e.g. Persistent headache for 3 days, BP follow-up...'}
                                        className="w-full h-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-600"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-red-700 dark:text-red-400 mb-1">
                                        {isAr ? 'الحساسية الدوائية أو الغذائية (هام جداً)' : 'Known Allergies (Critical)'}
                                    </label>
                                    <input
                                        type="text"
                                        value={intake.allergies}
                                        onChange={(e) => setIntake({ ...intake, allergies: e.target.value })}
                                        placeholder={isAr ? 'مثلاً: بنسلين، أسبرين، لا يوجد' : 'e.g. Penicillin, Aspirin, or None'}
                                        className="w-full h-10 bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/60 px-3.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:border-red-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        {isAr ? 'الأمراض المزمنة' : 'Chronic Conditions'}
                                    </label>
                                    <input
                                        type="text"
                                        value={intake.chronicConditions}
                                        onChange={(e) => setIntake({ ...intake, chronicConditions: e.target.value })}
                                        placeholder={isAr ? 'مثلاً: ضغط، سكر، ربو' : 'e.g. Hypertension, Diabetes'}
                                        className="w-full h-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-600"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        {isAr ? 'أدوية تتناولها حالياً' : 'Current Medications'}
                                    </label>
                                    <input
                                        type="text"
                                        value={intake.currentMedications}
                                        onChange={(e) => setIntake({ ...intake, currentMedications: e.target.value })}
                                        placeholder={isAr ? 'أسماء الأدوية إن وجدت' : 'List current medications if any'}
                                        className="w-full h-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-600"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                                        {isAr ? `شدة الأعراض: ${intake.severity}/10` : `Symptom Severity: ${intake.severity}/10`}
                                    </label>
                                    <input
                                        type="range"
                                        min={1}
                                        max={10}
                                        value={intake.severity}
                                        onChange={(e) => setIntake({ ...intake, severity: Number(e.target.value) })}
                                        className="w-full accent-cyan-700 mt-2"
                                    />
                                </div>
                            </div>
                        </div>

                        <Button type="submit" disabled={isBooking || !selectedDoctor || !selectedTime} size="lg" className="w-full">
                            {isBooking ? (
                                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <span className="material-symbols-outlined text-lg" aria-hidden="true">event_available</span>
                            )}
                            <span>{isAr ? 'تأكيد الحجز وإرسال الاستمارة' : 'Confirm Booking & Submit Intake'}</span>
                        </Button>
                    </form>
                </Card>

                {/* My Appointments List */}
                <Card className="lg:col-span-5 p-6 flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">
                            {isAr ? 'مواعيدي المسجلة' : 'My Appointments'}
                        </h2>
                        <Badge variant="neutral">{myAppointments.length}</Badge>
                    </div>

                    {myAppointments.length === 0 ? (
                        <EmptyState
                            icon="calendar_today"
                            title={isAr ? 'لا توجد مواعيد بعد' : 'No appointments yet'}
                            description={isAr ? 'اختر طبيباً ووقتاً مناسباً لإتمام أول حجز.' : 'Select a doctor and available slot to book your first visit.'}
                        />
                    ) : (
                        <div className="space-y-3 overflow-y-auto max-h-[680px]">
                            {myAppointments.map((appt) => (
                                <div
                                    key={appt.id}
                                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 space-y-2.5"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                {isAr ? `د. ${appt.doctorName}` : `Dr. ${appt.doctorName}`}
                                            </p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                                {appt.date} • {appt.time}
                                            </p>
                                        </div>
                                        {getStatusBadge(appt.status)}
                                    </div>

                                    <p className="text-xs text-slate-600 dark:text-slate-300">{appt.type}</p>

                                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                                        <span className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400">
                                            {appt.roomName || (isAr ? 'عيادة الفحص' : 'Exam Room')}
                                        </span>
                                        <div className="flex items-center gap-3">
                                            {(appt.visitMode === 'telehealth' || appt.roomId === 'telehealth') && appt.status !== 'cancelled' && (
                                                <button
                                                    type="button"
                                                    onClick={() => setVideoAppt(appt)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors"
                                                >
                                                    <span className="material-symbols-outlined text-sm" aria-hidden="true">videocam</span>
                                                    <span>{isAr ? 'دخول مكالمة الفيديو' : 'Join Video'}</span>
                                                </button>
                                            )}
                                            {appt.status === 'pending' && (
                                                <button
                                                    type="button"
                                                    onClick={() => setCancelModal({ isOpen: true, data: appt })}
                                                    className="text-xs font-bold text-red-600 hover:underline"
                                                >
                                                    {isAr ? 'إلغاء الموعد' : 'Cancel'}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>
            </div>

            <ConfirmModal
                isOpen={cancelModal.isOpen}
                onClose={() => setCancelModal({ isOpen: false, data: null })}
                onConfirm={handleCancel}
                title={isAr ? 'إلغاء الموعد' : 'Cancel Appointment'}
                message={isAr ? 'هل أنت متأكد من إلغاء هذا الموعد؟' : 'Are you sure you want to cancel this appointment?'}
                confirmText={isAr ? 'نعم، إلغاء' : 'Cancel Visit'}
                loading={isBooking}
            />

            <TelehealthModal
                isOpen={Boolean(videoAppt)}
                onClose={() => setVideoAppt(null)}
                appointment={videoAppt}
                userDisplayName={userProfile?.fullName || 'Patient'}
            />
        </div>
    );
}
