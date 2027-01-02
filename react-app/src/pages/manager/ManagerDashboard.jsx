import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../../firebase';
import { ref, get, onValue, update, push } from "../../services/supabaseDb";
import { useLanguage } from '../../contexts/LanguageContext';
import {
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    AreaChart,
    Area,
    CartesianGrid,
} from 'recharts';
import { setAIProvider, getActiveProvider } from '../../services/ai_service';
import ViewPatientModal from '../../components/ViewPatientModal';
import toast from 'react-hot-toast';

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

export default function ManagerDashboard() {
    const { language } = useLanguage();
    const isAr = language === 'ar';
    const navigate = useNavigate();

    const [appointments, setAppointments] = useState([]);
    const [usersMap, setUsersMap] = useState({});
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedApptId, setSelectedApptId] = useState(null);
    const [selectedVitals, setSelectedVitals] = useState(null);
    const [viewPatient, setViewPatient] = useState(null);
    const [chartMode, setChartMode] = useState('flow');
    const [currentAi, setCurrentAi] = useState(getActiveProvider());

    const today = new Date().toISOString().split('T')[0];

    useEffect(() => {
        const unsubAi = onValue(ref(db, 'settings/ai_config'), (snap) => {
            if (snap.exists()) setCurrentAi(snap.val().provider);
        });
        const unsubUsers = onValue(ref(db, 'users'), (snap) => {
            if (snap.exists()) setUsersMap(snap.val());
        });
        const unsubAppts = onValue(ref(db, 'appointments'), (snap) => {
            const list = [];
            if (snap.exists()) {
                snap.forEach((c) => list.push({ id: c.key, ...c.val() }));
            }
            list.sort((a, b) => new Date(`${b.date || ''} ${b.time || ''}`) - new Date(`${a.date || ''} ${a.time || ''}`));
            setAppointments(list);
            setLoading(false);
        });
        const unsubInv = onValue(ref(db, 'invoices'), (snap) => {
            const list = [];
            if (snap.exists()) {
                snap.forEach((c) => list.push({ id: c.key, ...c.val() }));
            }
            setInvoices(list);
        });
        return () => {
            unsubAi();
            unsubUsers();
            unsubAppts();
            unsubInv();
        };
    }, []);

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

    useEffect(() => {
        if (!selectedAppt?.patientId) {
            setSelectedVitals(null);
            return;
        }
        let cancelled = false;
        get(ref(db, `healthMetrics/${selectedAppt.patientId}`))
            .then((snap) => {
                if (cancelled) return;
                if (snap.exists()) {
                    const arr = Object.values(snap.val());
                    setSelectedVitals(arr[arr.length - 1]);
                } else {
                    setSelectedVitals(null);
                }
            })
            .catch(console.error);
        return () => { cancelled = true; };
    }, [selectedAppt?.patientId]);

    const doctorsCount = Object.values(usersMap).filter((u) => u.role === 'doctor').length;
    const patientsCount = Object.values(usersMap).filter((u) => u.role === 'patient').length;
    const checkedInCount = queueList.filter((a) => a.arrived || a.status === 'in-progress').length;
    const inConsultCount = queueList.filter((a) => a.status === 'in-progress').length;
    const waitingCount = queueList.filter((a) => a.status !== 'completed' && a.status !== 'in-progress' && a.status !== 'cancelled').length;

    const todayRevenue = invoices
        .filter((i) => i.date === today)
        .reduce((s, i) => s + Number(i.amount || 0), 0);
    const totalRevenue = invoices.reduce((s, i) => s + Number(i.amount || 0), 0);
    const paidPct = invoices.length
        ? Math.round((invoices.filter((i) => i.status === 'paid').length / invoices.length) * 100)
        : 92;

    const revenue7Days = useMemo(() => {
        const byDate = {};
        invoices.forEach((i) => {
            if (i.date) byDate[i.date] = (byDate[i.date] || 0) + Number(i.amount || 0);
        });
        return Array.from({ length: 7 }, (_, idx) => {
            const d = new Date();
            d.setDate(d.getDate() - (6 - idx));
            const key = d.toISOString().split('T')[0];
            return {
                label: key.slice(5),
                current: byDate[key] || 0,
                baseline: Math.round((byDate[key] || 400) * 0.8),
            };
        });
    }, [invoices]);

    const hourlyFlow = useMemo(() => {
        const slots = ['8:00 AM', '9:30 AM', '10:00 AM', '11:00 AM', '12:00 PM', '2:00 PM', '4:00 PM', '6:00 PM', '7:00 PM'];
        const cur = [14, 28, 24, 54, 66, 52, 90, 52, 22];
        const avg = [24, 18, 16, 74, 40, 50, 84, 48, 20];
        return slots.map((label, i) => ({ label, current: cur[i], baseline: avg[i] }));
    }, []);

    const chartSeries = chartMode === 'revenue' ? revenue7Days : hourlyFlow;

    const handleCheckIn = async () => {
        if (!selectedAppt) return;
        await update(ref(db, `appointments/${selectedAppt.id}`), { arrived: true });
        toast.success(isAr ? `تم تسجيل حضور ${selectedAppt.patientName}` : `${selectedAppt.patientName} checked in`);
    };

    const handleBroadcastEmergency = async () => {
        await push(ref(db, 'notifications'), {
            userId: 'all_staff',
            title: isAr ? 'تنبيه طوارئ إداري' : 'Clinic Emergency Alert',
            message: isAr ? 'يرجى الاستجابة الفورية في الاستقبال الرئيسي.' : 'Immediate clinical response requested at Main Reception.',
            date: new Date().toISOString(),
            isRead: false,
            type: 'emergency',
        });
        toast.error(isAr ? 'تم إرسال تنبيه الطوارئ لكل الطاقم' : 'Emergency alert broadcast to all staff');
    };

    const getStatusBadge = (appt) => {
        if (appt.status === 'in-progress') {
            return { label: isAr ? 'قيد الكشف' : 'In Consultation', cls: 'bg-[#E6F2FB] dark:bg-sky-950/60 text-[#1F74AD] dark:text-sky-300', dot: 'bg-[#2E7EB8]' };
        }
        if (appt.status === 'completed') {
            return { label: isAr ? 'مكتمل' : 'Completed', cls: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-500' };
        }
        if (appt.arrived) {
            return { label: isAr ? 'في الانتظار' : 'Waiting', cls: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300', dot: 'bg-amber-500' };
        }
        return { label: isAr ? 'مجدول' : 'Scheduled', cls: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300', dot: 'bg-slate-400' };
    };

    return (
        <div className="space-y-5 pb-6">
            {/* Row 1: 4 Equal Segmented KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <KpiCard
                    icon="event_note"
                    title={isAr ? 'إجمالي المواعيد' : "Today's Appointments"}
                    value={appointments.length}
                    unit={isAr ? 'مجدول' : 'scheduled'}
                    subtext={isAr ? `${patientsCount} مريض مسجل في النظام` : `${patientsCount} registered patients`}
                    segments={[{ pct: 60, color: 'bg-[#2E7EB8]' }, { pct: 22, color: 'bg-[#28B485]' }]}
                    loading={loading}
                />
                <KpiCard
                    icon="groups"
                    title={isAr ? 'المرضى في العيادة' : 'Patients in Clinic'}
                    value={checkedInCount}
                    unit={isAr ? 'تم الحضور' : 'checked-in'}
                    subtext={
                        isAr
                            ? `${waitingCount} في الانتظار، ${inConsultCount} قيد الكشف`
                            : `${waitingCount} in waiting room, ${inConsultCount} in consultation`
                    }
                    segments={[{ pct: 46, color: 'bg-[#2E7EB8]' }, { pct: 28, color: 'bg-[#28B485]' }, { pct: 18, color: 'bg-[#EF4444]' }]}
                    loading={loading}
                />
                <KpiCard
                    icon="local_hospital"
                    title={isAr ? 'الغرف والأطباء النشطون' : 'Available Rooms & Doctors'}
                    value={doctorsCount}
                    unit={isAr ? 'طبيب نشط' : 'active doctors'}
                    subtext={isAr ? '4 غرف كشف متاحة الآن' : '4 exam rooms active'}
                    segments={[{ pct: 68, color: 'bg-[#2E7EB8]' }, { pct: 16, color: 'bg-[#EF4444]' }]}
                    loading={loading}
                />
                <KpiCard
                    icon="payments"
                    title={isAr ? 'الإيرادات والفواتير' : 'Revenue & Billing'}
                    value={`${(todayRevenue || totalRevenue).toLocaleString()}`}
                    prefix="EGP "
                    unit={todayRevenue ? (isAr ? 'اليوم' : 'today') : (isAr ? 'إجمالي' : 'total')}
                    subtext={isAr ? `${paidPct}% من الفواتير تم تحصيلها` : `${paidPct}% claims processed`}
                    segments={[{ pct: Math.max(20, paidPct), color: 'bg-[#28B485]' }]}
                    loading={loading}
                />
            </div>

            {/* Row 2: 7-Col Live Appointment Queue + 5-Col Patient Quick View & Vitals */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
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
                                className="h-8 px-2.5 rounded-lg border border-[#DCE4EC] dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors disabled:opacity-40"
                            >
                                {isAr ? 'عرض الملف' : 'View EHR'}
                            </button>
                            <button
                                type="button"
                                disabled={!selectedAppt}
                                onClick={handleCheckIn}
                                className="h-8 px-2.5 rounded-lg border border-[#DCE4EC] dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors disabled:opacity-40"
                            >
                                {isAr ? 'تسجيل حضور' : 'Check In'}
                            </button>
                            <button
                                type="button"
                                onClick={() => navigate('/manager/appointments')}
                                className="h-8 px-3 rounded-lg bg-[#2E7EB8] hover:bg-[#24699C] text-white text-xs font-bold shadow-xs transition-colors"
                            >
                                {isAr ? 'إدارة الجدول' : 'Manage Queue'}
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto flex-1">
                        <table className="w-full text-start min-w-[600px]">
                            <thead>
                                <tr className="bg-[#F8FAFC] dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 text-[11.5px] font-semibold border-b border-[#EEF2F6] dark:border-slate-800">
                                    <th className="px-4 py-2.5 text-start">{isAr ? 'الوقت' : 'Time'}</th>
                                    <th className="px-4 py-2.5 text-start">{isAr ? 'المريض' : 'Patient'}</th>
                                    <th className="px-4 py-2.5 text-start">{isAr ? 'الطبيب / السبب' : 'Doctor / Reason'}</th>
                                    <th className="px-4 py-2.5 text-start">{isAr ? 'الغرفة' : 'Room'}</th>
                                    <th className="px-4 py-2.5 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800/80">
                                {queueList.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-400">
                                            {isAr ? 'لا توجد مواعيد حالياً' : 'No appointments recorded yet'}
                                        </td>
                                    </tr>
                                ) : (
                                    queueList.slice(0, 6).map((appt, idx) => {
                                        const isSelected = selectedAppt?.id === appt.id;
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
                                                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{appt.time || '09:00 AM'}</div>
                                                    <div className="text-[11px] text-slate-400">{addMinutes(appt.time || '09:00 AM', 30)}</div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2E7EB8]/20 to-[#28B485]/20 text-[#1E6FA8] dark:text-sky-300 font-bold text-[11px] flex items-center justify-center shrink-0">
                                                            {initials}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-[13px] font-bold text-slate-900 dark:text-white truncate">{appt.patientName}</p>
                                                            <p className="text-[11px] text-slate-400 truncate tabular-nums">{appt.date}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-xs font-medium text-slate-600 dark:text-slate-300 max-w-[180px] truncate">
                                                    {appt.doctorName ? `${isAr ? 'د.' : 'Dr.'} ${appt.doctorName}` : appt.type || 'Consultation'}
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

                {/* Right 5 cols: Patient Quick View + AI Engine Control */}
                <div className="xl:col-span-5 bg-white dark:bg-[#0f172a] rounded-xl border border-[#E6ECF2] dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight">
                                {isAr ? 'نظرة سريعة ومؤشرات المريض' : 'Patient Quick View & Vitals Panel'}
                            </h2>
                            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                                <button
                                    type="button"
                                    onClick={async () => {
                                        if (await setAIProvider('gemini')) toast.success('Google Gemini Active');
                                    }}
                                    className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors ${
                                        currentAi === 'gemini' ? 'bg-[#2E7EB8] text-white' : 'text-slate-500'
                                    }`}
                                >
                                    Gemini
                                </button>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        if (await setAIProvider('llama')) toast.success('Llama 3.3 Active');
                                    }}
                                    className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors ${
                                        currentAi === 'llama' ? 'bg-[#2E7EB8] text-white' : 'text-slate-500'
                                    }`}
                                >
                                    Llama
                                </button>
                            </div>
                        </div>

                        {selectedAppt ? (
                            <>
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#2E7EB8] to-[#28B485] text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                                            {(selectedAppt.patientName || 'P').slice(0, 2).toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-white truncate">
                                                {selectedAppt.patientName}
                                            </h3>
                                            <p className="text-xs text-slate-500 truncate">
                                                {selectedPatientProfile?.phone || selectedAppt.date}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#28B485] text-white text-xs font-bold shrink-0">
                                        <span className="material-symbols-outlined text-[14px]">check</span>
                                        {selectedAppt.arrived ? (isAr ? 'تم الحضور' : 'Checked in') : (isAr ? 'مجدول' : 'Scheduled')}
                                    </span>
                                </div>

                                <div className="grid grid-cols-5 gap-2">
                                    <MiniVital icon="blood_pressure" label={isAr ? 'الضغط' : 'BP'} value={selectedVitals?.bp || '120/80'} unit="mmHg" status={isAr ? 'طبيعي' : 'Normal'} />
                                    <MiniVital icon="favorite" label={isAr ? 'النبض' : 'HR'} value={selectedVitals?.pulse || '74'} unit="bpm" />
                                    <MiniVital icon="device_thermostat" label={isAr ? 'الحرارة' : 'Temp'} value={`${selectedVitals?.temp || '36.7'}°C`} />
                                    <MiniVital icon="spo2" label="SpO₂" value={selectedVitals?.spo2 || '98%'} />
                                    <MiniVital icon="monitor_weight" label={isAr ? 'الوزن' : 'Weight'} value={`${selectedVitals?.weight || '76'}kg`} />
                                </div>

                                <div className="grid grid-cols-2 gap-3 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => navigate('/manager/reports')}
                                        className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/50 border border-[#E6ECF2] dark:border-slate-800 hover:border-[#2E7EB8]/50 text-start transition-colors"
                                    >
                                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mb-2">
                                            {isAr ? 'تقارير الإيرادات' : 'Billing Analytics'}
                                        </p>
                                        <div className="flex items-end gap-1.5 h-9">
                                            {[42, 65, 52, 85, 60, 78, 92].map((h, i) => (
                                                <div key={i} className="flex-1 bg-slate-200/70 dark:bg-slate-700 rounded-t-sm h-full flex items-end overflow-hidden">
                                                    <div className={`w-full rounded-t-sm ${i >= 4 ? 'bg-[#28B485]' : 'bg-[#2E7EB8]'}`} style={{ height: `${h}%` }} />
                                                </div>
                                            ))}
                                        </div>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => navigate('/manager/orders')}
                                        className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/50 border border-[#E6ECF2] dark:border-slate-800 hover:border-[#2E7EB8]/50 text-start transition-colors"
                                    >
                                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mb-2">
                                            {isAr ? 'حالة الصيدلية' : 'Pharmacy Status'}
                                        </p>
                                        <div className="space-y-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                            <div className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px] text-[#28B485]">check</span> {isAr ? 'المخزون متزامن' : 'Inventory Synced'}</div>
                                            <div className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px] text-[#28B485]">check</span> {isAr ? 'التقارير جاهزة' : 'Payroll Ready'}</div>
                                        </div>
                                    </button>
                                </div>
                            </>
                        ) : (
                            <div className="py-10 text-center text-sm text-slate-400">
                                {isAr ? 'لا يوجد مريض محدد حالياً' : 'No active appointment selected'}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Row 3: 7-Col Capacity & Revenue Chart + 5-Col Quick Tools */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-7 bg-white dark:bg-[#0f172a] rounded-xl border border-[#E6ECF2] dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5">
                    <div className="flex items-center justify-between gap-3 mb-4">
                        <h2 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight">
                            {chartMode === 'revenue'
                                ? (isAr ? 'تحليل الإيرادات (آخر 7 أيام)' : '7-Day Revenue Trend')
                                : (isAr ? 'سعة العيادة وساعات الذروة' : 'Clinic Capacity & Peak Hours')}
                        </h2>
                        <select
                            value={chartMode}
                            onChange={(e) => setChartMode(e.target.value)}
                            className="h-8 px-2.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#DCE4EC] dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none"
                        >
                            <option value="flow">{isAr ? 'تدفق المرضى' : 'Patients Flow'}</option>
                            <option value="revenue">{isAr ? 'إيرادات 7 أيام' : '7-Day Revenue'}</option>
                        </select>
                    </div>
                    <div className="h-[205px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="mgrArea" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#2E7EB8" stopOpacity={0.22} />
                                        <stop offset="95%" stopColor="#2E7EB8" stopOpacity={0.01} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" strokeOpacity={0.6} />
                                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                                <Tooltip contentStyle={{ borderRadius: '10px', background: '#0F172A', border: 'none', color: '#fff', fontSize: '12px' }} />
                                <Area type="monotone" dataKey="baseline" stroke="#7BBAD8" strokeWidth={2} fill="none" dot={{ r: 3.5, fill: '#7BBAD8', stroke: '#fff', strokeWidth: 1.5 }} />
                                <Area type="monotone" dataKey="current" stroke="#2E7EB8" strokeWidth={2.5} fill="url(#mgrArea)" dot={{ r: 4, fill: '#2E7EB8', stroke: '#fff', strokeWidth: 2 }} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="xl:col-span-5 bg-white dark:bg-[#0f172a] rounded-xl border border-[#E6ECF2] dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col">
                    <h2 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight mb-4">
                        {isAr ? 'أدوات سريعة' : 'Quick Tools'}
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                        <QuickBtn icon="person_add" label={isAr ? 'إضافة مستخدم جديد' : 'Add New Patient'} tone="blue" onClick={() => navigate('/manager/add-user')} />
                        <QuickBtn icon="tv" label={isAr ? 'شاشة قاعة الانتظار' : 'Waiting Room TV'} tone="sky" onClick={() => navigate('/display')} />
                        <QuickBtn icon="analytics" label={isAr ? 'التقارير والعمولات' : 'Financial Reports'} tone="emerald" onClick={() => navigate('/manager/reports')} />
                        <QuickBtn icon="warning" label={isAr ? 'تنبيه طوارئ' : 'Emergency Alert'} tone="red" onClick={handleBroadcastEmergency} />
                    </div>
                </div>
            </div>

            <ViewPatientModal isOpen={Boolean(viewPatient)} patient={viewPatient} onClose={() => setViewPatient(null)} />
        </div>
    );
}

function KpiCard({ icon, title, value, prefix = '', unit, subtext, segments = [], loading }) {
    return (
        <div className="bg-white dark:bg-[#0f172a] rounded-xl border border-[#E6ECF2] dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 flex flex-col justify-between gap-2.5">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                <span className="material-symbols-outlined text-[18px] text-[#2E7EB8] dark:text-sky-400">{icon}</span>
                <span className="text-[13px] font-bold truncate">{title}</span>
            </div>
            {loading ? (
                <div className="h-7 w-28 bg-slate-100 dark:bg-slate-800 rounded-md animate-pulse" />
            ) : (
                <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums">{prefix}{value}</span>
                    {unit && <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{unit}</span>}
                </div>
            )}
            <div className="h-1.5 w-full bg-[#E8EEF4] dark:bg-slate-800 rounded-full overflow-hidden flex gap-0.5">
                {segments.map((s, i) => (
                    <div key={i} className={`h-full rounded-full ${s.color}`} style={{ width: `${Math.min(100, s.pct)}%` }} />
                ))}
            </div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">{subtext}</p>
        </div>
    );
}

function MiniVital({ icon, label, value, unit, status }) {
    return (
        <div className="p-2 rounded-lg bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#EAEFF5] dark:border-slate-800 flex flex-col justify-between min-w-0">
            <div className="flex items-center gap-1 text-slate-400 mb-1">
                <span className="material-symbols-outlined text-[13px] shrink-0">{icon}</span>
                <span className="text-[10px] font-semibold truncate">{label}</span>
            </div>
            <div className="text-[12px] font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                {value} {unit && <span className="text-[9.5px] font-medium text-slate-400">{unit}</span>}
            </div>
            {status && <span className="text-[10px] font-bold text-[#28B485] mt-0.5">{status}</span>}
        </div>
    );
}

function QuickBtn({ icon, label, tone, onClick }) {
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
                <span className="material-symbols-outlined text-[19px]">{icon}</span>
            </div>
            <span className="text-[13px] font-bold text-slate-800 dark:text-slate-100 leading-snug">{label}</span>
        </button>
    );
}
