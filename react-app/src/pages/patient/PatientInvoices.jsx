import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, onValue, update } from "../../services/supabaseDb";
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import toast from 'react-hot-toast';
import Modal from '../../components/Modal';
import { generateReceiptPDF } from '../../utils/pdfGenerator';
import { Badge, Button, Card, EmptyState, Skeleton, StatCard } from '../../components/ui';

export default function PatientInvoices() {
    const { currentUser, userProfile } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [payModal, setPayModal] = useState(null);
    const [paymentMethod, setPaymentMethod] = useState('card');
    const [cardNumber, setCardNumber] = useState('');
    const [paying, setPaying] = useState(false);

    useEffect(() => {
        if (!currentUser) return;
        const unsub = onValue(ref(db, 'invoices'), (snapshot) => {
            const results = [];
            if (snapshot.exists()) {
                snapshot.forEach((child) => {
                    const data = child.val();
                    if (data.patientId === currentUser.uid) {
                        results.push({ id: child.key, ...data });
                    }
                });
            }
            setInvoices(results.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)));
            setLoading(false);
        });
        return () => unsub();
    }, [currentUser]);

    const totalPaid = invoices
        .filter((i) => (i.status || 'paid').toLowerCase() === 'paid')
        .reduce((acc, i) => acc + (Number(i.amount) || 0), 0);
    const totalPending = invoices
        .filter((i) => (i.status || 'paid').toLowerCase() === 'pending')
        .reduce((acc, i) => acc + (Number(i.amount) || 0), 0);

    const handlePayNow = async (e) => {
        e.preventDefault();
        if (!payModal) return;
        setPaying(true);
        try {
            const methodLabel =
                paymentMethod === 'card'
                    ? 'Visa / Mastercard'
                    : paymentMethod === 'wallet'
                    ? 'Vodafone Cash / InstaPay'
                    : 'Fawry Pay';

            await update(ref(db, `invoices/${payModal.id}`), {
                status: 'paid',
                paymentMethod: methodLabel,
                paidAt: new Date().toISOString(),
            });

            toast.success(isAr ? 'تم الدفع بنجاح! يمكنك تحميل الإيصال الآن.' : 'Payment confirmed! Receipt is ready.');
            setPayModal(null);
            setCardNumber('');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر إتمام عملية الدفع' : 'Payment failed');
        } finally {
            setPaying(false);
        }
    };

    const handleDownloadPDF = (inv) => {
        generateReceiptPDF({
            invoiceId: inv.id,
            patientName: userProfile?.fullName || 'Patient',
            doctorName: inv.doctorName || 'Specialist',
            date: inv.date,
            amount: inv.amount || 500,
            status: inv.status || 'paid',
            paymentMethod: inv.paymentMethod || 'Cash / Card',
            service: inv.service || 'Clinical Consultation',
        });
    };

    return (
        <div className="space-y-6 pb-8">
            <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {isAr ? 'الفواتير والمدفوعات الإلكترونية' : 'Invoices & Online Payments'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr
                        ? 'ادفع فواتيرك أونلاين وحمّل إيصالات PDF موثّقة برمز QR.'
                        : 'Pay pending clinic invoices online and download QR-verified PDF receipts.'}
                </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatCard icon="receipt_long" label={isAr ? 'إجمالي الفواتير' : 'Total Invoices'} value={invoices.length} accent="cyan" loading={loading} />
                <StatCard icon="check_circle" label={isAr ? 'المدفوع' : 'Total Paid'} value={totalPaid.toLocaleString()} unit="EGP" accent="emerald" loading={loading} />
                <StatCard icon="pending_actions" label={isAr ? 'مستحق الدفع' : 'Balance Due'} value={totalPending.toLocaleString()} unit="EGP" accent={totalPending > 0 ? 'amber' : 'slate'} loading={loading} />
            </div>

            <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-start min-w-[680px]">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 text-xs font-semibold border-b border-slate-100 dark:border-slate-800">
                                <th className="px-6 py-3.5 text-start">{isAr ? 'رقم الفاتورة' : 'Invoice'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'الخدمة والطبيب' : 'Service & Doctor'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'المبلغ' : 'Amount'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                                <th className="px-6 py-3.5 text-end">{isAr ? 'الإجراء' : 'Action'}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                Array.from({ length: 3 }).map((_, i) => (
                                    <tr key={i}>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-24" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-40" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-24" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-20" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-6 w-16" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-9 w-24 ms-auto" /></td>
                                    </tr>
                                ))
                            ) : invoices.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon="receipt_long"
                                            title={isAr ? 'لا توجد فواتير مسجلة' : 'No invoices yet'}
                                            description={isAr ? 'ستظهر فواتير الكشوفات هنا تلقائياً.' : 'Consultation invoices will appear here automatically.'}
                                        />
                                    </td>
                                </tr>
                            ) : (
                                invoices.map((inv) => {
                                    const isPending = (inv.status || 'paid').toLowerCase() === 'pending';
                                    return (
                                        <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="px-6 py-4 text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                                                #{inv.id.slice(-6).toUpperCase()}
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                    {inv.service || (isAr ? 'كشف طبي' : 'Clinical Consultation')}
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {isAr ? `د. ${inv.doctorName || 'المختص'}` : `Dr. ${inv.doctorName || 'Specialist'}`}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300 tabular-nums">{inv.date}</td>
                                            <td className="px-6 py-4 text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                                                {Number(inv.amount || 0).toLocaleString()} EGP
                                            </td>
                                            <td className="px-6 py-4">
                                                {isPending ? (
                                                    <Badge variant="warning">{isAr ? 'بانتظار الدفع' : 'Unpaid'}</Badge>
                                                ) : (
                                                    <Badge variant="success">{isAr ? 'مدفوعة' : 'Paid'}</Badge>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-end gap-2">
                                                    {isPending && (
                                                        <Button size="sm" variant="accent" onClick={() => setPayModal(inv)}>
                                                            <span className="material-symbols-outlined text-base" aria-hidden="true">payments</span>
                                                            <span>{isAr ? 'ادفع الآن' : 'Pay Now'}</span>
                                                        </Button>
                                                    )}
                                                    <Button size="sm" variant="secondary" onClick={() => handleDownloadPDF(inv)}>
                                                        <span className="material-symbols-outlined text-base" aria-hidden="true">qr_code_2</span>
                                                        <span>PDF</span>
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Online Checkout Modal */}
            <Modal
                isOpen={Boolean(payModal)}
                onClose={() => setPayModal(null)}
                title={isAr ? 'الدفع الإلكتروني الآمن' : 'Online Invoice Checkout'}
                maxWidth="max-w-md"
            >
                {payModal && (
                    <form onSubmit={handlePayNow} className="space-y-4">
                        <div className="p-4 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200/70 dark:border-cyan-800/60 flex items-center justify-between">
                            <span className="text-xs font-bold text-cyan-800 dark:text-cyan-300">
                                {isAr ? 'المبلغ المطلوب:' : 'Amount Due:'}
                            </span>
                            <span className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                                {Number(payModal.amount || 0).toLocaleString()} EGP
                            </span>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                                {isAr ? 'طريقة الدفع' : 'Payment Method'}
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { id: 'card', label: isAr ? 'بطاقة بنكية' : 'Card', icon: 'credit_card' },
                                    { id: 'wallet', label: isAr ? 'محفظة / InstaPay' : 'Wallet', icon: 'account_balance_wallet' },
                                    { id: 'fawry', label: isAr ? 'فوري' : 'Fawry', icon: 'qr_code' },
                                ].map((m) => (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => setPaymentMethod(m.id)}
                                        className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-colors ${
                                            paymentMethod === m.id
                                                ? 'bg-cyan-50 dark:bg-cyan-950/60 border-cyan-600 text-cyan-800 dark:text-cyan-300'
                                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                        }`}
                                    >
                                        <span className="material-symbols-outlined text-xl" aria-hidden="true">{m.icon}</span>
                                        <span>{m.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {paymentMethod === 'card' && (
                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    {isAr ? 'رقم البطاقة (تجريبي)' : 'Card Number (Demo)'}
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={cardNumber}
                                    onChange={(e) => setCardNumber(e.target.value)}
                                    placeholder="4242 •••• •••• 4242"
                                    dir="ltr"
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl text-sm font-semibold text-slate-900 dark:text-white tabular-nums outline-none focus:border-cyan-600"
                                />
                            </div>
                        )}

                        <Button type="submit" variant="accent" disabled={paying} className="w-full">
                            {paying ? (isAr ? 'جاري تأكيد الدفع...' : 'Processing payment...') : isAr ? 'تأكيد الدفع الآن' : 'Confirm Payment'}
                        </Button>
                    </form>
                )}
            </Modal>
        </div>
    );
}
