import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../../firebase';
import { ref, get, update, push } from '../../services/supabaseDb';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import { Badge, Button, Card, EmptyState, Skeleton, StatCard } from '../../components/ui';

function downloadCSV(filename, headers, rows) {
    const escape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const csvLines = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))];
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
    const { currentUser, userProfile } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const today = new Date().toISOString().split('T')[0];

    const [commissionRate, setCommissionRate] = useState(60);
    const [reportData, setReportData] = useState({
        totalPatients: 0,
        totalDoctors: 0,
        totalAppointments: 0,
        completedAppts: 0,
        inventoryStats: [],
        invoices: [],
        shiftClosures: [],
        revenue: 0,
    });
    const [loading, setLoading] = useState(true);
    const [actualCashInput, setActualCashInput] = useState('');
    const [shiftNotes, setShiftNotes] = useState('');
    const [closingShift, setClosingShift] = useState(false);

    const fetchReportData = async () => {
        try {
            const [usersSnap, apptsSnap, invSnap, productsSnap, shiftsSnap] = await Promise.all([
                get(ref(db, 'users')),
                get(ref(db, 'appointments')),
                get(ref(db, 'invoices')),
                get(ref(db, 'products')),
                get(ref(db, 'shiftClosures')),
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
            if (productsSnap.exists()) {
                productsSnap.forEach((item) => {
                    invResults.push({ id: item.key, ...item.val() });
                });
            }

            const shifts = [];
            if (shiftsSnap.exists()) {
                shiftsSnap.forEach((s) => shifts.push({ id: s.key, ...s.val() }));
            }
            shifts.sort((a, b) => new Date(b.closedAt || 0) - new Date(a.closedAt || 0));

            setReportData({
                totalPatients: pCount,
                totalDoctors: dCount,
                totalAppointments: aTotal,
                completedAppts: aComp,
                inventoryStats: invResults,
                invoices,
                shiftClosures: shifts,
                revenue: totalRev,
            });
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReportData();
    }, []);

    // Pending InstaPay / Fawry digital receipts awaiting front-desk verification
    const pendingDigitalReceipts = useMemo(
        () => reportData.invoices.filter((i) => i.verificationStatus === 'pending_verification'),
        [reportData.invoices]
    );

    // End-of-Shift Payment Channel Breakdown (Today's verified receipts; falls back to all paid if today has none)
    const shiftBreakdown = useMemo(() => {
        const todayPaid = reportData.invoices.filter((i) => i.date === today && i.status === 'paid');
        const source = todayPaid.length > 0 ? todayPaid : reportData.invoices.filter((i) => i.status === 'paid');
        const totals = { cash: 0, instapay: 0, fawry: 0, card: 0 };
        for (const inv of source) {
            const m = String(inv.paymentMethod || 'cash').toLowerCase();
            if (m.includes('instapay') || m.includes('wallet')) totals.instapay += inv.amount;
            else if (m.includes('fawry')) totals.fawry += inv.amount;
            else if (m.includes('card') || m.includes('visa')) totals.card += inv.amount;
            else totals.cash += inv.amount;
        }
        return {
            ...totals,
            grandTotal: totals.cash + totals.instapay + totals.fawry + totals.card,
            isToday: todayPaid.length > 0,
        };
    }, [reportData.invoices, today]);

    const actualCashNum = actualCashInput === '' ? shiftBreakdown.cash : Number(actualCashInput) || 0;
    const cashVariance = actualCashNum - shiftBreakdown.cash;

    const handleVerifyDigitalReceipt = async (inv) => {
        try {
            await update(ref(db, `invoices/${inv.id}`), {
                status: 'paid',
                verificationStatus: 'verified',
                paidAt: new Date().toISOString(),
                collectedByName: userProfile?.fullName || 'Receptionist',
            });
            toast.success(
                isAr
                    ? `تم تأكيد استلام ${inv.paymentMethod?.toUpperCase()} (${inv.paymentReference || ''})`
                    : `Verified ${inv.paymentMethod?.toUpperCase()} receipt (${inv.paymentReference || ''})`
            );
            await fetchReportData();
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر تأكيد الإيصال' : 'Failed to verify receipt');
        }
    };

    const handleCloseShift = async (e) => {
        e.preventDefault();
        setClosingShift(true);
        try {
            await push(ref(db, 'shiftClosures'), {
                cashierId: currentUser?.uid || null,
                cashierName: userProfile?.fullName || 'Receptionist',
                shiftDate: today,
                expectedCash: shiftBreakdown.cash,
                actualCash: actualCashNum,
                cashVariance,
                instapayTotal: shiftBreakdown.instapay,
                fawryTotal: shiftBreakdown.fawry,
                cardTotal: shiftBreakdown.card,
                grandTotal: shiftBreakdown.grandTotal,
                pendingVerificationsCount: pendingDigitalReceipts.length,
                notes: shiftNotes.trim(),
            });
            toast.success(isAr ? 'تم إغلاق الوردية وحفظ تسوية الخزنة بنجاح' : 'Shift closed and reconciliation saved');
            setShiftNotes('');
            setActualCashInput('');
            await fetchReportData();
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر حفظ إغلاق الوردية' : 'Failed to close shift');
        } finally {
            setClosingShift(false);
        }
    };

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
                return { ...row, doctorShare, clinicShare: row.gross - doctorShare };
            })
            .sort((a, b) => b.gross - a.gross);
    }, [reportData.invoices, commissionRate, isAr]);

    // Daily Financial Reconciliation
    const dailyReconciliation = useMemo(() => {
        const byDate = {};
        for (const inv of reportData.invoices) {
            const date = inv.date || 'Unknown';
            if (!byDate[date]) byDate[date] = { date, count: 0, total: 0, paid: 0, pending: 0 };
            byDate[date].count += 1;
            byDate[date].total += inv.amount;
            if ((inv.status || 'paid').toLowerCase() === 'pending') byDate[date].pending += inv.amount;
            else byDate[date].paid += inv.amount;
        }
        return Object.values(byDate).sort((a, b) => (b.date > a.date ? 1 : -1)).slice(0, 14);
    }, [reportData.invoices]);

    const lowStock = reportData.inventoryStats.filter((i) => (Number(i.stock ?? i.quantity) || 0) < 30).slice(0, 6);

    const handleExportCommissionsCSV = () => {
        downloadCSV(
            `PulseDesk-Doctor-Commissions-${today}.csv`,
            ['Doctor', 'Consultations', 'Gross Revenue (EGP)', `Doctor Share (${commissionRate}%)`, `Clinic Share (${100 - commissionRate}%)`],
            doctorCommissions.map((d) => [d.doctorName, d.visits, d.gross, d.doctorShare, d.clinicShare])
        );
        toast.success(isAr ? 'تم تصدير تقرير عمولات الأطباء (CSV)' : 'Doctor commissions CSV exported');
    };

    const handleExportReconciliationCSV = () => {
        downloadCSV(
            `PulseDesk-Shift-Reconciliation-${today}.csv`,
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
                        {isAr ? 'الفواتير، تسوية الوردية، وعمولات الأطباء' : 'Billing, End-of-Shift Reconciliation & Commissions'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {isAr
                            ? 'مطابقة الكاش + تحويلات InstaPay وفوري عند إغلاق الوردية، وحساب عمولات الأطباء.'
                            : 'Reconcile Cash drawer + InstaPay/Fawry references at shift close, plus doctor payroll commissions.'}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={handleExportReconciliationCSV}>
                        <span className="material-symbols-outlined text-base" aria-hidden="true">download</span>
                        <span>{isAr ? 'تصدير التسوية CSV' : 'Export CSV'}</span>
                    </Button>
                    <Button size="sm" onClick={() => window.print()}>
                        <span className="material-symbols-outlined text-base" aria-hidden="true">print</span>
                        <span>{isAr ? 'طباعة Z-Report' : 'Print Z-Report'}</span>
                    </Button>
                </div>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard icon="payments" label={isAr ? 'إجمالي الإيرادات' : 'Total Revenue'} value={reportData.revenue.toLocaleString()} unit="EGP" featured loading={loading} subtext={isAr ? `${reportData.invoices.length} فاتورة` : `${reportData.invoices.length} invoices`} />
                <StatCard icon="verified" label={isAr ? 'تحويلات بانتظار المراجعة' : 'Pending Digital Verify'} value={pendingDigitalReceipts.length} accent={pendingDigitalReceipts.length > 0 ? 'amber' : 'emerald'} loading={loading} subtext={isAr ? 'InstaPay / فوري' : 'InstaPay / Fawry refs'} />
                <StatCard icon="stethoscope" label={isAr ? 'الأطباء النشطون' : 'Active Doctors'} value={reportData.totalDoctors} accent="cyan" loading={loading} />
                <StatCard icon="groups" label={isAr ? 'قاعدة المرضى' : 'Patient Base'} value={reportData.totalPatients} accent="emerald" loading={loading} />
            </div>

            {/* End-of-Shift Cash + InstaPay + Fawry + Card Reconciliation (Egyptian Clinic Reality) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Pending InstaPay / Fawry Verification Queue */}
                <Card className="xl:col-span-5 overflow-hidden flex flex-col">
                    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <div>
                            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                {isAr ? 'مطابقة تحويلات InstaPay وفوري' : 'Verify InstaPay & Fawry Transfers'}
                            </h2>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {isAr ? 'طابق رقم المرجع على هاتف العيادة قبل تأكيد السداد.' : 'Cross-check transfer reference on clinic phone before marking paid.'}
                            </p>
                        </div>
                        <Badge variant={pendingDigitalReceipts.length > 0 ? 'warning' : 'success'}>
                            {pendingDigitalReceipts.length}
                        </Badge>
                    </div>
                    <div className="p-4 space-y-2.5 flex-1">
                        {pendingDigitalReceipts.length === 0 ? (
                            <EmptyState
                                icon="task_alt"
                                title={isAr ? 'كل التحويلات الرقمية موثّقة' : 'All digital transfers verified'}
                                description={isAr ? 'لا توجد تحويلات InstaPay أو فوري معلقة.' : 'No unverified InstaPay or Fawry receipts pending.'}
                            />
                        ) : (
                            pendingDigitalReceipts.map((inv) => (
                                <div
                                    key={inv.id}
                                    className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{inv.patientName}</span>
                                            <Badge variant="info">{(inv.paymentMethod || 'instapay').toUpperCase()}</Badge>
                                        </div>
                                        <p className="text-xs font-bold text-[#2E7EB8] dark:text-sky-400 tabular-nums mt-0.5">
                                            Ref: {inv.paymentReference || '—'} • {inv.amount.toLocaleString()} EGP
                                        </p>
                                    </div>
                                    <Button size="sm" variant="accent" onClick={() => handleVerifyDigitalReceipt(inv)}>
                                        <span className="material-symbols-outlined text-base" aria-hidden="true">verified</span>
                                        <span>{isAr ? 'تأكيد الاستلام' : 'Verify & Paid'}</span>
                                    </Button>
                                </div>
                            ))
                        )}
                    </div>
                </Card>

                {/* Cash Drawer Count + End-of-Shift Handover Z-Report */}
                <Card className="xl:col-span-7 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                {isAr ? 'تسوية وإغلاق الوردية (Cash + Digital Z-Report)' : 'End-of-Shift Cash Drawer & Digital Handover'}
                            </h2>
                            <p className="text-[11px] text-slate-500">
                                {shiftBreakdown.isToday
                                    ? isAr ? `إجمالي المدفوعات الموثّقة اليوم (${today})` : `Verified collections for today (${today})`
                                    : isAr ? 'إجمالي المدفوعات الموثّقة في النظام' : 'Verified collections across active ledger'}
                            </p>
                        </div>
                        <Badge variant="primary" className="tabular-nums">
                            {shiftBreakdown.grandTotal.toLocaleString()} EGP
                        </Badge>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50">
                            <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">{isAr ? 'كاش (الدرج)' : 'Expected Cash'}</p>
                            <p className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">{shiftBreakdown.cash.toLocaleString()} EGP</p>
                        </div>
                        <div className="p-3 rounded-xl bg-[#EAF4FB] dark:bg-sky-950/40 border border-[#2E7EB8]/25">
                            <p className="text-[11px] font-bold text-[#1E6FA8] dark:text-sky-300">InstaPay</p>
                            <p className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">{shiftBreakdown.instapay.toLocaleString()} EGP</p>
                        </div>
                        <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50">
                            <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">{isAr ? 'فوري (Fawry)' : 'Fawry POS'}</p>
                            <p className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">{shiftBreakdown.fawry.toLocaleString()} EGP</p>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                            <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">{isAr ? 'بطاقات (Visa/Meeza)' : 'Card POS'}</p>
                            <p className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">{shiftBreakdown.card.toLocaleString()} EGP</p>
                        </div>
                    </div>

                    <form onSubmit={handleCloseShift} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pt-1">
                        <div className="sm:col-span-4">
                            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                {isAr ? 'جرد الكاش الفعلي بالدرج (EGP)' : 'Actual Cash Counted (EGP)'}
                            </label>
                            <input
                                type="number"
                                step="any"
                                placeholder={String(shiftBreakdown.cash)}
                                value={actualCashInput}
                                onChange={(e) => setActualCashInput(e.target.value)}
                                className="w-full h-10 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 rounded-xl text-sm font-bold text-slate-900 dark:text-white tabular-nums outline-none focus:border-[#2E7EB8]"
                            />
                        </div>
                        <div className="sm:col-span-4">
                            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                {isAr ? 'ملاحظات تسليم الوردية' : 'Handover Notes'}
                            </label>
                            <input
                                type="text"
                                placeholder={isAr ? 'مثال: تسليم لوردية المساء...' : 'e.g., Evening shift handover...'}
                                value={shiftNotes}
                                onChange={(e) => setShiftNotes(e.target.value)}
                                className="w-full h-10 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 rounded-xl text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-[#2E7EB8]"
                            />
                        </div>
                        <div className="sm:col-span-4 flex flex-col gap-1">
                            <div className="text-[11px] font-bold flex items-center justify-between px-1">
                                <span className="text-slate-500">{isAr ? 'فرق الخزنة:' : 'Variance:'}</span>
                                <span className={`tabular-nums ${cashVariance === 0 ? 'text-emerald-600' : cashVariance < 0 ? 'text-red-600' : 'text-amber-600'}`}>
                                    {cashVariance === 0
                                        ? isAr ? '0 EGP (متطابق)' : '0 EGP (Balanced)'
                                        : `${cashVariance > 0 ? '+' : ''}${cashVariance.toLocaleString()} EGP`}
                                </span>
                            </div>
                            <Button type="submit" size="sm" disabled={closingShift} className="w-full">
                                <span className="material-symbols-outlined text-base" aria-hidden="true">point_of_sale</span>
                                <span>{closingShift ? (isAr ? 'جارٍ الإغلاق...' : 'Closing...') : isAr ? 'إغلاق وحفظ الوردية' : 'Close Shift'}</span>
                            </Button>
                        </div>
                    </form>

                    {reportData.shiftClosures.length > 0 && (
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                {isAr ? 'آخر إغلاقات الورديات' : 'Recent Shift Closures'}
                            </p>
                            {reportData.shiftClosures.slice(0, 3).map((sh) => (
                                <div key={sh.id} className="flex items-center justify-between text-xs py-1.5 px-3 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                                    <span className="font-bold text-slate-800 dark:text-slate-200">
                                        {sh.shiftDate} • {sh.cashierName}
                                    </span>
                                    <span className="font-bold tabular-nums text-slate-600 dark:text-slate-300">
                                        {sh.grandTotal.toLocaleString()} EGP (Var: {sh.cashVariance})
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>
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
                                className="w-16 h-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-center text-xs font-extrabold text-[#2E7EB8] dark:text-sky-400 tabular-nums"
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
                                <th className="px-6 py-3.5 text-start">{isAr ? `مستحقات الطبيب (${commissionRate}%)` : `Doctor Payout (${commissionRate}%)`}</th>
                                <th className="px-6 py-3.5 text-end">{isAr ? `صافي العيادة (${100 - commissionRate}%)` : `Clinic Net (${100 - commissionRate}%)`}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                <tr><td colSpan={5} className="p-6"><Skeleton className="h-20 w-full" /></td></tr>
                            ) : doctorCommissions.length === 0 ? (
                                <tr><td colSpan={5}><EmptyState icon="account_balance_wallet" title={isAr ? 'لا توجد فواتير لحساب العمولات بعد' : 'No billed consultations yet'} /></td></tr>
                            ) : (
                                doctorCommissions.map((row) => (
                                    <tr key={row.doctorName} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                        <td className="px-6 py-4 text-sm font-bold text-slate-900 dark:text-white">{isAr ? `د. ${row.doctorName}` : `Dr. ${row.doctorName}`}</td>
                                        <td className="px-6 py-4 text-sm font-semibold text-slate-600 dark:text-slate-300 tabular-nums">{row.visits}</td>
                                        <td className="px-6 py-4 text-sm font-bold text-slate-900 dark:text-white tabular-nums">{row.gross.toLocaleString()} EGP</td>
                                        <td className="px-6 py-4 text-sm font-extrabold text-[#2E7EB8] dark:text-sky-400 tabular-nums">{row.doctorShare.toLocaleString()} EGP</td>
                                        <td className="px-6 py-4 text-sm font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums text-end">{row.clinicShare.toLocaleString()} EGP</td>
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
                                    <tr><td colSpan={4}><EmptyState icon="receipt_long" title={isAr ? 'لا توجد حركات مالية بعد' : 'No daily billing records yet'} /></td></tr>
                                ) : (
                                    dailyReconciliation.map((d) => (
                                        <tr key={d.date} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="px-6 py-3.5 text-sm font-bold text-slate-900 dark:text-white tabular-nums">{d.date}</td>
                                            <td className="px-6 py-3.5 text-sm text-slate-600 dark:text-slate-300 tabular-nums">{d.count}</td>
                                            <td className="px-6 py-3.5 text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{d.paid.toLocaleString()} EGP</td>
                                            <td className="px-6 py-3.5 text-sm font-extrabold text-slate-900 dark:text-white tabular-nums text-end">{d.total.toLocaleString()} EGP</td>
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
                            <EmptyState icon="inventory_2" title={isAr ? 'المخزون آمن' : 'Stock healthy'} description={isAr ? 'لا توجد أصناف تحت الحد الأدنى.' : 'All items above threshold.'} />
                        ) : (
                            <div className="space-y-2.5">
                                {lowStock.map((item) => {
                                    const qty = Number(item.stock ?? item.quantity) || 0;
                                    return (
                                        <div key={item.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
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
