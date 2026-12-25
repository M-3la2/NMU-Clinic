import React, { useEffect, useState } from 'react';
import { db } from '../../firebase';
import { ref, update, onValue } from 'firebase/database';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Badge, Button, Card, EmptyState, Skeleton, StatCard } from '../../components/ui';

export default function DoctorDashboard() {
    const { currentUser } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';
    const navigate = useNavigate();

    const [allAppointments, setAllAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('all');

    const today = new Date().toISOString().split('T')[0];

    useEffect(() => {
        if (!currentUser) return;

        const appointmentsRef = ref(db, 'appointments');
        const unsubscribe = onValue(appointmentsRef, (snapshot) => {
            try {
                const results = [];
                if (snapshot.exists()) {
                    snapshot.forEach((child) => {
                        const data = child.val();
                        if (data.doctorId === currentUser.uid) {
                            results.push({ id: child.key, ...data });
                        }
                    });
                }
                setAllAppointments(results.reverse());
            } catch (error) {
                console.error('Error fetching appointments:', error);
            } finally {
                setLoading(false);
            }
        });

        return () => unsubscribe();
    }, [currentUser]);

    const todayAppts = allAppointments.filter((a) => a.date === today);
    const completedCount = todayAppts.filter((a) => a.status === 'completed').length;
    const inProgressCount = todayAppts.filter((a) => a.status === 'in-progress').length;
    const waitingCount = todayAppts.filter((a) => a.status !== 'completed').length;

    const visibleAppts = todayAppts.filter((a) => {
        if (statusFilter === 'all') return true;
        if (statusFilter === 'waiting') return a.status !== 'completed';
        return a.status === statusFilter;
    });

    const handleStartExam = async (id) => {
        try {
            await update(ref(db, `appointments/${id}`), { status: 'in-progress' });
            toast.success(isAr ? 'تم بدء الكشف' : 'Consultation started');
            navigate('/doctor/schedule');
        } catch (error) {
            console.error('Error updating appointment status', error);
            toast.error(isAr ? 'تعذر تحديث حالة الموعد' : 'Failed to update appointment');
        }
    };

    return (
        <div className="space-y-6 pb-8">
            {/* Toolbar Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'لوحة تحكم الطبيب' : 'Doctor Workspace'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {isAr ? 'نظرة سريعة على قائمة الحالات اليومية ومؤشرات الكشف.' : 'Daily patient queue and consultation overview.'}
                    </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                    <Badge variant="success">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span>{isAr ? 'العيادة نشطة' : 'Clinic Online'}</span>
                    </Badge>
                    <Link
                        to="/doctor/schedule"
                        className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white text-sm font-semibold shadow-xs transition-colors"
                    >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">calendar_month</span>
                        <span>{isAr ? 'فتح جدول المواعيد' : 'Open Schedule'}</span>
                    </Link>
                </div>
            </div>

            {/* Clinical KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    icon="groups"
                    label={isAr ? 'حالات اليوم' : "Today's Patients"}
                    value={todayAppts.length}
                    accent="cyan"
                    loading={loading}
                    subtext={today}
                />
                <StatCard
                    icon="hourglass_top"
                    label={isAr ? 'في الانتظار' : 'Waiting Queue'}
                    value={waitingCount}
                    accent="amber"
                    loading={loading}
                    featured
                    subtext={isAr ? 'مرضى جاهزون للفحص' : 'Patients awaiting review'}
                />
                <StatCard
                    icon="stethoscope"
                    label={isAr ? 'قيد الكشف' : 'In Progress'}
                    value={inProgressCount}
                    accent="cyan"
                    loading={loading}
                    subtext={isAr ? 'جلسات نشطة الآن' : 'Active consultations'}
                />
                <StatCard
                    icon="task_alt"
                    label={isAr ? 'مكتمل اليوم' : 'Completed Today'}
                    value={completedCount}
                    accent="emerald"
                    loading={loading}
                    subtext={isAr ? 'تم إصدار الروشتة' : 'Consultations finished'}
                />
            </div>

            {/* Today's Appointments Table */}
            <Card className="overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 flex items-center justify-center">
                            <span className="material-symbols-outlined text-xl" aria-hidden="true">patient_list</span>
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-slate-900 dark:text-white">
                                {isAr ? 'قائمة حالات اليوم' : "Today's Queue"}
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{today}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl self-start sm:self-auto">
                        {[
                            { id: 'all', label: isAr ? 'الكل' : 'All' },
                            { id: 'waiting', label: isAr ? 'انتظار' : 'Waiting' },
                            { id: 'in-progress', label: isAr ? 'قيد الكشف' : 'Active' },
                            { id: 'completed', label: isAr ? 'مكتمل' : 'Done' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setStatusFilter(tab.id)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                    statusFilter === tab.id
                                        ? 'bg-white dark:bg-slate-900 text-cyan-800 dark:text-cyan-300 shadow-xs'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-start min-w-[680px]">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 text-xs font-semibold border-b border-slate-100 dark:border-slate-800">
                                <th className="px-6 py-3.5 text-start">{isAr ? 'المريض' : 'Patient'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'الوقت' : 'Time'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'نوع الكشف' : 'Visit Type'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                                <th className="px-6 py-3.5 text-end">{isAr ? 'الإجراء' : 'Action'}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                Array.from({ length: 4 }).map((_, i) => (
                                    <tr key={i}>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-40" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-16" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-24" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-6 w-24" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-9 w-28 ms-auto" /></td>
                                    </tr>
                                ))
                            ) : visibleAppts.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <EmptyState
                                            icon="event_available"
                                            title={isAr ? 'لا توجد مواعيد مطابقة اليوم' : 'No matching appointments today'}
                                            description={
                                                isAr
                                                    ? 'يمكنك استعراض كافة المواعيد القادمة من جدول المواعيد الكامل.'
                                                    : 'Check the full schedule to view upcoming clinic visits.'
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                visibleAppts.map((appt) => {
                                    const initials = (appt.patientName || 'P')
                                        .split(' ')
                                        .slice(0, 2)
                                        .map((n) => n[0])
                                        .join('')
                                        .toUpperCase();

                                    return (
                                        <tr
                                            key={appt.id}
                                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                                        >
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="relative w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 font-bold text-xs flex items-center justify-center shrink-0">
                                                        {initials}
                                                        {appt.arrived && (
                                                            <span
                                                                title={isAr ? 'حضر للعيادة' : 'Arrived'}
                                                                className="absolute -top-1 -end-1 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"
                                                            />
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                                            {appt.patientName || (isAr ? 'مريض غير معروف' : 'Unknown Patient')}
                                                        </p>
                                                        {appt.arrived && (
                                                            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                                                                {isAr ? 'متواجد في العيادة' : 'Checked in'}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-sm font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                                                {appt.time || '--:--'}
                                            </td>
                                            <td className="px-6 py-4">
                                                <Badge variant="neutral">{appt.type || (isAr ? 'استشارة عامة' : 'Consultation')}</Badge>
                                            </td>
                                            <td className="px-6 py-4">
                                                {appt.status === 'in-progress' ? (
                                                    <Badge variant="primary">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-600 dark:bg-cyan-400" />
                                                        {isAr ? 'قيد الكشف' : 'In Progress'}
                                                    </Badge>
                                                ) : appt.status === 'completed' ? (
                                                    <Badge variant="success">
                                                        <span className="material-symbols-outlined text-sm" aria-hidden="true">check_circle</span>
                                                        {isAr ? 'مكتمل' : 'Completed'}
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="warning">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                                        {isAr ? 'في الانتظار' : 'Waiting'}
                                                    </Badge>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-end">
                                                {appt.status === 'completed' ? (
                                                    <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">
                                                        {isAr ? 'تم الإنهاء' : 'Finished'}
                                                    </span>
                                                ) : (
                                                    <Button
                                                        size="sm"
                                                        variant={appt.status === 'in-progress' ? 'accent' : 'primary'}
                                                        onClick={() => handleStartExam(appt.id)}
                                                    >
                                                        {appt.status === 'in-progress'
                                                            ? isAr
                                                                ? 'متابعة الكشف'
                                                                : 'Resume'
                                                            : isAr
                                                            ? 'بدء الكشف'
                                                            : 'Start Exam'}
                                                    </Button>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
