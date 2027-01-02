import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../../firebase';
import { ref, get } from "../../services/supabaseDb";
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import { Badge, Button, Card, EmptyState, Skeleton, StatCard } from '../../components/ui';

function downloadCSV(filename, headers, rows) {
    const escape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const csvLines = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))];
    // UTF-8 BOM so Excel opens Arabic + English cleanly
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

export default function ManagerReports() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [commissionRate, setCommissionRate] = useState(60); // Default 60% doctor share
    const [reportData, setReportData] = useState({
        totalPatients: 0,
        totalDoctors: 0,
        totalAppointments: 0,
        completedAppts: 0,
        inventoryStats: [],
        invoices: [],
        revenue: 0,
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchReportData = async () => {
            try {
                const [usersSnap, apptsSnap, invSnap, inventorySnap] = await Promise.all([
                    get(ref(db, 'users')),
                    get(ref(db, 'appointments')),
                    get(ref(db, 'invoices')),
                    get(ref(db, 'inventory')),
                ]);

                let pCount = 0;
                let dCount = 0;
                if (usersSnap.exists()) {
                    usersSnap.forEach((u) => {
                        if (u.val().role === 'patient') pCount++;
                        if (u.val().role === 'doctor') dCount++;
                    });
                }

                let aTotal = 0;
                let aComp = 0;
                if (apptsSnap.exists()) {
                    const data = apptsSnap.val();
                    aTotal = Object.keys(data).length;
                    Object.values(data).forEach((a) => {
                        if (a.status === 'completed') aComp++;
                    });
                }

                let totalRev = 0;
                const invoices = [];
                if (invSnap.exists()) {
                    invSnap.forEach((child) => {
                        const v = child.val();
                        const amount = Number(v.amount) || 0;
                        totalRev += amount;
                        invoices.push({ id: child.key, ...v, amount });
                    });
                }

                const invResults = [];
                if (inventorySnap.exists()) {
                    inventorySnap.forEach((item) => {
                        invResults.push({ id: item.key, ...item.val() });
                    });
                }

                setReportData({
                    totalPatients: pCount,
                    totalDoctors: dCount,
                    totalAppointments: aTotal,
                    completedAppts: aComp,
                    inventoryStats: invResults,
                    invoices,
                    revenue: totalRev,
                });
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };

        fetchReportData();
    }, []);

    // Per-Doctor Commission & Payroll Allocation
    const doctorCommissions = useMemo(() => {
        const map = {};
        for (const inv of reportData.invoices) {
            const name = inv.doctorName || (isAr ? 'طبيب عام' : 'Clinic Physician');
            if (!map[name]) map[name] = { doctorName: name, visits: 0, gross: 0 };
            map[name].visits += 1;
            map[name].gross += inv.amount;
        }
        return Object.values(map)
            .map((row) => {
                const doctorShare = Math.round((row.gross * commissionRate) / 100);
                return {
                    ...row,
                    doctorShare,
                    clinicShare: row.gross - doctorShare,
                };
            })
            .sort((a, b) => b.gross - a.gross);
    }, [reportData.invoices, commissionRate, isAr]);

    // Daily Financial Reconciliation
    const dailyReconciliation = useMemo(() => {
        const byDate = {};
        for (const inv of reportData.invoices) {
            const date = inv.date || 'Unknown';
            if (!byDate[date]) {
                byDate[date] = { date, count: 0, total: 0, paid: 0, pending: 0 };
            }
            byDate[date].count += 1;
            byDate[date].total += inv.amount;
            if ((inv.status || 'paid').toLowerCase() === 'pending') {
                byDate[date].pending += inv.amount;
            } else {
                byDate[date].paid += inv.amount;
            }
        }
        return Object.values(byDate).sort((a, b) => (b.date > a.date ? 1 : -1)).slice(0, 14);
    }, [reportData.invoices]);

    const lowStock = reportData.inventoryStats.filter((i) => (Number(i.stock ?? i.quantity) || 0) < 30).slice(0, 6);

    const handleExportCommissionsCSV = () => {
        downloadCSV(
            `NMU-Doctor-Commissions-${new Date().toISOString().split('T')[0]}.csv`,
            ['Doctor', 'Consultations', 'Gross Revenue (EGP)', `Doctor Share (${commissionRate}%)`, `Clinic Share (${100 - commissionRate}%)`],
            doctorCommissions.map((d) => [d.doctorName, d.visits, d.gross, d.doctorShare, d.clinicShare])
        );
        toast.success(isAr ? 'تم تصدير تقرير عمولات الأطباء (CSV)' : 'Doctor commissions CSV exported');
    };

    const handleExportReconciliationCSV = () => {
        downloadCSV(
            `NMU-Daily-Reconciliation-${new Date().toISOString().split('T')[0]}.csv`,
            ['Date', 'Invoices', 'Total Billed (EGP)', 'Collected / Paid (EGP)', 'Pending (EGP)'],
            dailyReconciliation.map((d) => [d.date, d.count, d.total, d.paid, d.pending])
        );
        toast.success(isAr ? 'تم تصدير تقرير التسوية اليومية (CSV)' : 'Daily reconciliation CSV exported');
    };

    return (
        <div className="space-y-6 pb-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'التقارير المالية والتسوية اليومية' : 'Financial Reports & Reconciliation'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {isAr
                            ? 'حساب نسب الأطباء، التسوية اليومية، وتصدير تقارير Excel/CSV.'
                            : 'Doctor commission payroll, daily billing reconciliation, and one-click CSV exports.'}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={handleExportReconciliationCSV}>
                        <span className="material-symbols-outlined text-base" aria-hidden="true">download</span>
                        <span>{isAr ? 'تصدير التسوية CSV' : 'Export Reconciliation CSV'}</span>
                    </Button>
                    <Button size="sm" onClick={() => window.print()}>
                        <span className="material-symbols-outlined text-base" aria-hidden="true">print</span>
                        <span>{isAr ? 'طباعة التقرير' : 'Print'}</span>
                    </Button>
                </div>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    icon="payments"
                    label={isAr ? 'إجمالي الإيرادات' : 'Total Revenue'}
                    value={reportData.revenue.toLocaleString()}
                    unit="EGP"
                    featured
                    loading={loading}
                    subtext={isAr ? `${reportData.invoices.length} فاتورة مسجلة` : `${reportData.invoices.length} total invoices`}
                />
                <StatCard
                    icon="speed"
                    label={isAr ? 'معدل إنجاز المواعيد' : 'Completion Rate'}
                    value={`${Math.round((reportData.completedAppts / (reportData.totalAppointments || 1)) * 100)}%`}
                    accent="emerald"
                    loading={loading}
                    subtext={
                        isAr
                            ? `${reportData.completedAppts} مكتمل من ${reportData.totalAppointments}`
                            : `${reportData.completedAppts} of ${reportData.totalAppointments} completed`
                    }
                />
                <StatCard
                    icon="stethoscope"
                    label={isAr ? 'الأطباء المعتمدون' : 'Active Doctors'}
                    value={reportData.totalDoctors}
                    accent="cyan"
                    loading={loading}
                />
                <StatCard
                    icon="groups"
                    label={isAr ? 'قاعدة المرضى' : 'Patient Base'}
                    value={reportData.totalPatients}
                    accent="amber"
                    loading={loading}
                />
            </div>

            {/* Doctor Commission & Payroll Table */}
            <Card className="overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">
                            {isAr ? 'توزيع إيرادات وعمولات الأطباء (الرواتب)' : 'Doctor Commission & Payroll Allocation'}
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {isAr ? 'اضبط نسبة الطبيب لحساب المستحقات وصافي العيادة تلقائياً.' : 'Adjust clinician share percentage to calculate payouts and clinic net revenue.'}
                        </p>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                        <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl">
                            <label htmlFor="comm-rate" className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                {isAr ? 'نسبة الطبيب:' : 'Doctor %:'}
                            </label>
                            <input
                                id="comm-rate"
                                type="number"
                                min={0}
                                max={100}
                                value={commissionRate}
                                onChange={(e) => setCommissionRate(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                                className="w-16 h-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-center text-xs font-extrabold text-cyan-700 dark:text-cyan-400 tabular-nums"
                            />
                        </div>
                        <Button variant="secondary" size="sm" onClick={handleExportCommissionsCSV}>
                            <span className="material-symbols-outlined text-base" aria-hidden="true">download</span>
                            <span>CSV</span>
                        </Button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-start min-w-[640px]">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 text-xs font-semibold border-b border-slate-100 dark:border-slate-800">
                                <th className="px-6 py-3.5 text-start">{isAr ? 'الطبيب' : 'Doctor'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'عدد الكشوفات' : 'Consultations'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'إجمالي الإيراد' : 'Gross Billed'}</th>
                                <th className="px-6 py-3.5 text-start">
                                    {isAr ? `مستحقات الطبيب (${commissionRate}%)` : `Doctor Payout (${commissionRate}%)`}
                                </th>
                                <th className="px-6 py-3.5 text-end">
                                    {isAr ? `صافي العيادة (${100 - commissionRate}%)` : `Clinic Net (${100 - commissionRate}%)`}
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                <tr><td colSpan={5} className="p-6"><Skeleton className="h-20 w-full" /></td></tr>
                            ) : doctorCommissions.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <EmptyState
                                            icon="account_balance_wallet"
                                            title={isAr ? 'لا توجد فواتير لحساب العمولات بعد' : 'No billed consultations yet'}
                                        />
                                    </td>
                                </tr>
                            ) : (
                                doctorCommissions.map((row) => (
                                    <tr key={row.doctorName} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                        <td className="px-6 py-4 text-sm font-bold text-slate-900 dark:text-white">
                                            {isAr ? `د. ${row.doctorName}` : `Dr. ${row.doctorName}`}
                                        </td>
                                        <td className="px-6 py-4 text-sm font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                                            {row.visits}
                                        </td>
                                        <td className="px-6 py-4 text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                                            {row.gross.toLocaleString()} EGP
                                        </td>
                                        <td className="px-6 py-4 text-sm font-extrabold text-cyan-700 dark:text-cyan-400 tabular-nums">
                                            {row.doctorShare.toLocaleString()} EGP
                                        </td>
                                        <td className="px-6 py-4 text-sm font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums text-end">
                                            {row.clinicShare.toLocaleString()} EGP
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Daily Reconciliation + Low Stock Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-2 overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">
                            {isAr ? 'التسوية المالية اليومية (آخر 14 يوم)' : 'Daily Billing Reconciliation'}
                        </h2>
                        <Badge variant="primary">EGP</Badge>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-start">
                            <thead>
                                <tr className="bg-slate-50/80 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 text-xs font-semibold border-b border-slate-100 dark:border-slate-800">
                                    <th className="px-6 py-3 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
                                    <th className="px-6 py-3 text-start">{isAr ? 'الفواتير' : 'Invoices'}</th>
                                    <th className="px-6 py-3 text-start">{isAr ? 'المحصّل' : 'Collected'}</th>
                                    <th className="px-6 py-3 text-end">{isAr ? 'الإجمالي' : 'Total'}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {dailyReconciliation.length === 0 ? (
                                    <tr>
                                        <td colSpan={4}>
                                            <EmptyState icon="receipt_long" title={isAr ? 'لا توجد حركات مالية بعد' : 'No daily billing records yet'} />
                                        </td>
                                    </tr>
                                ) : (
                                    dailyReconciliation.map((d) => (
                                        <tr key={d.date} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="px-6 py-3.5 text-sm font-bold text-slate-900 dark:text-white tabular-nums">{d.date}</td>
                                            <td className="px-6 py-3.5 text-sm text-slate-600 dark:text-slate-300 tabular-nums">{d.count}</td>
                                            <td className="px-6 py-3.5 text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                                {d.paid.toLocaleString()} EGP
                                            </td>
                                            <td className="px-6 py-3.5 text-sm font-extrabold text-slate-900 dark:text-white tabular-nums text-end">
                                                {d.total.toLocaleString()} EGP
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>

                <Card className="overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">
                            {isAr ? 'تنبيهات المخزون' : 'Low Stock Alerts'}
                        </h2>
                        <Badge variant="warning">&lt; 30</Badge>
                    </div>
                    <div className="p-4">
                        {lowStock.length === 0 ? (
                            <EmptyState
                                icon="inventory_2"
                                title={isAr ? 'المخزون آمن' : 'Stock healthy'}
                                description={isAr ? 'لا توجد أصناف تحت الحد الأدنى.' : 'All items above threshold.'}
                            />
                        ) : (
                            <div className="space-y-2.5">
                                {lowStock.map((item) => {
                                    const qty = Number(item.stock ?? item.quantity) || 0;
                                    return (
                                        <div
                                            key={item.id}
                                            className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2"
                                        >
                                            <span className="text-sm font-bold text-slate-900 dark:text-white truncate">{item.name}</span>
                                            <Badge variant={qty === 0 ? 'destructive' : 'warning'}>{qty}</Badge>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </Card>
            </div>
        </div>
    );
}
