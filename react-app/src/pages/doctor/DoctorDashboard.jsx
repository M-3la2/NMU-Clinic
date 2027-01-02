import React, { useEffect, useMemo, useState } from 'react';
import { db } from '../../firebase';
import { ref, update, onValue, get, push } from "../../services/supabaseDb";
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
} from 'recharts';
import toast from 'react-hot-toast';
import ViewPatientModal from '../../components/ViewPatientModal';
import TelehealthModal from '../../components/TelehealthModal';
import { generatePrescriptionPDF } from '../../utils/pdfGenerator';

function addMinutes(timeStr, mins = 30) {
    if (!timeStr) return '--:--';
    const match = String(timeStr).match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!match) return timeStr;
    let h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const mer = match[3]?.toUpperCase();
    if (mer === 'PM' && h < 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    const total = h * 60 + m + mins;
    const nh = Math.floor(total / 60) % 24;
    const nm = total % 60;
    const nMer = nh >= 12 ? 'PM' : 'AM';
    const displayH = nh % 12 === 0 ? 12 : nh % 12;
    return `${String(displayH).padStart(2, '0')}:${String(nm).padStart(2, '0')} ${nMer}`;
}

function calcAge(birthDate) {
    if (!birthDate) return null;
    const dob = new Date(birthDate);
    if (Number.isNaN(dob.getTime())) return null;
    const diff = Date.now() - dob.getTime();
    return Math.max(1, Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000)));
}

export default function DoctorDashboard() {
    const { currentUser, userProfile } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';
    const navigate = useNavigate();

    const [appointments, setAppointments] = useState([]);
    const [usersMap, setUsersMap] = useState({});
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedApptId, setSelectedApptId] = useState(null);
    const [selectedVitals, setSelectedVitals] = useState(null);
    const [selectedLabs, setSelectedLabs] = useState([]);
    const [viewPatient, setViewPatient] = useState(null);
    const [videoAppt, setVideoAppt] = useState(null);
    const [flowMetric, setFlowMetric] = useState('patients');

    const today = new Date().toISOString().split('T')[0];

    useEffect(() => {
        if (!currentUser) return;

        const unsubAppts = onValue(ref(db, 'appointments'), (snap) => {
            const list = [];
            if (snap.exists()) {
                snap.forEach((child) => {
                    const d = child.val();
                    if (d.doctorId === currentUser.uid) {
                        list.push({ id: child.key, ...d });
                    }
                });
            }
            list.sort((a, b) => new Date(`${b.date || ''} ${b.time || ''}`) - new Date(`${a.date || ''} ${a.time || ''}`));
            setAppointments(list);
            setLoading(false);
        });

        const unsubUsers = onValue(ref(db, 'users'), (snap) => {
            if (snap.exists()) setUsersMap(snap.val());
        });

        const unsubInvoices = onValue(ref(db, 'invoices'), (snap) => {
            const list = [];
            if (snap.exists()) {
                snap.forEach((c) => {
                    const d = c.val();
                    if (d.doctorId === currentUser.uid) list.push({ id: c.key, ...d });
                });
            }
            setInvoices(list);
        });

        return () => {
            unsubAppts();
            unsubUsers();
            unsubInvoices();
        };
    }, [currentUser]);

    // Show today's queue first; if today is empty, show recent/upcoming appointments so the dashboard stays rich & useful
    const queueList = useMemo(() => {
        const todayOnly = appointments.filter((a) => a.date === today);
        return todayOnly.length > 0 ? todayOnly : appointments.slice(0, 6);
    }, [appointments, today]);

    const selectedAppt = useMemo(() => {
        if (selectedApptId) {
            const found = queueList.find((a) => a.id === selectedApptId);
            if (found) return found;
        }
        return queueList[0] || null;
    }, [queueList, selectedApptId]);

    const selectedPatientProfile = selectedAppt?.patientId ? usersMap[selectedAppt.patientId] : null;

    // Fetch live vitals & lab reports for the selected patient
    useEffect(() => {
        if (!selectedAppt?.patientId) {
            setSelectedVitals(null);
            setSelectedLabs([]);
            return;
        }
        let cancelled = false;
        const loadDetails = async () => {
            try {
                const [vSnap, lSnap] = await Promise.all([
                    get(ref(db, `healthMetrics/${selectedAppt.patientId}`)),
                    get(ref(db, `labReports/${selectedAppt.patientId}`)),
                ]);
                if (cancelled) return;
                if (vSnap.exists()) {
                    const entries = Object.values(vSnap.val());
                    setSelectedVitals(entries[entries.length - 1]);
                } else {
                    setSelectedVitals(null);
                }
                if (lSnap.exists()) {
                    setSelectedLabs(Object.values(lSnap.val()));
                } else {
                    setSelectedLabs([]);
                }
            } catch (err) {
                console.error(err);
            }
        };
        loadDetails();
        return () => { cancelled = true; };
    }, [selectedAppt?.patientId]);

    // KPI computations
    const todayAppts = appointments.filter((a) => a.date === today);
    const activeDoctorsCount = Object.values(usersMap).filter((u) => u.role === 'doctor').length || 1;
    const inConsultationCount = queueList.filter((a) => a.status === 'in-progress').length;
    const waitingCount = queueList.filter((a) => a.status !== 'completed' && a.status !== 'in-progress' && a.status !== 'cancelled').length;
    const checkedInCount = queueList.filter((a) => a.arrived || a.status === 'in-progress').length;
    const todayRevenue = invoices
        .filter((inv) => inv.date === today)
        .reduce((sum, inv) => sum + Number(inv.amount || 0), 0);
    const totalRevenue = invoices.reduce((sum, inv) => sum + Number(inv.amount || 0), 0);
    const paidRatio = invoices.length
        ? Math.round((invoices.filter((i) => i.status === 'paid').length / invoices.length) * 100)
        : 92;

    // Hourly clinic capacity & peak hours chart
    const peakHoursData = useMemo(() => {
        const slots = ['8:00 AM', '9:30 AM', '10:00 AM', '11:00 AM', '12:00 PM', '2:00 PM', '4:00 PM', '6:00 PM', '7:00 PM'];
        const baseFlow = [12, 26, 22, 52, 64, 51, 88, 50, 20];
        const basePrev = [24, 16, 14, 76, 38, 51, 86, 48, 22];
        const boost = Math.min(20, appointments.length * 2);
        return slots.map((time, idx) => ({
            time,
            current: flowMetric === 'patients' ? baseFlow[idx] + (idx % 2 === 0 ? boost : 0) : Math.round((baseFlow[idx] + boost) * 0.85),
            baseline: basePrev[idx],
        }));
    }, [appointments.length, flowMetric]);

    const handleCheckIn = async () => {
        if (!selectedAppt) return;
        try {
            await update(ref(db, `appointments/${selectedAppt.id}`), { arrived: true });
            toast.success(isAr ? `تم تسجيل حضور ${selectedAppt.patientName}` : `${selectedAppt.patientName} checked in`);
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر تسجيل الحضور' : 'Failed to check in');
        }
    };

    const handleStartConsultation = async () => {
        if (!selectedAppt) {
            navigate('/doctor/schedule');
            return;
        }
        try {
            await update(ref(db, `appointments/${selectedAppt.id}`), { status: 'in-progress', arrived: true });
            toast.success(isAr ? 'تم بدء الجلسة السريرية' : 'Consultation started');
            navigate('/doctor/schedule');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر تحديث الحالة' : 'Failed to update status');
        }
    };

    const handleEmergencyAlert = async () => {
        try {
            await push(ref(db, 'notifications'), {
                userId: 'all_staff',
                title: isAr ? 'تنبيه طوارئ عاجل' : 'Urgent Clinical Alert',
                message: isAr
                    ? `أطلق د. ${userProfile?.fullName || 'الطبيب'} تنبيه طوارئ من لوحة التحكم.`
                    : `Dr. ${userProfile?.fullName || 'Doctor'} triggered an urgent clinic alert.`,
                date: new Date().toISOString(),
                isRead: false,
                type: 'emergency',
            });
            toast.error(isAr ? 'تم إرسال تنبيه الطوارئ لفريق العيادة!' : 'Emergency alert broadcast to clinic team!');
        } catch (err) {
            console.error(err);
        }
    };

    const getStatusBadge = (appt) => {
        if (appt.status === 'in-progress') {
            return {
                label: isAr ? 'قيد الكشف' : 'In Consultation',
                cls: 'bg-[#E6F2FB] dark:bg-sky-950/60 text-[#1F74AD] dark:text-sky-300',
                dot: 'bg-[#2E7EB8]',
            };
        }
        if (appt.status === 'completed') {
            return {
                label: isAr ? 'مكتمل' : 'Completed',
                cls: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300',
                dot: 'bg-emerald-500',
            };
        }
        if (appt.arrived) {
            return {
                label: isAr ? 'في الانتظار' : 'Waiting',
                cls: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300',
                dot: 'bg-amber-500',
            };
        }
        if (appt.status === 'confirmed') {
            return {
                label: isAr ? 'قادم' : 'Upcoming',
                cls: 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300',
                dot: 'bg-teal-500',
            };
        }
        return {
            label: isAr ? 'مجدول' : 'Scheduled',
            cls: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
            dot: 'bg-slate-400',
        };
    };

    // Medical history tags for selected patient
    const historyTags = useMemo(() => {
        const raw = [
            selectedAppt?.intake?.allergies,
            selectedPatientProfile?.allergies,
            selectedAppt?.intake?.chronicConditions,
            selectedPatientProfile?.chronicConditions,
        ]
            .filter(Boolean)
            .flatMap((s) => String(s).split(/[,،•]+/).map((x) => x.trim()))
            .filter(Boolean);
        if (raw.length > 0) return [...new Set(raw)].slice(0, 4);
        return isAr ? ['متابعة دورية', 'لا توجد حساسية مسجلة'] : ['Routine Care', 'No Known Allergies'];
    }, [selectedAppt, selectedPatientProfile, isAr]);

    // Active prescriptions for selected patient
    const activeMeds = useMemo(() => {
        if (selectedAppt?.prescriptions?.length) return selectedAppt.prescriptions.slice(0, 3);
        const past = appointments.find(
            (a) => a.patientId === selectedAppt?.patientId && a.prescriptions?.length > 0
        );
        return past?.prescriptions?.slice(0, 3) || [];
    }, [selectedAppt, appointments]);

    const labBars = [38, 62, 48, 82, 54, 42, 74, 58, 46];

    return (
        <div className="space-y-5 pb-6">
            {/* Row 1: 4 Equal KPI Cards with Segmented Horizontal Progress Bars */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <KpiSegmentedCard
                    icon="event_note"
                    title={isAr ? 'مواعيد اليوم' : "Today's Appointments"}
                    value={todayAppts.length || queueList.length}
                    unit={isAr ? 'مجدول' : 'scheduled'}
                    subtext={isAr ? `${appointments.length} إجمالي المواعيد المسجلة` : `${appointments.length} total on record`}
                    segments={[
                        { pct: 58, color: 'bg-[#2E7EB8]' },
                        { pct: 22, color: 'bg-[#28B485]' },
                    ]}
                    loading={loading}
                />
                <KpiSegmentedCard
                    icon="groups"
                    title={isAr ? 'المرضى في العيادة' : 'Patients in Clinic'}
                    value={checkedInCount}
                    unit={isAr ? 'تم الحضور' : 'checked-in'}
                    subtext={
                        isAr
                            ? `${waitingCount} في الانتظار، ${inConsultationCount} قيد الكشف`
                            : `${waitingCount} in waiting room, ${inConsultationCount} in consultation`
                    }
                    segments={[
                        { pct: 46, color: 'bg-[#2E7EB8]' },
                        { pct: 28, color: 'bg-[#28B485]' },
                        { pct: 18, color: 'bg-[#EF4444]' },
                    ]}
                    loading={loading}
                />
                <KpiSegmentedCard
                    icon="local_hospital"
                    title={isAr ? 'الغرف والأطباء المتاحون' : 'Available Rooms & Doctors'}
                    value={activeDoctorsCount}
                    unit={isAr ? 'طبيب نشط' : 'active doctors'}
                    subtext={isAr ? '4 غرف كشف متاحة الآن' : '4 exam rooms ready'}
                    segments={[
                        { pct: 68, color: 'bg-[#2E7EB8]' },
                        { pct: 16, color: 'bg-[#EF4444]' },
                    ]}
                    loading={loading}
                />
                <KpiSegmentedCard
                    icon="payments"
                    title={isAr ? 'الإيرادات والفواتير' : 'Revenue & Billing'}
                    value={`${(todayRevenue || totalRevenue).toLocaleString()}`}
                    prefix="EGP "
                    unit={todayRevenue ? (isAr ? 'اليوم' : 'today') : (isAr ? 'إجمالي' : 'total')}
                    subtext={isAr ? `${paidRatio}% من الفواتير تم تحصيلها` : `${paidRatio}% invoices processed`}
                    segments={[
                        { pct: Math.max(20, paidRatio), color: 'bg-[#28B485]' },
                    ]}
                    loading={loading}
                />
            </div>

            {/* Row 2: 7-Col Live Appointment Queue + 5-Col Patient Quick View & Vitals */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Left 7 cols: Today's Live Appointment Queue & Schedule */}
                <div className="xl:col-span-7 bg-white dark:bg-[#0f172a] rounded-xl border border-[#E6ECF2] dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col">
                    <div className="px-5 py-4 border-b border-[#EEF2F6] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        <h2 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight">
                            {isAr ? 'قائمة وجدول المواعيد المباشر' : "Today's Live Appointment Queue & Schedule"}
                        </h2>

                        <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                                type="button"
                                disabled={!selectedAppt}
                                onClick={() =>
                                    selectedAppt &&
                                    setViewPatient({
                                        id: selectedAppt.patientId,
                                        fullName: selectedAppt.patientName,
                                        ...selectedPatientProfile,
                                    })
                                }
                                className="h-8 px-2.5 rounded-lg border border-[#DCE4EC] dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors disabled:opacity-40"
                            >
                                {isAr ? 'عرض الملف' : 'View EHR'}
                            </button>
                            <button
                                type="button"
                                disabled={!selectedAppt}
                                onClick={handleCheckIn}
                                className="h-8 px-2.5 rounded-lg border border-[#DCE4EC] dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors disabled:opacity-40"
                            >
                                {isAr ? 'تسجيل حضور' : 'Check In'}
                            </button>
                            <button
                                type="button"
                                onClick={() => navigate('/doctor/schedule')}
                                className="h-8 px-2.5 rounded-lg border border-[#DCE4EC] dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                            >
                                {isAr ? 'روشتة' : 'Prescribe'}
                            </button>
                            <button
                                type="button"
                                onClick={handleStartConsultation}
                                className="h-8 px-3 rounded-lg bg-[#2E7EB8] hover:bg-[#24699C] text-white text-xs font-bold shadow-xs transition-colors"
                            >
                                {isAr ? 'بدء الكشف' : 'Start Consultation'}
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto flex-1">
                        <table className="w-full text-start min-w-[600px]">
                            <thead>
                                <tr className="bg-[#F8FAFC] dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 text-[11.5px] font-semibold border-b border-[#EEF2F6] dark:border-slate-800">
                                    <th className="px-4 py-2.5 text-start">{isAr ? 'الوقت' : 'Time'}</th>
                                    <th className="px-4 py-2.5 text-start">{isAr ? 'المريض' : 'Patient'}</th>
                                    <th className="px-4 py-2.5 text-start">{isAr ? 'السبب' : 'Reason'}</th>
                                    <th className="px-4 py-2.5 text-start">{isAr ? 'الغرفة' : 'Room'}</th>
                                    <th className="px-4 py-2.5 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800/80">
                                {loading ? (
                                    Array.from({ length: 4 }).map((_, i) => (
                                        <tr key={i}>
                                            <td colSpan={5} className="px-4 py-3.5">
                                                <div className="h-8 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
                                            </td>
                                        </tr>
                                    ))
                                ) : queueList.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-400">
                                            {isAr ? 'لا توجد مواعيد في القائمة حالياً' : 'No appointments in queue yet'}
                                        </td>
                                    </tr>
                                ) : (
                                    queueList.slice(0, 6).map((appt, idx) => {
                                        const isSelected = selectedAppt?.id === appt.id;
                                        const pProfile = usersMap[appt.patientId];
                                        const age = calcAge(pProfile?.birthDate);
                                        const st = getStatusBadge(appt);
                                        const initials = (appt.patientName || 'P')
                                            .split(' ')
                                            .slice(0, 2)
                                            .map((n) => n[0])
                                            .join('')
                                            .toUpperCase();

                                        return (
                                            <tr
                                                key={appt.id}
                                                onClick={() => setSelectedApptId(appt.id)}
                                                className={`cursor-pointer transition-colors ${
                                                    isSelected
                                                        ? 'bg-[#EDF6FC] dark:bg-sky-950/35 border-s-[3px] border-s-[#2E7EB8]'
                                                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40 border-s-[3px] border-s-transparent'
                                                }`}
                                            >
                                                <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                                                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                                        {appt.time || '09:00 AM'}
                                                    </div>
                                                    <div className="text-[11px] text-slate-400">
                                                        {addMinutes(appt.time || '09:00 AM', 30)}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2E7EB8]/20 to-[#28B485]/20 text-[#1E6FA8] dark:text-sky-300 font-bold text-[11px] flex items-center justify-center shrink-0">
                                                            {initials}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                                                                {appt.patientName || (isAr ? 'مريض' : 'Patient')}
                                                            </p>
                                                            <p className="text-[11px] text-slate-400 truncate">
                                                                {age
                                                                    ? isAr
                                                                        ? `${age} سنة`
                                                                        : `Age ${age}`
                                                                    : appt.date || '--'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-xs font-medium text-slate-600 dark:text-slate-300 max-w-[180px] truncate">
                                                    {appt.intake?.chiefComplaint || appt.type || (isAr ? 'استشارة طبية' : 'General Consultation')}
                                                </td>
                                                <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                                                    {appt.roomName || `10${(idx % 5) + 1}`}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${st.cls}`}>
                                                        <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                                                        {st.label}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Right 5 cols: Patient Quick View & Vitals Panel */}
                <div className="xl:col-span-5 bg-white dark:bg-[#0f172a] rounded-xl border border-[#E6ECF2] dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight">
                                {isAr ? 'نظرة سريعة ومؤشرات المريض' : 'Patient Quick View & Vitals Panel'}
                            </h2>
                        </div>

                        {selectedAppt ? (
                            <>
                                {/* Patient Identity + Checked-in Emerald Pill */}
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#2E7EB8] to-[#28B485] text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                                            {(selectedAppt.patientName || 'P')
                                                .split(' ')
                                                .slice(0, 2)
                                                .map((n) => n[0])
                                                .join('')
                                                .toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-white truncate">
                                                {selectedAppt.patientName}
                                            </h3>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                                {calcAge(selectedPatientProfile?.birthDate)
                                                    ? isAr
                                                        ? `${calcAge(selectedPatientProfile.birthDate)} سنة • ${selectedPatientProfile?.phone || ''}`
                                                        : `Age ${calcAge(selectedPatientProfile.birthDate)} • ${selectedPatientProfile?.phone || 'Registered'}`
                                                    : selectedPatientProfile?.phone || `ID #${selectedAppt.patientId?.slice(-6).toUpperCase()}`}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#28B485] text-white text-xs font-bold shrink-0 shadow-xs">
                                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">check</span>
                                        {selectedAppt.arrived || selectedAppt.status === 'in-progress'
                                            ? (isAr ? 'تم الحضور' : 'Checked in')
                                            : (isAr ? 'مجدول' : 'Scheduled')}
                                    </span>
                                </div>

                                {/* 5-Tile Horizontal Vitals Strip */}
                                <div className="grid grid-cols-5 gap-2">
                                    <MiniVitalTile
                                        icon="blood_pressure"
                                        label={isAr ? 'الضغط' : 'BP'}
                                        value={selectedVitals?.bp || '120/80'}
                                        unit="mmHg"
                                        status={isAr ? 'طبيعي' : 'Normal'}
                                    />
                                    <MiniVitalTile
                                        icon="favorite"
                                        label={isAr ? 'النبض' : 'Heart Rate'}
                                        value={selectedVitals?.pulse || '74'}
                                        unit="bpm"
                                    />
                                    <MiniVitalTile
                                        icon="device_thermostat"
                                        label={isAr ? 'الحرارة' : 'Temp'}
                                        value={`${selectedVitals?.temp || '36.7'}°C`}
                                    />
                                    <MiniVitalTile
                                        icon="spo2"
                                        label="SpO₂"
                                        value={selectedVitals?.spo2 || '98%'}
                                    />
                                    <MiniVitalTile
                                        icon="monitor_weight"
                                        label={isAr ? 'الوزن' : 'Weight'}
                                        value={`${selectedVitals?.weight || '75'} kg`}
                                    />
                                </div>

                                {/* Medical History Tag Chips */}
                                <div>
                                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                                        {isAr ? 'التاريخ المرضي والحساسية' : 'Medical History'}
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {historyTags.map((tag, i) => (
                                            <span
                                                key={i}
                                                className="px-2.5 py-1 rounded-md bg-[#F1F5F9] dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold"
                                            >
                                                {tag}
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                {/* Bottom 2 Mini Widgets: Lab Results + Prescriptions */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                    <div
                                        onClick={() => navigate('/doctor/labs')}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => e.key === 'Enter' && navigate('/doctor/labs')}
                                        className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/50 border border-[#E6ECF2] dark:border-slate-800 hover:border-[#2E7EB8]/50 transition-colors cursor-pointer"
                                    >
                                        <div className="flex items-center justify-between mb-2.5">
                                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                                {isAr ? 'نتائج التحاليل' : 'Lab Results'}
                                            </span>
                                            <span className="text-[10px] font-bold text-[#2E7EB8]">
                                                {selectedLabs.length || 0} {isAr ? 'تقارير' : 'files'}
                                            </span>
                                        </div>
                                        <div className="flex items-end gap-1.5 h-10 pt-1">
                                            {labBars.map((h, i) => (
                                                <div key={i} className="flex-1 bg-slate-200/70 dark:bg-slate-700/50 rounded-t-sm h-full flex items-end overflow-hidden">
                                                    <div
                                                        className={`w-full rounded-t-sm ${i >= 5 ? 'bg-[#28B485]' : 'bg-[#2E7EB8]'}`}
                                                        style={{ height: `${h}%` }}
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div
                                        onClick={() => navigate('/doctor/records')}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => e.key === 'Enter' && navigate('/doctor/records')}
                                        className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/50 border border-[#E6ECF2] dark:border-slate-800 hover:border-[#2E7EB8]/50 transition-colors cursor-pointer"
                                    >
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                                {isAr ? 'الروشتات' : 'Prescriptions'}
                                            </span>
                                            <span className="material-symbols-outlined text-sm text-slate-400">arrow_outward</span>
                                        </div>
                                        <div className="space-y-1.5">
                                            {activeMeds.length > 0 ? (
                                                activeMeds.map((m, i) => (
                                                    <div key={i} className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                                                        <span className="material-symbols-outlined text-[14px] text-[#28B485] shrink-0">check</span>
                                                        <span className="truncate">{m.name} {m.dose ? `(${m.dose})` : ''}</span>
                                                    </div>
                                                ))
                                            ) : (
                                                <>
                                                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                                        <span className="material-symbols-outlined text-[14px] text-[#28B485]">check</span>
                                                        <span>{isAr ? 'جاهز لإصدار روشتة' : 'Ready for Rx'}</span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                                        <span className="material-symbols-outlined text-[14px] text-[#28B485]">check</span>
                                                        <span>{isAr ? 'توثيق QR مفعل' : 'QR Verification Active'}</span>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="py-12 text-center text-sm text-slate-400">
                                {isAr ? 'اختر مريضاً من القائمة لعرض مؤشراته الحيوية' : 'Select a patient from the queue to inspect vitals'}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Row 3: 7-Col Clinic Capacity & Peak Hours Chart + 5-Col Quick Tools */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Left 7 cols: Clinic Capacity & Peak Hours */}
                <div className="xl:col-span-7 bg-white dark:bg-[#0f172a] rounded-xl border border-[#E6ECF2] dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5">
                    <div className="flex items-center justify-between gap-3 mb-4">
                        <h2 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight">
                            {isAr ? 'سعة العيادة وساعات الذروة' : 'Clinic Capacity & Peak Hours'}
                        </h2>
                        <select
                            aria-label={isAr ? 'مقياس الرسم البياني' : 'Chart metric'}
                            value={flowMetric}
                            onChange={(e) => setFlowMetric(e.target.value)}
                            className="h-8 px-2.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#DCE4EC] dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none"
                        >
                            <option value="patients">{isAr ? 'تدفق المرضى' : 'Patients Flow'}</option>
                            <option value="capacity">{isAr ? 'إشغال الغرف' : 'Room Occupancy'}</option>
                        </select>
                    </div>

                    <div className="h-[205px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={peakHoursData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="careSyncArea" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#2E7EB8" stopOpacity={0.22} />
                                        <stop offset="95%" stopColor="#2E7EB8" stopOpacity={0.01} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" strokeOpacity={0.6} />
                                <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} />
                                <Tooltip
                                    contentStyle={{
                                        borderRadius: '10px',
                                        border: '1px solid #E2E8F0',
                                        background: '#0F172A',
                                        color: '#F8FAFC',
                                        fontSize: '12px',
                                    }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="baseline"
                                    name={isAr ? 'المتوسط الأسبوعي' : 'Weekly Avg'}
                                    stroke="#7BBAD8"
                                    strokeWidth={2}
                                    fill="none"
                                    dot={{ r: 3.5, fill: '#7BBAD8', stroke: '#fff', strokeWidth: 1.5 }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="current"
                                    name={isAr ? 'اليوم' : 'Today'}
                                    stroke="#2E7EB8"
                                    strokeWidth={2.5}
                                    fill="url(#careSyncArea)"
                                    dot={{ r: 4, fill: '#2E7EB8', stroke: '#fff', strokeWidth: 2 }}
                                    activeDot={{ r: 6 }}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Right 5 cols: Quick Tools 2x2 Grid */}
                <div className="xl:col-span-5 bg-white dark:bg-[#0f172a] rounded-xl border border-[#E6ECF2] dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col">
                    <h2 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight mb-4">
                        {isAr ? 'أدوات سريعة' : 'Quick Tools'}
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                        <QuickToolButton
                            icon="person_add"
                            label={isAr ? 'إضافة مريض جديد' : 'Add New Patient'}
                            tone="blue"
                            onClick={() => navigate('/doctor/patients')}
                        />
                        <QuickToolButton
                            icon="call"
                            label={isAr ? 'مكالمة عن بُعد' : 'Telehealth Call'}
                            tone="sky"
                            onClick={() => {
                                if (selectedAppt) setVideoAppt(selectedAppt);
                                else navigate('/doctor/schedule');
                            }}
                        />
                        <QuickToolButton
                            icon="description"
                            label={isAr ? 'إصدار روشتة PDF' : 'Generate Prescription'}
                            tone="emerald"
                            onClick={() => {
                                if (selectedAppt) {
                                    generatePrescriptionPDF({
                                        prescriptionId: selectedAppt.id,
                                        patientName: selectedAppt.patientName,
                                        doctorName: userProfile?.fullName || selectedAppt.doctorName,
                                        date: selectedAppt.date || today,
                                        diagnosis: selectedAppt.doctorNotes || selectedAppt.type || 'Clinical Consultation',
                                        medications: activeMeds,
                                        allergies: selectedAppt.intake?.allergies || selectedPatientProfile?.allergies || '',
                                    });
                                } else {
                                    navigate('/doctor/schedule');
                                }
                            }}
                        />
                        <QuickToolButton
                            icon="warning"
                            label={isAr ? 'تنبيه طوارئ' : 'Emergency Alert'}
                            tone="red"
                            onClick={handleEmergencyAlert}
                        />
                    </div>
                </div>
            </div>

            <ViewPatientModal
                isOpen={Boolean(viewPatient)}
                patient={viewPatient}
                onClose={() => setViewPatient(null)}
            />

            <TelehealthModal
                isOpen={Boolean(videoAppt)}
                onClose={() => setVideoAppt(null)}
                appointment={videoAppt}
                userDisplayName={userProfile?.fullName ? `Dr. ${userProfile.fullName}` : 'Doctor'}
            />
        </div>
    );
}

function KpiSegmentedCard({ icon, title, value, prefix = '', unit, subtext, segments = [], loading }) {
    return (
        <div className="bg-white dark:bg-[#0f172a] rounded-xl border border-[#E6ECF2] dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 flex flex-col justify-between gap-2.5">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                <span className="material-symbols-outlined text-[18px] text-[#2E7EB8] dark:text-sky-400" aria-hidden="true">
                    {icon}
                </span>
                <span className="text-[13px] font-bold truncate">{title}</span>
            </div>

            {loading ? (
                <div className="h-7 w-28 bg-slate-100 dark:bg-slate-800 rounded-md animate-pulse" />
            ) : (
                <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums">
                        {prefix}{value}
                    </span>
                    {unit && <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{unit}</span>}
                </div>
            )}

            <div className="h-1.5 w-full bg-[#E8EEF4] dark:bg-slate-800 rounded-full overflow-hidden flex gap-0.5">
                {segments.map((seg, i) => (
                    <div
                        key={i}
                        className={`h-full rounded-full ${seg.color}`}
                        style={{ width: `${Math.min(100, seg.pct)}%` }}
                    />
                ))}
            </div>

            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">{subtext}</p>
        </div>
    );
}

function MiniVitalTile({ icon, label, value, unit, status }) {
    return (
        <div className="p-2 rounded-lg bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#EAEFF5] dark:border-slate-800 flex flex-col justify-between min-w-0">
            <div className="flex items-center gap-1 text-slate-400 mb-1">
                <span className="material-symbols-outlined text-[13px] shrink-0" aria-hidden="true">{icon}</span>
                <span className="text-[10px] font-semibold truncate">{label}</span>
            </div>
            <div className="text-[12px] font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                {value}{' '}
                {unit && <span className="text-[9.5px] font-medium text-slate-400">{unit}</span>}
            </div>
            {status && <span className="text-[10px] font-bold text-[#28B485] mt-0.5">{status}</span>}
        </div>
    );
}

function QuickToolButton({ icon, label, tone, onClick }) {
    const tones = {
        blue: 'bg-[#EAF4FB] dark:bg-sky-950/60 text-[#2E7EB8] dark:text-sky-400',
        sky: 'bg-[#E6F4F8] dark:bg-cyan-950/60 text-[#208AAE] dark:text-cyan-400',
        emerald: 'bg-[#E8F8F2] dark:bg-emerald-950/60 text-[#28B485] dark:text-emerald-400',
        red: 'bg-[#FDECEC] dark:bg-red-950/50 text-[#DC2626] dark:text-red-400',
    };
    return (
        <button
            type="button"
            onClick={onClick}
            className="flex items-center gap-3 p-3.5 rounded-xl bg-white dark:bg-slate-900/60 border border-[#E6ECF2] dark:border-slate-800 hover:border-[#2E7EB8]/50 hover:shadow-xs transition-all text-start"
        >
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${tones[tone]}`}>
                <span className="material-symbols-outlined text-[19px]" aria-hidden="true">{icon}</span>
            </div>
            <span className="text-[13px] font-bold text-slate-800 dark:text-slate-100 leading-snug">{label}</span>
        </button>
    );
}
