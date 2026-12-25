import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../../firebase';
import { ref, get, onValue } from 'firebase/database';
import { useLanguage } from '../../contexts/LanguageContext';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    AreaChart,
    Area,
    CartesianGrid,
} from 'recharts';
import AISearch from '../../components/AISearch';
import { setAIProvider, getActiveProvider } from '../../services/ai_service';
import toast from 'react-hot-toast';
import { Badge, Card, EmptyState, Skeleton, StatCard } from '../../components/ui';

export default function ManagerDashboard() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [stats, setStats] = useState({ patients: 0, appointments: 0, doctors: 0, revenueToday: 0 });
    const [loading, setLoading] = useState(true);
    const [chartData, setChartData] = useState([]);
    const [statusData, setStatusData] = useState([]);
    const [recentActivity, setRecentActivity] = useState([]);
    const [currentAi, setCurrentAi] = useState(getActiveProvider());

    useEffect(() => {
        const configRef = ref(db, 'settings/ai_config');
        return onValue(configRef, (snap) => {
            if (snap.exists()) setCurrentAi(snap.val().provider);
        });
    }, []);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const today = new Date().toISOString().split('T')[0];

                const [usersSnap, apptsSnap, invoicesSnap] = await Promise.all([
                    get(ref(db, 'users')),
                    get(ref(db, 'appointments')),
                    get(ref(db, 'invoices')),
                ]);

                let pCount = 0;
                let dCount = 0;
                if (usersSnap.exists()) {
                    usersSnap.forEach((u) => {
                        const role = u.val().role;
                        if (role === 'patient') pCount++;
                        if (role === 'doctor') dCount++;
                    });
                }

                let aCount = 0;
                const statusCounts = { completed: 0, pending: 0, 'in-progress': 0 };
                if (apptsSnap.exists()) {
                    const data = apptsSnap.val();
                    aCount = Object.keys(data).length;
                    Object.values(data).forEach((a) => {
                        const st = a.status || 'pending';
                        if (st in statusCounts) statusCounts[st]++;
                        else statusCounts.pending++;
                    });
                }

                setStatusData([
                    { name: isAr ? 'مكتمل' : 'Completed', value: statusCounts.completed, fill: '#059669' },
                    { name: isAr ? 'انتظار' : 'Pending', value: statusCounts.pending, fill: '#64748b' },
                    { name: isAr ? 'قيد الكشف' : 'In Progress', value: statusCounts['in-progress'], fill: '#0891b2' },
                ]);

                let rToday = 0;
                const revenueByDate = {};
                const invoiceList = [];

                if (invoicesSnap.exists()) {
                    invoicesSnap.forEach((child) => {
                        const inv = child.val();
                        const amount = Number(inv.amount || 0);
                        if (inv.date === today) rToday += amount;
                        if (inv.date) {
                            revenueByDate[inv.date] = (revenueByDate[inv.date] || 0) + amount;
                        }
                        invoiceList.push({ id: child.key, ...inv, amount });
                    });
                }

                // Real-time recent activity derived from latest invoices
                const sortedInvoices = invoiceList
                    .sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0))
                    .slice(0, 5);
                setRecentActivity(sortedInvoices);

                const last7Days = Array.from({ length: 7 }, (_, i) => {
                    const d = new Date();
                    d.setDate(d.getDate() - i);
                    return d.toISOString().split('T')[0];
                }).reverse();

                setChartData(
                    last7Days.map((date) => ({
                        name: date.split('-').slice(1).join('/'),
                        revenue: revenueByDate[date] || 0,
                    }))
                );

                setStats({ patients: pCount, appointments: aCount, doctors: dCount, revenueToday: rToday });
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [isAr]);

    const quickActions = [
        { label: isAr ? 'إضافة مستخدم' : 'Add User', icon: 'person_add', to: '/manager/add-user', color: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400' },
        { label: isAr ? 'التقارير المالية' : 'Reports', icon: 'analytics', to: '/manager/reports', color: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400' },
        { label: isAr ? 'متابعة المخزون' : 'Inventory', icon: 'inventory_2', to: '/manager/inventory', color: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400' },
        { label: isAr ? 'إعدادات العيادة' : 'Settings', icon: 'settings', to: '/manager/settings', color: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300' },
    ];

    return (
        <div className="space-y-6 pb-8">
            {/* Header + Global AI Model Switcher */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'لوحة التحليلات التنفيذية' : 'Executive Overview'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {isAr ? 'متابعة الأداء المالي، الكادر الطبي، وكفاءة التشغيل اليومي.' : 'Real-time financial performance, staffing, and clinic operations.'}
                    </p>
                </div>

                <div
                    role="group"
                    aria-label={isAr ? 'مزود الذكاء الاصطناعي' : 'AI Provider'}
                    className="inline-flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs self-start md:self-auto"
                >
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-2.5">
                        {isAr ? 'محرك AI:' : 'AI Engine:'}
                    </span>
                    <button
                        type="button"
                        onClick={async () => {
                            const ok = await setAIProvider('gemini');
                            if (ok) toast.success(isAr ? 'تم تفعيل Google Gemini للمنظومة' : 'Switched to Google Gemini');
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            currentAi === 'gemini'
                                ? 'bg-cyan-700 text-white'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                    >
                        Gemini
                    </button>
                    <button
                        type="button"
                        onClick={async () => {
                            const ok = await setAIProvider('llama');
                            if (ok) toast.success(isAr ? 'تم تفعيل Meta Llama 3.3 للمنظومة' : 'Switched to Meta Llama 3.3');
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            currentAi === 'llama'
                                ? 'bg-cyan-700 text-white'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                    >
                        Llama 3.3
                    </button>
                </div>
            </div>

            {/* AI Search Bar */}
            <AISearch
                role="Manager"
                placeholder={isAr ? 'اسأل الذكاء الاصطناعي عن الأداء المالي والاتجاهات...' : 'Ask AI about revenue trends, appointments, or clinic metrics...'}
                contextData={{ stats, chartData }}
            />

            {/* KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard icon="groups" label={isAr ? 'إجمالي المرضى' : 'Total Patients'} value={stats.patients} accent="cyan" loading={loading} />
                <StatCard icon="event_available" label={isAr ? 'إجمالي الحجوزات' : 'Total Appointments'} value={stats.appointments} accent="slate" loading={loading} />
                <StatCard icon="stethoscope" label={isAr ? 'الكادر الطبي' : 'Medical Staff'} value={stats.doctors} accent="emerald" loading={loading} />
                <StatCard
                    icon="payments"
                    label={isAr ? 'إيرادات اليوم' : "Today's Revenue"}
                    value={stats.revenueToday.toLocaleString()}
                    unit="EGP"
                    loading={loading}
                    featured
                />
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-2 p-6">
                    <div className="flex items-center justify-between gap-4 mb-6">
                        <div>
                            <h2 className="text-base font-bold text-slate-900 dark:text-white">
                                {isAr ? 'تحليل الإيرادات (آخر 7 أيام)' : '7-Day Revenue Trend'}
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {isAr ? 'إجمالي الفواتير اليومية بالجنيه المصري' : 'Daily billed invoices in EGP'}
                            </p>
                        </div>
                        <Badge variant="success">
                            <span className="material-symbols-outlined text-sm" aria-hidden="true">trending_up</span>
                            <span>EGP</span>
                        </Badge>
                    </div>

                    <div className="h-[280px] w-full">
                        {loading ? (
                            <Skeleton className="h-full w-full" />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData}>
                                    <defs>
                                        <linearGradient id="clinicalRevenue" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#0891b2" stopOpacity={0.28} />
                                            <stop offset="95%" stopColor="#0891b2" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} />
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
                                    <Area
                                        type="monotone"
                                        dataKey="revenue"
                                        name={isAr ? 'الإيرادات' : 'Revenue'}
                                        stroke="#0891b2"
                                        strokeWidth={2.5}
                                        fillOpacity={1}
                                        fill="url(#clinicalRevenue)"
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </Card>

                <Card className="p-6 flex flex-col">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">
                            {isAr ? 'توزيع حالات الحجز' : 'Appointment Status'}
                        </h2>
                        <span className="material-symbols-outlined text-slate-400" aria-hidden="true">bar_chart</span>
                    </div>

                    <div className="h-[200px] w-full">
                        {loading ? (
                            <Skeleton className="h-full w-full" />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={statusData} layout="vertical" margin={{ left: 8, right: 12 }}>
                                    <XAxis type="number" hide />
                                    <YAxis
                                        dataKey="name"
                                        type="category"
                                        width={76}
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: '#64748b', fontSize: 12, fontWeight: 600 }}
                                    />
                                    <Tooltip
                                        cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                                        contentStyle={{ borderRadius: '10px', fontSize: '12px' }}
                                    />
                                    <Bar dataKey="value" radius={[0, 8, 8, 0]} barSize={20} />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                        {statusData.map((item) => (
                            <div key={item.name} className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.fill }} />
                                    <span className="font-semibold text-slate-600 dark:text-slate-300">{item.name}</span>
                                </div>
                                <span className="font-bold text-slate-900 dark:text-white tabular-nums">{item.value}</span>
                            </div>
                        ))}
                    </div>
                </Card>
            </div>

            {/* Quick Actions & Real-Time Recent Invoices */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-6">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                        {isAr ? 'إجراءات سريعة' : 'Quick Actions'}
                    </h2>
                    <div className="grid grid-cols-2 gap-3">
                        {quickActions.map((act) => (
                            <Link
                                key={act.to}
                                to={act.to}
                                className="flex items-center gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800 hover:border-cyan-400/70 dark:hover:border-cyan-700 transition-colors"
                            >
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${act.color}`}>
                                    <span className="material-symbols-outlined text-xl" aria-hidden="true">{act.icon}</span>
                                </div>
                                <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{act.label}</span>
                            </Link>
                        ))}
                    </div>
                </Card>

                <Card className="p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">
                            {isAr ? 'أحدث الفواتير المسجلة' : 'Recent Invoices'}
                        </h2>
                        <Badge variant="primary">{isAr ? 'بيانات حية' : 'Live'}</Badge>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            <Skeleton className="h-14 w-full" />
                            <Skeleton className="h-14 w-full" />
                            <Skeleton className="h-14 w-full" />
                        </div>
                    ) : recentActivity.length === 0 ? (
                        <EmptyState
                            icon="receipt_long"
                            title={isAr ? 'لا توجد فواتير مسجلة بعد' : 'No invoices recorded yet'}
                            description={isAr ? 'ستظهر أحدث العمليات المالية هنا فور إصدارها.' : 'Latest billing activity will appear here automatically.'}
                        />
                    ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {recentActivity.map((inv) => (
                                <div key={inv.id} className="py-3 flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-cyan-700 dark:text-cyan-400 flex items-center justify-center shrink-0">
                                            <span className="material-symbols-outlined text-lg" aria-hidden="true">receipt_long</span>
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-slate-800 dark:text-white truncate">
                                                {inv.patientName || (isAr ? `فاتورة #${inv.id.slice(-5).toUpperCase()}` : `Invoice #${inv.id.slice(-5).toUpperCase()}`)}
                                            </p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                                {inv.date || '--'}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                                        {inv.amount.toLocaleString()} EGP
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>
            </div>
        </div>
    );
}
