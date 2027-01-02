import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../../firebase';
import { ref, get, onValue } from "../../services/supabaseDb";
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import {
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    AreaChart,
    Area,
    CartesianGrid,
    Legend,
} from 'recharts';
import { Badge, Card, EmptyState, Skeleton, StatCard } from '../../components/ui';

export default function PatientDashboard() {
    const { currentUser } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [metrics, setMetrics] = useState([]);
    const [latestVitals, setLatestVitals] = useState(null);
    const [appointments, setAppointments] = useState([]);
    const [queueInfo, setQueueInfo] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!currentUser) return;

        // Properly tracked real-time listener with cleanup
        const metricsRef = ref(db, `healthMetrics/${currentUser.uid}`);
        const unsubMetrics = onValue(metricsRef, (snapshot) => {
            if (snapshot.exists()) {
                const val = snapshot.val();
                const data = val.bp && !val.date ? [{ ...val, date: new Date().toISOString() }] : Object.values(val);
                const formatted = data.map((d) => ({
                    ...d,
                    displayDate: d.date
                        ? new Date(d.date).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { month: 'numeric', day: 'numeric' })
                        : '',
                }));
                setMetrics(formatted.slice(-7));
                setLatestVitals(formatted[formatted.length - 1]);
            }
        });

        const unsubAppts = onValue(ref(db, 'appointments'), (apptsSnap) => {
            const patientAppts = [];
            const todayStr = new Date().toISOString().split('T')[0];
            const todayAll = [];

            if (apptsSnap.exists()) {
                apptsSnap.forEach((child) => {
                    const a = { id: child.key, ...child.val() };
                    if (a.patientId === currentUser.uid) {
                        patientAppts.push(a);
                    }
                    if (a.date === todayStr && a.status !== 'cancelled' && a.status !== 'completed') {
                        todayAll.push(a);
                    }
                });
            }

            setAppointments(patientAppts.reverse());

            // Compute live queue position for today's active visit
            const myToday = todayAll.find((a) => a.patientId === currentUser.uid);
            if (myToday) {
                const sameDocQueue = todayAll
                    .filter((a) => a.doctorId === myToday.doctorId)
                    .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
                const pos = sameDocQueue.findIndex((a) => a.id === myToday.id) + 1;
                setQueueInfo({
                    position: pos,
                    estMinutes: Math.max(0, (pos - 1) * 15),
                    doctorName: myToday.doctorName,
                    status: myToday.status,
                    roomName: myToday.roomName,
                });
            } else {
                setQueueInfo(null);
            }
            setLoading(false);
        });

        return () => {
            unsubMetrics();
            unsubAppts();
        };
    }, [currentUser, isAr]);

    const upcoming = appointments.find((a) => a.status === 'pending');
    const prescriptions = appointments
        .filter((a) => Array.isArray(a.prescriptions))
        .flatMap((a) => a.prescriptions)
        .slice(0, 5);

    return (
        <div className="space-y-6 pb-8">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'ملفك الصحي الرقمي' : 'Your Health Overview'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {isAr ? 'متابعة العلامات الحيوية، المواعيد القادمة، والوصفات النشطة.' : 'Track your latest vitals, upcoming visits, and active prescriptions.'}
                    </p>
                </div>

                <Link
                    to="/patient/appointments"
                    className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white text-sm font-semibold shadow-xs transition-colors self-start sm:self-auto"
                >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add_circle</span>
                    <span>{isAr ? 'حجز موعد جديد' : 'Book Appointment'}</span>
                </Link>
            </div>

            {/* Live Queue Position Banner (when patient has an active visit today) */}
            {queueInfo && (
                <div className="rounded-2xl bg-gradient-to-r from-cyan-800 to-emerald-800 text-white p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center text-2xl font-extrabold tabular-nums">
                            #{queueInfo.position}
                        </div>
                        <div>
                            <p className="text-xs font-bold text-cyan-200 uppercase tracking-wider">
                                {queueInfo.status === 'in-progress'
                                    ? isAr ? 'دورك الآن — تفضل بالدخول' : 'Your Turn Now — Please Proceed'
                                    : isAr ? 'موقعك المباشر في طابور الانتظار' : 'Live Waiting Room Queue Position'}
                            </p>
                            <p className="text-base font-extrabold mt-0.5">
                                {isAr ? `د. ${queueInfo.doctorName}` : `Dr. ${queueInfo.doctorName}`}
                                {queueInfo.roomName ? ` • ${queueInfo.roomName}` : ''}
                            </p>
                        </div>
                    </div>
                    <div className="px-4 py-2 rounded-xl bg-white/15 text-xs font-bold tabular-nums self-start sm:self-auto">
                        {queueInfo.status === 'in-progress'
                            ? isAr ? 'قيد الكشف حالياً' : 'In Consultation'
                            : isAr ? `الانتظار المتوقع: ~${queueInfo.estMinutes} دقيقة` : `Est. wait: ~${queueInfo.estMinutes} min`}
                    </div>
                </div>
            )}

            {/* Vitals KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard icon="monitor_heart" label={isAr ? 'النبض الأخير' : 'Heart Rate'} value={latestVitals?.pulse || '--'} unit="bpm" accent="red" loading={loading} />
                <StatCard icon="blood_pressure" label={isAr ? 'ضغط الدم' : 'Blood Pressure'} value={latestVitals?.bp || '--'} unit="mmHg" accent="cyan" loading={loading} />
                <StatCard icon="bloodtype" label={isAr ? 'نسبة السكر' : 'Blood Glucose'} value={latestVitals?.sugar || '--'} unit="mg/dL" accent="emerald" loading={loading} />
                <StatCard icon="weight" label={isAr ? 'الوزن' : 'Weight'} value={latestVitals?.weight || '--'} unit="kg" accent="amber" loading={loading} />
            </div>

            {/* Chart + Upcoming & Active Medications */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-2 p-6">
                    <div className="flex items-center justify-between gap-3 mb-6">
                        <div>
                            <h2 className="text-base font-bold text-slate-900 dark:text-white">
                                {isAr ? 'مؤشرات الحالة الصحية' : 'Vitals Trend'}
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {isAr ? 'آخر 7 قراءات مسجلة للنبض ومستوى السكر' : 'Last 7 recorded heart rate & glucose readings'}
                            </p>
                        </div>
                        <Badge variant="primary">{isAr ? 'تحديث لحظي' : 'Live'}</Badge>
                    </div>

                    <div className="h-[280px] w-full">
                        {loading ? (
                            <Skeleton className="h-full w-full" />
                        ) : metrics.length === 0 ? (
                            <EmptyState
                                icon="monitoring"
                                title={isAr ? 'لا توجد قراءات حيوية مسجلة بعد' : 'No vitals recorded yet'}
                                description={isAr ? 'ستظهر رسوم المتابعة هنا بمجرد تسجيل العلامات الحيوية أثناء زيارتك.' : 'Trend charts will appear after your vitals are logged.'}
                            />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={metrics}>
                                    <defs>
                                        <linearGradient id="pulseFill" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#0891b2" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#0891b2" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                                    <XAxis dataKey="displayDate" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} />
                                    <Tooltip
                                        contentStyle={{
                                            borderRadius: '12px',
                                            border: '1px solid #334155',
                                            background: '#0f172a',
                                            color: '#f8fafc',
                                            fontSize: '12px',
                                        }}
                                    />
                                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                                    <Area
                                        type="monotone"
                                        dataKey="pulse"
                                        name={isAr ? 'النبض (bpm)' : 'Pulse (bpm)'}
                                        stroke="#0891b2"
                                        strokeWidth={2.5}
                                        fillOpacity={1}
                                        fill="url(#pulseFill)"
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="sugar"
                                        name={isAr ? 'السكر (mg/dL)' : 'Glucose (mg/dL)'}
                                        stroke="#059669"
                                        strokeWidth={2.5}
                                        fillOpacity={0}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </Card>

                <div className="space-y-6">
                    {/* Next Appointment Card */}
                    <div className="rounded-2xl bg-gradient-to-br from-cyan-800 to-cyan-950 text-white p-6 shadow-md border border-cyan-700/40">
                        <p className="text-xs font-semibold text-cyan-200/80 mb-3">
                            {isAr ? 'الموعد القادم' : 'Next Appointment'}
                        </p>
                        {upcoming ? (
                            <>
                                <p className="text-2xl font-extrabold tabular-nums">{upcoming.date}</p>
                                <p className="text-sm text-cyan-100/90 font-medium mt-1 mb-5">
                                    {isAr ? `د. ${upcoming.doctorName}` : `Dr. ${upcoming.doctorName}`}
                                    {upcoming.time ? ` • ${upcoming.time}` : ''}
                                </p>
                                <Link
                                    to="/patient/appointments"
                                    className="block w-full bg-white text-cyan-950 hover:bg-cyan-50 py-2.5 rounded-xl font-bold text-center text-xs transition-colors"
                                >
                                    {isAr ? 'عرض التفاصيل' : 'View Appointment'}
                                </Link>
                            </>
                        ) : (
                            <div className="py-4 text-center">
                                <p className="text-sm text-cyan-100/70 mb-4">
                                    {isAr ? 'لا توجد مواعيد محجوزة حالياً' : 'No upcoming appointments'}
                                </p>
                                <Link
                                    to="/patient/appointments"
                                    className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors"
                                >
                                    {isAr ? 'احجز الآن' : 'Schedule Visit'}
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Active Medications */}
                    <Card className="p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-base font-bold text-slate-900 dark:text-white">
                                {isAr ? 'الأدوية النشطة' : 'Active Medications'}
                            </h2>
                            <Link to="/patient/pharmacy" className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline">
                                {isAr ? 'الصيدلية' : 'Pharmacy'}
                            </Link>
                        </div>

                        {prescriptions.length > 0 ? (
                            <div className="space-y-2.5">
                                {prescriptions.map((p, i) => (
                                    <div
                                        key={i}
                                        className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800"
                                    >
                                        <div className="w-9 h-9 rounded-lg bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 flex items-center justify-center shrink-0">
                                            <span className="material-symbols-outlined text-lg" aria-hidden="true">medication</span>
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{p.name}</p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                                {[p.dose, p.freq].filter(Boolean).join(' • ') || '--'}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
                                {isAr ? 'لا توجد أدوية نشطة حالياً' : 'No active prescriptions'}
                            </p>
                        )}
                    </Card>
                </div>
            </div>
        </div>
    );
}
