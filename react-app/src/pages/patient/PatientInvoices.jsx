import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, onValue, update, get } from '../../services/supabaseDb';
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
    const [clinicHandles, setClinicHandles] = useState({
        instapayHandle: 'pulsedesk@instapay',
        fawryMerchantCode: '78901',
    });
    const [loading, setLoading] = useState(true);
    const [payModal, setPayModal] = useState(null);
    const [paymentMethod, setPaymentMethod] = useState('instapay');
    const [paymentReference, setPaymentReference] = useState('');
    const [paying, setPaying] = useState(false);

    useEffect(() => {
        if (!currentUser) return;
        get(ref(db, 'settings')).then((snap) => {
            if (snap.exists()) {
                const s = snap.val();
                setClinicHandles({
                    instapayHandle: s.instapayHandle || 'pulsedesk@instapay',
                    fawryMerchantCode: s.fawryMerchantCode || '78901',
                });
            }
        });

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

        const requiresRef = paymentMethod === 'instapay' || paymentMethod === 'fawry';
        if (requiresRef && !paymentReference.trim()) {
            toast.error(isAr ? 'أدخل رقم مرجع التحويل / إيصال فوري' : 'Please enter your InstaPay / Fawry reference number');
            return;
        }

        setPaying(true);
        try {
            // Egyptian clinic workflow: InstaPay & Fawry transfers require front-desk verification against the bank/POS statement before final settlement
            const isDigitalTransfer = paymentMethod === 'instapay' || paymentMethod === 'fawry';
            await update(ref(db, `invoices/${payModal.id}`), {
                status: isDigitalTransfer ? 'pending' : 'paid',
                paymentMethod,
                paymentReference: paymentReference.trim() || `POS-${Date.now().toString().slice(-6)}`,
                verificationStatus: isDigitalTransfer ? 'pending_verification' : 'verified',
                paidAt: isDigitalTransfer ? null : new Date().toISOString(),
            });

            toast.success(
                isDigitalTransfer
                    ? isAr
                        ? 'تم تسجيل رقم المرجع بنجاح! سيقوم الاستقبال بمراجعته وتأكيد السداد فوراً.'
                        : 'Reference submitted! Front desk will verify your transfer shortly.'
                    : isAr
                    ? 'تم الدفع بنجاح! يمكنك تحميل الإيصال الآن.'
                    : 'Payment confirmed! Receipt is ready.'
            );
            setPayModal(null);
            setPaymentReference('');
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
            paymentMethod: inv.paymentMethod || 'cash',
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
                        ? 'سدد فواتيرك عبر InstaPay أو فوري أو البطاقة مع توثيق رقم المرجع وإيصالات QR.'
                        : 'Pay via InstaPay, Fawry, or Card with transfer reference verification and QR receipts.'}
                </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatCard icon="receipt_long" label={isAr ? 'إجمالي الفواتير' : 'Total Invoices'} value={invoices.length} accent="cyan" loading={loading} />
                <StatCard icon="check_circle" label={isAr ? 'المدفوع' : 'Total Paid'} value={totalPaid.toLocaleString()} unit="EGP" accent="emerald" loading={loading} />
                <StatCard icon="pending_actions" label={isAr ? 'مستحق الدفع' : 'Balance Due'} value={totalPending.toLocaleString()} unit="EGP" accent={totalPending > 0 ? 'amber' : 'slate'} loading={loading} />
            </div>

            <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-start min-w-[700px]">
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
                                        <td className="px-6 py-4"><Skeleton className="h-6 w-20" /></td>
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
                                    const isAwaitingVerify = inv.verificationStatus === 'pending_verification';
                                    return (
                                        <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="px-6 py-4 text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                                                #{inv.id.slice(-6).toUpperCase()}
                                                {inv.paymentReference && (
                                                    <span className="block text-[11px] font-medium text-slate-400">
                                                        Ref: {inv.paymentReference}
                                                    </span>
                                                )}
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
                                                {isAwaitingVerify ? (
                                                    <Badge variant="info">
                                                        {isAr ? 'قيد مراجعة الاستقبال' : 'Pending Verification'}
                                                    </Badge>
                                                ) : isPending ? (
                                                    <Badge variant="warning">{isAr ? 'بانتظار الدفع' : 'Unpaid'}</Badge>
                                                ) : (
                                                    <Badge variant="success">{isAr ? 'مدفوعة وموثّقة' : 'Paid & Verified'}</Badge>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-end gap-2">
                                                    {isPending && !isAwaitingVerify && (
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

            {/* Egyptian Payment Checkout Modal (InstaPay / Fawry / Card) */}
            <Modal
                isOpen={Boolean(payModal)}
                onClose={() => setPayModal(null)}
                title={isAr ? 'سداد الفاتورة (InstaPay / فوري / بطاقة)' : 'Invoice Payment (InstaPay / Fawry / Card)'}
                maxWidth="max-w-md"
            >
                {payModal && (
                    <form onSubmit={handlePayNow} className="space-y-4">
                        <div className="p-4 rounded-xl bg-[#EAF4FB] dark:bg-sky-950/40 border border-[#2E7EB8]/30 flex items-center justify-between">
                            <span className="text-xs font-bold text-[#1E6FA8] dark:text-sky-300">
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
                                    { id: 'instapay', label: 'InstaPay', icon: 'account_balance' },
                                    { id: 'fawry', label: isAr ? 'فوري' : 'Fawry', icon: 'qr_code' },
                                    { id: 'card', label: isAr ? 'بطاقة POS' : 'Card', icon: 'credit_card' },
                                ].map((m) => (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => setPaymentMethod(m.id)}
                                        className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-colors ${
                                            paymentMethod === m.id
                                                ? 'bg-[#EAF4FB] dark:bg-sky-950/60 border-[#2E7EB8] text-[#1E6FA8] dark:text-sky-300'
                                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                        }`}
                                    >
                                        <span className="material-symbols-outlined text-xl" aria-hidden="true">{m.icon}</span>
                                        <span>{m.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {paymentMethod === 'instapay' && (
                            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                                <p className="font-bold text-slate-700 dark:text-slate-200">
                                    {isAr ? 'حوّل المبلغ عبر تطبيق InstaPay إلى:' : 'Transfer via InstaPay App to:'}
                                </p>
                                <p className="font-extrabold text-[#2E7EB8] dark:text-sky-400 text-sm select-all" dir="ltr">
                                    {clinicHandles.instapayHandle}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                    {isAr
                                        ? 'بعد التحويل، أدخل رقم المرجع (Reference #) ليقوم الاستقبال بتأكيده ومطابقته في تسوية الوردية.'
                                        : 'Enter your 12-digit transfer reference below so front desk can verify it in end-of-shift reconciliation.'}
                                </p>
                            </div>
                        )}

                        {paymentMethod === 'fawry' && (
                            <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 space-y-1.5 text-xs">
                                <p className="font-bold text-amber-900 dark:text-amber-200">
                                    {isAr ? 'كود تاجر فوري للعيادة:' : 'Clinic Fawry Merchant Code:'}{' '}
                                    <span className="font-extrabold tabular-nums" dir="ltr">{clinicHandles.fawryMerchantCode}</span>
                                </p>
                                <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                                    {isAr ? 'أدخل رقم إيصال فوري بعد السداد لتوثيقه.' : 'Enter your Fawry receipt reference number below.'}
                                </p>
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {paymentMethod === 'card'
                                    ? isAr ? 'آخر 4 أرقام / رقم الموافقة (RRN)' : 'POS Approval / RRN Reference'
                                    : isAr ? 'رقم مرجع التحويل / الإيصال (Reference #)' : 'Transfer / Receipt Reference #'}
                            </label>
                            <input
                                type="text"
                                required
                                value={paymentReference}
                                onChange={(e) => setPaymentReference(e.target.value)}
                                placeholder={paymentMethod === 'instapay' ? 'IPN-270102-XXXXXX' : paymentMethod === 'fawry' ? 'FWR-992817' : 'RRN-4421'}
                                dir="ltr"
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl text-sm font-semibold text-slate-900 dark:text-white tabular-nums outline-none focus:border-[#2E7EB8]"
                            />
                        </div>

                        <Button type="submit" variant="accent" disabled={paying} className="w-full">
                            {paying
                                ? isAr ? 'جاري التسجيل...' : 'Submitting...'
                                : paymentMethod === 'card'
                                ? isAr ? 'تأكيد السداد الآن' : 'Confirm Card Payment'
                                : isAr ? 'إرسال المرجع لمراجعة الاستقبال' : 'Submit Reference for Desk Verification'}
                        </Button>
                    </form>
                )}
            </Modal>
        </div>
    );
}
