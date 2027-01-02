import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../../firebase';
import { ref, get, remove, update, push, onValue } from "../../services/supabaseDb";
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import { logAuditEvent } from '../../utils/auditLog';
import { openWhatsAppReminder } from '../../utils/whatsapp';
import ConfirmModal from '../../components/ConfirmModal';
import Modal from '../../components/Modal';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';
import { CLINIC_ROOMS, TIME_SLOTS } from '../../utils/clinicalTemplates';

export default function ManagerAppointments() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [appointments, setAppointments] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [blocks, setBlocks] = useState([]);
    const [loading, setLoading] = useState(true);

    const [viewMode, setViewMode] = useState('calendar'); // 'calendar' | 'list'
    const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [viewModal, setViewModal] = useState({ isOpen: false, data: null });
    const [deleteModal, setDeleteModal] = useState({ isOpen: false, data: null });
    const [blockModal, setBlockModal] = useState(false);
    const [blockForm, setBlockForm] = useState({
        doctorId: '',
        roomId: '',
        date: new Date().toISOString().split('T')[0],
        time: '10:00',
        fullDay: false,
        reason: '',
    });
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        const unsubAppts = onValue(ref(db, 'appointments'), (snap) => {
            const results = [];
            if (snap.exists()) {
                snap.forEach((child) => results.push({ id: child.key, ...child.val() }));
            }
            setAppointments(results.reverse());
            setLoading(false);
        });

        const unsubBlocks = onValue(ref(db, 'scheduleBlocks'), (snap) => {
            const results = [];
            if (snap.exists()) {
                snap.forEach((child) => results.push({ id: child.key, ...child.val() }));
            }
            setBlocks(results);
        });

        get(ref(db, 'users')).then((snap) => {
            const docs = [];
            if (snap.exists()) {
                snap.forEach((u) => {
                    if (u.val().role === 'doctor') docs.push({ id: u.key, ...u.val() });
                });
            }
            setDoctors(docs);
        });

        return () => {
            unsubAppts();
            unsubBlocks();
        };
    }, []);

    const handleCheckIn = async (appt) => {
        setActionLoading(true);
        try {
            await update(ref(db, `appointments/${appt.id}`), { arrived: true, status: 'in-progress' });
            await push(ref(db, 'notifications'), {
                userId: appt.doctorId,
                title: isAr ? 'وصول مريض' : 'Patient Arrived',
                message: isAr
                    ? `المريض ${appt.patientName} وصل الآن وهو في قاعة الانتظار.`
                    : `${appt.patientName} has checked in and is in the waiting area.`,
                date: new Date().toISOString(),
                isRead: false,
                type: 'checkin',
            });
            toast.success(isAr ? `تم تسجيل وصول ${appt.patientName}` : `${appt.patientName} checked in`);
        } catch (error) {
            console.error(error);
            toast.error(isAr ? 'تعذر تسجيل وصول المريض' : 'Failed to check in patient');
        } finally {
            setActionLoading(false);
        }
    };

    const handleDelete = async () => {
        setActionLoading(true);
        try {
            await remove(ref(db, `appointments/${deleteModal.data.id}`));
            setDeleteModal({ isOpen: false, data: null });
            toast.success(isAr ? 'تم إلغاء الموعد بنجاح' : 'Appointment cancelled');
        } catch (error) {
            console.error(error);
            toast.error(isAr ? 'تعذر إلغاء الموعد' : 'Failed to cancel appointment');
        } finally {
            setActionLoading(false);
        }
    };

    const handleCreateBlock = async (e) => {
        e.preventDefault();
        if (!blockForm.doctorId && !blockForm.roomId) {
            toast.error(isAr ? 'اختر طبيباً أو غرفة كشف لإغلاقها' : 'Select a doctor or clinic room to block');
            return;
        }
        setActionLoading(true);
        try {
            await push(ref(db, 'scheduleBlocks'), {
                ...blockForm,
                createdAt: new Date().toISOString(),
            });
            await logAuditEvent({
                action: 'slot_blocked',
                actorName: 'Manager',
                actorRole: 'manager',
                target: blockForm.date,
                details: `Blocked ${blockForm.fullDay ? 'full day' : blockForm.time} (${blockForm.reason || 'OOO'})`,
            });
            toast.success(isAr ? 'تم حجب الموعد بنجاح (لن يظهر للحجز)' : 'Schedule block added — online booking paused for this slot');
            setBlockModal(false);
            setBlockForm((prev) => ({ ...prev, reason: '' }));
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر حفظ الحجب' : 'Failed to add block');
        } finally {
            setActionLoading(false);
        }
    };

    const handleRemoveBlock = async (blockId) => {
        try {
            await remove(ref(db, `scheduleBlocks/${blockId}`));
            toast.success(isAr ? 'تم إزالة الحجب' : 'Block removed');
        } catch (err) {
            console.error(err);
        }
    };

    const dayAppointments = useMemo(
        () => appointments.filter((a) => a.date === selectedDate && a.status !== 'cancelled'),
        [appointments, selectedDate]
    );

    const dayBlocks = useMemo(() => blocks.filter((b) => b.date === selectedDate), [blocks, selectedDate]);

    const columns = useMemo(() => {
        if (doctors.length > 0) {
            return doctors.map((d) => ({ id: d.id, type: 'doctor', title: isAr ? `د. ${d.fullName}` : `Dr. ${d.fullName}`, sub: d.specialization || '' }));
        }
        return CLINIC_ROOMS.map((r) => ({ id: r.id, type: 'room', title: isAr ? r.nameAr : r.nameEn, sub: '' }));
    }, [doctors, isAr]);

    return (
        <div className="space-y-6 pb-8">
            {/* Header & View Controls */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'الجدول المرئي وإدارة المواعيد' : 'Visual Schedule & Appointments'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {isAr
                            ? 'متابعة حضور المرضى، جدول الأطباء والغرف، وحجب الأوقات غير المتاحة.'
                            : 'Multi-doctor daily calendar, room availability blocks, and patient check-ins.'}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 rounded-xl">
                        <button
                            type="button"
                            onClick={() => setViewMode('calendar')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                                viewMode === 'calendar'
                                    ? 'bg-cyan-700 text-white'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                        >
                            <span className="material-symbols-outlined text-base" aria-hidden="true">calendar_view_day</span>
                            <span>{isAr ? 'الجدول المرئي' : 'Calendar'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                                viewMode === 'list'
                                    ? 'bg-cyan-700 text-white'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                        >
                            <span className="material-symbols-outlined text-base" aria-hidden="true">view_list</span>
                            <span>{isAr ? 'قائمة' : 'List'}</span>
                        </button>
                    </div>

                    <Button variant="secondary" size="sm" onClick={() => setBlockModal(true)}>
                        <span className="material-symbols-outlined text-base" aria-hidden="true">block</span>
                        <span>{isAr ? 'حجب وقت / غرفة' : 'Block Slot / Room'}</span>
                    </Button>
                </div>
            </div>

            {/* Active Blocks Banner for Selected Date */}
            {viewMode === 'calendar' && (
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl">
                    <div className="flex items-center gap-3">
                        <label htmlFor="cal-date" className="text-xs font-bold text-slate-600 dark:text-slate-300">
                            {isAr ? 'تاريخ الجدول:' : 'Schedule Date:'}
                        </label>
                        <input
                            id="cal-date"
                            type="date"
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white tabular-nums"
                        />
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="primary">
                            {dayAppointments.length} {isAr ? 'موعد اليوم' : 'bookings'}
                        </Badge>
                        {dayBlocks.length > 0 && (
                            <Badge variant="destructive">
                                {dayBlocks.length} {isAr ? 'وقت محجوب' : 'blocked'}
                            </Badge>
                        )}
                    </div>
                </div>
            )}

            {/* VISUAL CALENDAR GRID */}
            {viewMode === 'calendar' ? (
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-start min-w-[700px] border-collapse">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                                    <th className="w-24 px-4 py-3 text-xs font-bold text-slate-500 text-start">
                                        {isAr ? 'الوقت' : 'Time'}
                                    </th>
                                    {columns.map((col) => (
                                        <th key={col.id} className="px-4 py-3 text-start border-s border-slate-200/70 dark:border-slate-800">
                                            <p className="text-xs font-extrabold text-slate-900 dark:text-white">{col.title}</p>
                                            {col.sub && <p className="text-[11px] font-medium text-cyan-700 dark:text-cyan-400">{col.sub}</p>}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {TIME_SLOTS.map((slot) => (
                                    <tr key={slot} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/20">
                                        <td className="px-4 py-3 text-xs font-bold text-slate-500 tabular-nums align-top" dir="ltr">
                                            {slot}
                                        </td>
                                        {columns.map((col) => {
                                            const matchAppt = dayAppointments.find(
                                                (a) =>
                                                    a.time === slot &&
                                                    (col.type === 'doctor' ? a.doctorId === col.id : a.roomId === col.id)
                                            );
                                            const matchBlock = dayBlocks.find(
                                                (b) =>
                                                    (b.fullDay || b.time === slot) &&
                                                    (col.type === 'doctor' ? b.doctorId === col.id : b.roomId === col.id)
                                            );

                                            return (
                                                <td
                                                    key={col.id}
                                                    className="px-2.5 py-2 border-s border-slate-100 dark:border-slate-800 align-top min-w-[180px]"
                                                >
                                                    {matchBlock ? (
                                                        <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200/70 dark:border-red-900/60 flex items-center justify-between gap-2">
                                                            <div className="min-w-0">
                                                                <p className="text-[11px] font-extrabold text-red-700 dark:text-red-300 truncate">
                                                                    {isAr ? 'غير متاح (محجوب)' : 'Blocked / OOO'}
                                                                </p>
                                                                {matchBlock.reason && (
                                                                    <p className="text-[10px] text-red-600/80 truncate">{matchBlock.reason}</p>
                                                                )}
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemoveBlock(matchBlock.id)}
                                                                aria-label="Remove block"
                                                                className="text-red-500 hover:text-red-700 shrink-0"
                                                            >
                                                                <span className="material-symbols-outlined text-sm" aria-hidden="true">close</span>
                                                            </button>
                                                        </div>
                                                    ) : matchAppt ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setViewModal({ isOpen: true, data: matchAppt })}
                                                            className={`w-full text-start p-2.5 rounded-xl border transition-colors ${
                                                                matchAppt.status === 'completed'
                                                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60'
                                                                    : matchAppt.arrived
                                                                    ? 'bg-cyan-50 dark:bg-cyan-950/50 border-cyan-300 dark:border-cyan-700'
                                                                    : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60'
                                                            }`}
                                                        >
                                                            <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                                                                {matchAppt.patientName}
                                                            </p>
                                                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                                                {matchAppt.roomName || matchAppt.type}
                                                            </p>
                                                        </button>
                                                    ) : (
                                                        <div className="h-10 rounded-lg border border-dashed border-slate-100 dark:border-slate-800/60" />
                                                    )}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            ) : (
                /* LIST VIEW */
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-start min-w-[740px]">
                            <thead>
                                <tr className="bg-slate-50/80 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 text-xs font-semibold border-b border-slate-100 dark:border-slate-800">
                                    <th className="px-6 py-3.5 text-start">{isAr ? 'المريض' : 'Patient'}</th>
                                    <th className="px-6 py-3.5 text-start">{isAr ? 'الطبيب والغرفة' : 'Doctor & Room'}</th>
                                    <th className="px-6 py-3.5 text-start">{isAr ? 'الموعد' : 'Schedule'}</th>
                                    <th className="px-6 py-3.5 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                                    <th className="px-6 py-3.5 text-end">{isAr ? 'الإجراءات' : 'Actions'}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {loading ? (
                                    Array.from({ length: 4 }).map((_, i) => (
                                        <tr key={i}>
                                            <td className="px-6 py-4"><Skeleton className="h-5 w-36" /></td>
                                            <td className="px-6 py-4"><Skeleton className="h-5 w-28" /></td>
                                            <td className="px-6 py-4"><Skeleton className="h-5 w-24" /></td>
                                            <td className="px-6 py-4"><Skeleton className="h-6 w-20" /></td>
                                            <td className="px-6 py-4"><Skeleton className="h-9 w-28 ms-auto" /></td>
                                        </tr>
                                    ))
                                ) : appointments.length === 0 ? (
                                    <tr>
                                        <td colSpan={5}>
                                            <EmptyState
                                                icon="event_busy"
                                                title={isAr ? 'لا توجد مواعيد مسجلة' : 'No appointments scheduled'}
                                                description={isAr ? 'ستظهر الحجوزات الجديدة هنا تلقائياً.' : 'New patient bookings will appear here automatically.'}
                                            />
                                        </td>
                                    </tr>
                                ) : (
                                    appointments.map((appt) => (
                                        <tr key={appt.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="px-6 py-4">
                                                <p className="text-sm font-bold text-slate-900 dark:text-white">{appt.patientName}</p>
                                                <p className="text-xs text-slate-400 tabular-nums">#{appt.id.slice(-6).toUpperCase()}</p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                                                    {isAr ? `د. ${appt.doctorName}` : `Dr. ${appt.doctorName}`}
                                                </p>
                                                {appt.roomName && <p className="text-xs text-cyan-700 dark:text-cyan-400">{appt.roomName}</p>}
                                            </td>
                                            <td className="px-6 py-4 tabular-nums">
                                                <p className="text-sm font-bold text-slate-900 dark:text-white" dir="ltr">{appt.time}</p>
                                                <p className="text-xs text-slate-500 dark:text-slate-400">{appt.date}</p>
                                            </td>
                                            <td className="px-6 py-4">
                                                {appt.status === 'completed' ? (
                                                    <Badge variant="success">{isAr ? 'مكتمل' : 'Completed'}</Badge>
                                                ) : appt.arrived ? (
                                                    <Badge variant="primary">{isAr ? 'حضر للعيادة' : 'Checked In'}</Badge>
                                                ) : (
                                                    <Badge variant="neutral">{isAr ? 'لم يصل بعد' : 'Pending'}</Badge>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-end gap-2">
                                                    {!appt.arrived && appt.status !== 'completed' && (
                                                        <Button size="sm" variant="accent" disabled={actionLoading} onClick={() => handleCheckIn(appt)}>
                                                            {isAr ? 'تسجيل وصول' : 'Check In'}
                                                        </Button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        aria-label={isAr ? 'عرض التفاصيل' : 'View details'}
                                                        onClick={() => setViewModal({ isOpen: true, data: appt })}
                                                        className="w-9 h-9 flex items-center justify-center text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-cyan-700 hover:text-white rounded-xl transition-colors"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">visibility</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label={isAr ? 'إلغاء الموعد' : 'Cancel appointment'}
                                                        onClick={() => setDeleteModal({ isOpen: true, data: appt })}
                                                        className="w-9 h-9 flex items-center justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 hover:bg-red-600 hover:text-white rounded-xl transition-colors"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            {/* Block Slot / Room OOO Modal */}
            <Modal
                isOpen={blockModal}
                onClose={() => setBlockModal(false)}
                title={isAr ? 'حجب وقت طبيب أو غرفة كشف (OOO)' : 'Block Doctor Availability / Room'}
                maxWidth="max-w-md"
            >
                <form onSubmit={handleCreateBlock} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'الطبيب (اختياري)' : 'Doctor (optional)'}
                        </label>
                        <select
                            value={blockForm.doctorId}
                            onChange={(e) => setBlockForm({ ...blockForm, doctorId: e.target.value })}
                            className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 rounded-xl text-sm font-semibold text-slate-900 dark:text-white"
                        >
                            <option value="">{isAr ? '-- بدون تحديد طبيب --' : '-- No specific doctor --'}</option>
                            {doctors.map((d) => (
                                <option key={d.id} value={d.id}>
                                    {isAr ? `د. ${d.fullName}` : `Dr. ${d.fullName}`}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'غرفة الكشف (اختياري)' : 'Clinic Room (optional)'}
                        </label>
                        <select
                            value={blockForm.roomId}
                            onChange={(e) => setBlockForm({ ...blockForm, roomId: e.target.value })}
                            className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 rounded-xl text-sm font-semibold text-slate-900 dark:text-white"
                        >
                            <option value="">{isAr ? '-- بدون تحديد غرفة --' : '-- No specific room --'}</option>
                            {CLINIC_ROOMS.map((r) => (
                                <option key={r.id} value={r.id}>
                                    {isAr ? r.nameAr : r.nameEn}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'التاريخ' : 'Date'}
                            </label>
                            <input
                                type="date"
                                required
                                value={blockForm.date}
                                onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })}
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 rounded-xl text-sm font-semibold text-slate-900 dark:text-white tabular-nums"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'الوقت' : 'Time Slot'}
                            </label>
                            <select
                                disabled={blockForm.fullDay}
                                value={blockForm.time}
                                onChange={(e) => setBlockForm({ ...blockForm, time: e.target.value })}
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 rounded-xl text-sm font-semibold text-slate-900 dark:text-white tabular-nums disabled:opacity-50"
                            >
                                {TIME_SLOTS.map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300">
                        <input
                            type="checkbox"
                            checked={blockForm.fullDay}
                            onChange={(e) => setBlockForm({ ...blockForm, fullDay: e.target.checked })}
                            className="w-4 h-4 rounded text-cyan-700"
                        />
                        <span>{isAr ? 'حجب اليوم بالكامل (إجازة / صيانة)' : 'Block entire day (Out of Office / Maintenance)'}</span>
                    </label>

                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'السبب' : 'Reason'}
                        </label>
                        <input
                            type="text"
                            value={blockForm.reason}
                            onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })}
                            placeholder={isAr ? 'مثلاً: إجازة طبيب، تعقيم الغرفة...' : 'e.g. Doctor OOO, Room maintenance...'}
                            className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl text-sm font-semibold text-slate-900 dark:text-white"
                        />
                    </div>

                    <Button type="submit" disabled={actionLoading} className="w-full">
                        {isAr ? 'تأكيد الحجب' : 'Save Block'}
                    </Button>
                </form>
            </Modal>

            {/* Appointment Detail Modal */}
            <Modal
                isOpen={viewModal.isOpen}
                onClose={() => setViewModal({ isOpen: false, data: null })}
                title={isAr ? 'تفاصيل الموعد' : 'Appointment Details'}
                maxWidth="max-w-md"
            >
                {viewModal.data && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/70 dark:border-slate-700">
                                <p className="text-xs font-semibold text-slate-500 mb-1">{isAr ? 'المريض' : 'Patient'}</p>
                                <p className="font-bold text-slate-900 dark:text-white text-sm">{viewModal.data.patientName}</p>
                            </div>
                            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/70 dark:border-slate-700">
                                <p className="text-xs font-semibold text-slate-500 mb-1">{isAr ? 'الطبيب' : 'Doctor'}</p>
                                <p className="font-bold text-slate-900 dark:text-white text-sm">
                                    {isAr ? `د. ${viewModal.data.doctorName}` : `Dr. ${viewModal.data.doctorName}`}
                                </p>
                            </div>
                        </div>
                        <div className="p-5 bg-cyan-50 dark:bg-cyan-950/40 rounded-xl border border-cyan-200/70 dark:border-cyan-800/60">
                            <p className="text-xs font-bold text-cyan-800 dark:text-cyan-300 mb-1">{isAr ? 'وقت الموعد' : 'Appointment Time'}</p>
                            <p className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums" dir="ltr">
                                {viewModal.data.time}
                            </p>
                            <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold mt-1 tabular-nums">
                                {viewModal.data.date} {viewModal.data.roomName ? `• ${viewModal.data.roomName}` : ''}
                            </p>
                        </div>
                        {!viewModal.data.arrived && viewModal.data.status !== 'completed' && (
                            <Button
                                variant="accent"
                                className="w-full"
                                disabled={actionLoading}
                                onClick={() => {
                                    handleCheckIn(viewModal.data);
                                    setViewModal({ isOpen: false, data: null });
                                }}
                            >
                                {isAr ? 'تسجيل وصول المريض الآن' : 'Check In Patient Now'}
                            </Button>
                        )}
                        <Button
                            variant="secondary"
                            className="w-full"
                            onClick={() =>
                                openWhatsAppReminder({
                                    phone: viewModal.data.patientPhone || viewModal.data.phone,
                                    patientName: viewModal.data.patientName,
                                    doctorName: viewModal.data.doctorName,
                                    date: viewModal.data.date,
                                    time: viewModal.data.time,
                                    roomName: viewModal.data.roomName,
                                    language,
                                })
                            }
                        >
                            <span className="material-symbols-outlined text-base text-emerald-600" aria-hidden="true">chat</span>
                            <span>{isAr ? 'إرسال تذكير واتساب للمريض' : 'Send WhatsApp Reminder'}</span>
                        </Button>
                        <Button variant="secondary" className="w-full" onClick={() => setViewModal({ isOpen: false, data: null })}>
                            {isAr ? 'إغلاق' : 'Close'}
                        </Button>
                    </div>
                )}
            </Modal>

            <ConfirmModal
                isOpen={deleteModal.isOpen}
                onClose={() => setDeleteModal({ isOpen: false, data: null })}
                onConfirm={handleDelete}
                title={isAr ? 'إلغاء الموعد' : 'Cancel Appointment'}
                message={
                    isAr
                        ? `هل أنت متأكد من إلغاء موعد المريض ${deleteModal.data?.patientName}؟`
                        : `Are you sure you want to cancel ${deleteModal.data?.patientName}'s appointment?`
                }
                confirmText={isAr ? 'نعم، إلغاء' : 'Cancel Booking'}
                loading={actionLoading}
            />
        </div>
    );
}
