import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, onValue, push, set } from "../../services/supabaseDb";
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { createPortal } from 'react-dom';
import Modal from '../../components/Modal';
import { Card, Button, EmptyState, Skeleton } from '../../components/ui';
import { getSymptomRecommendations } from '../../services/ai_service';
import { generatePrescriptionPDF } from '../../utils/pdfGenerator';
import { AIDraftBanner } from '../../components/AIDraftBanner';
import toast from 'react-hot-toast';

const getStatusConfig = (status, isAr) => {
    switch (status) {
        case 'pending':
            return {
                label: isAr ? 'قيد الانتظار' : 'Pending',
                color: 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border-amber-200/70 dark:border-amber-900/50',
                icon: 'schedule',
            };
        case 'processing':
            return {
                label: isAr ? 'جاري التجهيز' : 'Preparing',
                color: 'bg-cyan-50 dark:bg-cyan-900/20 text-cyan-700 dark:text-cyan-400 border-cyan-200/70 dark:border-cyan-900/50',
                icon: 'inventory_2',
            };
        case 'approved':
            return {
                label: isAr ? 'تم القبول' : 'Approved',
                color: 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-blue-200/70 dark:border-blue-900/50',
                icon: 'check_circle',
            };
        case 'delivering':
            return {
                label: isAr ? 'جاري التوصيل' : 'Out for Delivery',
                color: 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400 border-indigo-200/70 dark:border-indigo-900/50',
                icon: 'local_shipping',
            };
        case 'delivered':
            return {
                label: isAr ? 'تم التسليم' : 'Delivered',
                color: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-900/50',
                icon: 'task_alt',
            };
        case 'cancelled':
            return {
                label: isAr ? 'ملغي' : 'Cancelled',
                color: 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-red-200/70 dark:border-red-900/50',
                icon: 'cancel',
            };
        default:
            return {
                label: isAr ? 'غير معروف' : 'Unknown',
                color: 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700',
                icon: 'help',
            };
    }
};

export default function PatientPharmacy() {
    const { currentUser, userProfile } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [prescriptions, setPrescriptions] = useState([]);
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('prescriptions');
    const [searchQuery, setSearchQuery] = useState('');
    const [orderModal, setOrderModal] = useState(false);
    const [selectedPresc, setSelectedPresc] = useState(null);
    const [orderAddress, setOrderAddress] = useState('');
    const [orderPhone, setOrderPhone] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [showAi, setShowAi] = useState(false);
    const [aiQuery, setAiQuery] = useState('');
    const [aiLoading, setAiLoading] = useState(false);
    const [aiResult, setAiResult] = useState(null);
    const [viewingOrder, setViewingOrder] = useState(null);

    useEffect(() => {
        if (!currentUser) return;

        const prescRef = ref(db, 'appointments');
        const unsubPresc = onValue(prescRef, (snapshot) => {
            const results = [];
            if (snapshot.exists()) {
                snapshot.forEach(child => {
                    const data = child.val();
                    if (data.patientId === currentUser.uid && data.status === 'completed' && data.prescriptions) {
                        results.push({ id: child.key, ...data, meds: data.prescriptions });
                    }
                });
            }
            setPrescriptions(results.sort((a, b) => new Date(b.date) - new Date(a.date)));
            setLoading(false);
        });

        const ordersRef = ref(db, 'pharmacyOrders');
        const unsubOrders = onValue(ordersRef, (snapshot) => {
            const results = [];
            if (snapshot.exists()) {
                snapshot.forEach(child => {
                    const data = child.val();
                    if (data.patientId === currentUser.uid) {
                        results.push({ id: child.key, ...data });
                    }
                });
            }
            setOrders(results.sort((a, b) => new Date(b.date) - new Date(a.date)));
        });

        return () => {
            unsubPresc();
            unsubOrders();
        };
    }, [currentUser]);

    const handleOrderMeds = (presc) => {
        setSelectedPresc(presc);
        setOrderAddress(userProfile?.address || '');
        setOrderPhone(userProfile?.phone || '');
        setOrderModal(true);
    };

    const handleRequestRefill = async (presc) => {
        try {
            await set(push(ref(db, 'refillRequests')), {
                prescriptionId: presc.id,
                patientId: currentUser.uid,
                patientName: userProfile?.fullName || 'Patient',
                doctorId: presc.doctorId || '',
                doctorName: presc.doctorName || 'Doctor',
                medications: presc.meds || [],
                status: 'pending',
                createdAt: new Date().toISOString(),
            });
            if (presc.doctorId) {
                await set(push(ref(db, 'notifications')), {
                    userId: presc.doctorId,
                    title: isAr ? 'طلب إعادة صرف روشتة (Refill)' : 'Prescription Refill Request',
                    message: isAr
                        ? `طلب المريض ${userProfile?.fullName} تجديد الروشتة السابقة.`
                        : `${userProfile?.fullName} requested a refill for a previous prescription.`,
                    date: new Date().toISOString(),
                    isRead: false,
                    type: 'refill_request',
                });
            }
            toast.success(isAr ? 'تم إرسال طلب تجديد الروشتة للطبيب بنجاح' : 'Refill request sent to your doctor');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر إرسال طلب التجديد' : 'Failed to send refill request');
        }
    };

    const submitOrder = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const orderId = push(ref(db, 'pharmacyOrders')).key;
            await set(ref(db, `pharmacyOrders/${orderId}`), {
                id: orderId,
                patientId: currentUser.uid,
                patientName: userProfile.fullName,
                address: orderAddress,
                phone: orderPhone,
                medications: selectedPresc.meds,
                status: 'pending',
                date: new Date().toISOString().split('T')[0],
                createdAt: new Date().toISOString(),
                prescriptionId: selectedPresc.id,
            });
            toast.success(isAr ? 'تم إرسال طلب التوصيل بنجاح' : 'Delivery order submitted');
            setOrderModal(false);
            setActiveTab('orders');
        } catch (error) {
            console.error(error);
            toast.error(isAr ? 'تعذر إرسال الطلب' : 'Failed to submit order');
        } finally {
            setSubmitting(false);
        }
    };

    const handleAiAnalyze = async (e) => {
        e.preventDefault();
        if (!aiQuery.trim()) return;
        setAiLoading(true);
        try {
            const result = await getSymptomRecommendations(aiQuery);
            setAiResult(result);
        } catch (error) {
            console.error(error);
        } finally {
            setAiLoading(false);
        }
    };

    const filteredPrescriptions = prescriptions.filter(p =>
        (p.doctorName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.meds || []).some(m => (m.name || '').toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const filteredOrders = orders.filter(o =>
        (o.id || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (o.medications || []).some(m => (m.name || '').toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const hasActiveOrder = (prescId) => orders.some(o => o.prescriptionId === prescId && o.status !== 'cancelled');

    return (
        <div className="space-y-8 pb-10">
            {/* Header with Search */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'الصيدلية الذكية' : 'Smart Pharmacy'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {isAr
                            ? 'وصفاتك الطبية وطلبات التوصيل في مكان واحد.'
                            : 'Manage prescriptions, request refills, and track medication deliveries.'}
                    </p>
                </div>

                <div className="w-full lg:w-80 relative group">
                    <span className="material-symbols-outlined absolute start-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-cyan-600 transition-colors text-xl">
                        search
                    </span>
                    <input
                        type="text"
                        placeholder={isAr ? 'ابحث عن دواء أو طبيب...' : 'Search by medication or doctor...'}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full h-11 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl ps-11 pe-10 text-sm font-medium text-slate-800 dark:text-white focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/20 outline-none transition-all shadow-xs"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="absolute end-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-cyan-600 transition-colors"
                        >
                            <span className="material-symbols-outlined text-sm">close</span>
                        </button>
                    )}
                </div>
            </div>

            {/* AI Assistant Banner */}
            <div className="relative overflow-hidden bg-gradient-to-br from-cyan-800 to-slate-900 p-6 lg:p-8 rounded-2xl text-white shadow-lg">
                <div className="relative z-10 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
                    <div className="lg:max-w-xl">
                        <div className="inline-flex items-center gap-2 mb-3 px-3 py-1 bg-white/10 rounded-full text-[11px] font-bold uppercase tracking-wider border border-white/10">
                            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
                            {isAr ? 'مساعد الذكاء الاصطناعي' : 'AI Clinical Assistant'}
                        </div>
                        <h2 className="text-xl lg:text-2xl font-extrabold mb-2 leading-tight">
                            {isAr
                                ? 'هل تشعر ببعض الأعراض؟ دع المساعد الذكي يساعدك.'
                                : 'Experiencing mild symptoms? Get instant AI OTC guidance.'}
                        </h2>
                        <p className="text-cyan-100/80 text-xs lg:text-sm leading-relaxed mb-5">
                            {isAr
                                ? 'اشرح ما تشعر به وسنقوم بترشيح الأدوية المناسبة لك فوراً.'
                                : 'Describe how you feel and receive safe over-the-counter recommendations and guidance.'}
                        </p>
                        <button
                            type="button"
                            onClick={() => setShowAi(true)}
                            className="bg-white text-slate-900 px-6 py-2.5 rounded-xl font-bold text-xs hover:bg-cyan-50 transition-colors inline-flex items-center gap-2 shadow-sm"
                        >
                            <span className="material-symbols-outlined text-base">auto_awesome</span>
                            {isAr ? 'ابدأ الدردشة الذكية' : 'Start Symptom Check'}
                        </button>
                    </div>
                    <div className="hidden lg:flex w-28 h-28 bg-white/10 backdrop-blur-md rounded-2xl border border-white/10 items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-5xl text-cyan-200/70">smart_toy</span>
                    </div>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800">
                <button
                    type="button"
                    onClick={() => setActiveTab('prescriptions')}
                    className={`pb-3 px-4 text-sm font-bold transition-colors relative ${
                        activeTab === 'prescriptions'
                            ? 'text-cyan-700 dark:text-cyan-400'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                >
                    {isAr ? 'الروشتات الطبية' : 'Prescriptions'} ({prescriptions.length})
                    {activeTab === 'prescriptions' && (
                        <div className="absolute bottom-0 inset-x-0 h-0.5 bg-cyan-600 rounded-full" />
                    )}
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className={`pb-3 px-4 text-sm font-bold transition-colors relative ${
                        activeTab === 'orders'
                            ? 'text-cyan-700 dark:text-cyan-400'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                >
                    {isAr ? 'طلبات التوصيل' : 'Delivery Orders'} ({orders.length})
                    {activeTab === 'orders' && (
                        <div className="absolute bottom-0 inset-x-0 h-0.5 bg-cyan-600 rounded-full" />
                    )}
                </button>
            </div>

            {loading ? (
                <div className="space-y-4">
                    {Array.from({ length: 3 }).map((_, i) => (
                        <Card key={i} className="flex items-center justify-between gap-4">
                            <Skeleton className="h-14 w-64 rounded-xl" />
                            <Skeleton className="h-10 w-40 rounded-xl" />
                        </Card>
                    ))}
                </div>
            ) : (
                <div className="space-y-4">
                    {activeTab === 'prescriptions' ? (
                        filteredPrescriptions.length === 0 ? (
                            <Card>
                                <EmptyState
                                    icon="medication"
                                    title={isAr ? 'لا توجد روشتات مطابقة للبحث' : 'No matching prescriptions'}
                                    description={
                                        isAr
                                            ? 'ستظهر وصفاتك الطبية هنا بمجرد إصدارها من طبيبك.'
                                            : 'Your prescriptions will appear here once issued by your physician.'
                                    }
                                />
                            </Card>
                        ) : (
                            filteredPrescriptions.map(presc => {
                                const activeOrder = hasActiveOrder(presc.id);
                                return (
                                    <Card
                                        key={presc.id}
                                        className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 hover:border-cyan-500/40 transition-all"
                                    >
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 bg-cyan-50 dark:bg-cyan-950/60 rounded-xl flex items-center justify-center text-cyan-700 dark:text-cyan-400 shrink-0">
                                                <span className="material-symbols-outlined text-2xl">medical_services</span>
                                            </div>
                                            <div>
                                                <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                                                    {isAr ? `روشتة من د. ${presc.doctorName}` : `Prescription by Dr. ${presc.doctorName}`}
                                                </h4>
                                                <p className="text-xs text-slate-500 font-semibold mt-0.5 tabular-nums">
                                                    {isAr ? `تاريخ الكشف: ${presc.date}` : `Visit Date: ${presc.date}`}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-2 flex-1">
                                            {(presc.meds || []).map((med, i) => (
                                                <div
                                                    key={i}
                                                    className="bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 px-3 py-1.5 rounded-xl flex items-center gap-2"
                                                >
                                                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{med.name}</span>
                                                    {med.dose && (
                                                        <span className="text-[11px] font-bold text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 px-2 py-0.5 rounded-md">
                                                            {med.dose}
                                                        </span>
                                                    )}
                                                </div>
                                            ))}
                                        </div>

                                        <div className="shrink-0 w-full lg:w-auto flex flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleRequestRefill(presc)}
                                                className="px-3.5 py-2.5 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 text-cyan-800 dark:text-cyan-300 font-bold text-xs flex items-center gap-1.5 transition-colors"
                                            >
                                                <span className="material-symbols-outlined text-base" aria-hidden="true">autorenew</span>
                                                <span>{isAr ? 'تجديد الروشتة' : 'Request Refill'}</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    generatePrescriptionPDF({
                                                        prescriptionId: presc.id,
                                                        patientName: userProfile?.fullName || 'Patient',
                                                        doctorName: presc.doctorName,
                                                        date: presc.date,
                                                        diagnosis: presc.doctorNotes || presc.diagnosis,
                                                        medications: presc.meds || [],
                                                        allergies: presc.allergies || userProfile?.allergies || '',
                                                    })
                                                }
                                                className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors"
                                            >
                                                <span className="material-symbols-outlined text-base" aria-hidden="true">qr_code_2</span>
                                                <span>PDF</span>
                                            </button>
                                            {activeOrder ? (
                                                <div className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 border border-emerald-200/70 dark:border-emerald-900/50">
                                                    <span className="material-symbols-outlined text-base">check_circle</span>
                                                    {isAr ? 'تم طلب التوصيل' : 'Delivery Requested'}
                                                </div>
                                            ) : (
                                                <Button
                                                    variant="primary"
                                                    size="sm"
                                                    icon="local_pharmacy"
                                                    onClick={() => handleOrderMeds(presc)}
                                                >
                                                    {isAr ? 'طلب توصيل للمنزل' : 'Order Delivery'}
                                                </Button>
                                            )}
                                        </div>
                                    </Card>
                                );
                            })
                        )
                    ) : filteredOrders.length === 0 ? (
                        <Card>
                            <EmptyState
                                icon="local_shipping"
                                title={isAr ? 'لا توجد طلبات توصيل مسجلة' : 'No delivery orders yet'}
                                description={
                                    isAr
                                        ? 'يمكنك طلب توصيل أدويتك من تبويب الروشتات الطبية.'
                                        : 'Request home delivery directly from any prescription in the Prescriptions tab.'
                                }
                            />
                        </Card>
                    ) : (
                        filteredOrders.map(order => {
                            const sc = getStatusConfig(order.status, isAr);
                            return (
                                <Card
                                    key={order.id}
                                    className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 hover:border-cyan-500/40 transition-all"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-center justify-center text-slate-500 shrink-0">
                                            <span className="material-symbols-outlined text-2xl">package_2</span>
                                        </div>
                                        <div>
                                            <h4 className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                                                {isAr ? `طلب #${order.id.slice(-6).toUpperCase()}` : `Order #${order.id.slice(-6).toUpperCase()}`}
                                            </h4>
                                            <p className="text-xs text-slate-500 font-semibold mt-0.5 tabular-nums">
                                                {isAr ? `تاريخ الطلب: ${order.date}` : `Ordered: ${order.date}`}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex-1 text-sm">
                                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                            {isAr ? 'العنوان والهاتف' : 'Delivery Details'}
                                        </p>
                                        <p className="font-semibold text-slate-700 dark:text-slate-300">{order.address}</p>
                                        <p className="text-xs font-semibold text-slate-500 mt-0.5 tabular-nums">{order.phone}</p>
                                    </div>

                                    <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
                                        <div className={`px-3.5 py-1.5 rounded-full border text-xs font-bold flex items-center gap-1.5 ${sc.color}`}>
                                            <span className="material-symbols-outlined text-base">{sc.icon}</span>
                                            {sc.label}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setViewingOrder(order)}
                                            className="text-xs font-bold text-cyan-700 dark:text-cyan-400 hover:underline"
                                        >
                                            {isAr
                                                ? `عرض محتويات الطلب (${order.medications?.length || 0})`
                                                : `View Items (${order.medications?.length || 0})`}
                                        </button>
                                    </div>
                                </Card>
                            );
                        })
                    )}
                </div>
            )}

            {/* Order Meds Details Modal */}
            <Modal
                isOpen={!!viewingOrder}
                onClose={() => setViewingOrder(null)}
                title={isAr ? 'محتويات الطلب' : 'Order Items'}
                maxWidth="max-w-md"
            >
                <div className="space-y-4">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                        {isAr ? 'الأدوية المطلوبة:' : 'Requested Medications:'}
                    </p>
                    <div className="space-y-2.5">
                        {viewingOrder?.medications?.map((med, i) => (
                            <div
                                key={i}
                                className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800 flex justify-between items-center gap-3"
                            >
                                <div>
                                    <p className="font-bold text-slate-900 dark:text-white text-sm">{med.name}</p>
                                    <p className="text-xs text-slate-500">{med.freq}</p>
                                </div>
                                <span className="text-xs font-bold text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 px-2.5 py-1 rounded-lg">
                                    {med.dose}
                                </span>
                            </div>
                        ))}
                    </div>
                    <Button variant="primary" className="w-full mt-2" onClick={() => setViewingOrder(null)}>
                        {isAr ? 'إغلاق' : 'Close'}
                    </Button>
                </div>
            </Modal>

            {/* Order Modal */}
            {orderModal && createPortal(
                <div
                    className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[9999] flex items-start justify-center overflow-y-auto py-8 px-4"
                    onClick={() => setOrderModal(false)}
                >
                    <div
                        className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                            <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                                {isAr ? 'طلب توصيل منزلي' : 'Home Delivery Order'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setOrderModal(false)}
                                className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-cyan-700 hover:text-white flex items-center justify-center transition-colors"
                            >
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        </div>

                        <div className="p-6 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800">
                            <p className="text-xs font-bold text-slate-400 mb-3 uppercase tracking-wider">
                                {isAr ? 'الأدوية في هذا الطلب:' : 'Medications in this order:'}
                            </p>
                            <div className="space-y-2">
                                {selectedPresc?.meds?.map((med, i) => (
                                    <div
                                        key={i}
                                        className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200/70 dark:border-slate-800 flex justify-between items-center"
                                    >
                                        <span className="font-bold text-slate-900 dark:text-white text-sm">{med.name}</span>
                                        <span className="text-xs font-bold text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 px-2.5 py-0.5 rounded-lg">
                                            {med.dose}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <form onSubmit={submitOrder} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    {isAr ? 'عنوان التوصيل التفصيلي' : 'Delivery Address'}
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={orderAddress}
                                    onChange={e => setOrderAddress(e.target.value)}
                                    placeholder={isAr ? 'مثال: المنصورة، المشاية السفلية، الدور الخامس' : 'e.g., 14 Nile Corniche, Apt 5'}
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 text-sm font-semibold text-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 outline-none transition-all"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                    {isAr ? 'رقم الهاتف للتواصل' : 'Contact Phone'}
                                </label>
                                <input
                                    type="tel"
                                    required
                                    value={orderPhone}
                                    onChange={e => setOrderPhone(e.target.value)}
                                    placeholder="010XXXXXXXX"
                                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 text-sm font-semibold text-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 outline-none transition-all tabular-nums"
                                />
                            </div>

                            <Button
                                type="submit"
                                variant="primary"
                                size="lg"
                                loading={submitting}
                                icon="local_shipping"
                                className="w-full mt-2"
                            >
                                {isAr ? 'إتمام طلب التوصيل' : 'Confirm Delivery Order'}
                            </Button>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* AI Assistant Modal */}
            <Modal
                isOpen={showAi}
                onClose={() => setShowAi(false)}
                title={isAr ? 'معلومات الأعراض الإرشادية (AI)' : 'General Wellness & Symptom Info'}
                maxWidth="max-w-2xl"
            >
                <div className="space-y-5">
                    <AIDraftBanner variant="patient" />
                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200/70 dark:border-slate-800">
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                            {isAr ? 'بماذا تشعر الآن؟ (اشرح الأعراض بالتفصيل)' : 'How are you feeling? (Describe your symptoms)'}
                        </label>
                        <form onSubmit={handleAiAnalyze} className="space-y-3">
                            <textarea
                                value={aiQuery}
                                onChange={(e) => setAiQuery(e.target.value)}
                                placeholder={
                                    isAr
                                        ? 'مثال: أشعر بصداع شديد مع ارتفاع في درجة الحرارة منذ الأمس...'
                                        : 'e.g., Mild headache and low-grade fever since last night...'
                                }
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 text-sm font-medium text-slate-800 dark:text-white min-h-[120px] focus:border-cyan-600 outline-none transition-all resize-none"
                            />
                            <div className="flex justify-end">
                                <Button
                                    type="submit"
                                    variant="primary"
                                    size="sm"
                                    loading={aiLoading}
                                    disabled={!aiQuery.trim()}
                                    icon="send"
                                >
                                    {isAr ? 'تحليل الأعراض' : 'Analyze Symptoms'}
                                </Button>
                            </div>
                        </form>
                    </div>

                    {aiResult && aiResult._error === 'rate_limit' && (
                        <div className="bg-amber-50 dark:bg-amber-950/40 p-6 rounded-xl border border-amber-200 dark:border-amber-800 text-center">
                            <span className="material-symbols-outlined text-3xl text-amber-600 mb-2">hourglass_empty</span>
                            <h4 className="font-bold text-amber-900 dark:text-amber-300 mb-1">
                                {isAr ? 'عذراً، ضغط كبير على المساعد' : 'Assistant is temporarily busy'}
                            </h4>
                            <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                                {isAr
                                    ? 'يرجى الانتظار لمدة دقيقة واحدة ثم المحاولة مرة أخرى.'
                                    : 'Rate limit reached. Please wait a minute and try again.'}
                            </p>
                        </div>
                    )}

                    {aiResult && !aiResult._error && (
                        <div className="space-y-4">
                            <div className="bg-emerald-50 dark:bg-emerald-950/30 p-4 rounded-xl border border-emerald-200/70 dark:border-emerald-900/50">
                                <h4 className="font-bold text-emerald-800 dark:text-emerald-400 text-xs uppercase tracking-wider mb-1">
                                    {isAr ? 'تحليل المساعد:' : 'AI Assessment:'}
                                </h4>
                                <p className="text-sm text-emerald-900 dark:text-emerald-200 leading-relaxed">{aiResult.analysis}</p>
                            </div>

                            {aiResult.recommendations?.length > 0 && (
                                <div className="space-y-2.5">
                                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                                        {isAr ? 'الأدوية المقترحة' : 'Suggested OTC Options'}
                                    </h4>
                                    {aiResult.recommendations.map((rec, i) => (
                                        <div
                                            key={i}
                                            className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-4"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-cyan-50 dark:bg-cyan-950/60 rounded-xl flex items-center justify-center text-cyan-600 shrink-0">
                                                    <span className="material-symbols-outlined">medication</span>
                                                </div>
                                                <div>
                                                    <p className="font-bold text-slate-900 dark:text-white text-sm">{rec.name}</p>
                                                    <p className="text-[11px] font-bold text-cyan-600 uppercase">{rec.type}</p>
                                                </div>
                                            </div>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">{rec.reason}</p>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {aiResult.advice && (
                                <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-xl border border-amber-200/70 dark:border-amber-900/50">
                                    <div className="flex items-center gap-2 mb-1 text-amber-800 dark:text-amber-400">
                                        <span className="material-symbols-outlined text-lg">lightbulb</span>
                                        <h4 className="font-bold text-xs uppercase tracking-wider">
                                            {isAr ? 'نصيحة طبية هامة' : 'Clinical Advice'}
                                        </h4>
                                    </div>
                                    <p className="text-sm text-amber-900 dark:text-amber-200 leading-relaxed">{aiResult.advice}</p>
                                </div>
                            )}

                            <p className="text-[11px] text-slate-400 text-center italic">
                                {isAr
                                    ? '* هذه المعلومات مقدمة للاسترشاد فقط. يرجى دائماً استشارة الطبيب قبل تناول أي دواء.'
                                    : '* For informational purposes only. Always consult a licensed physician before taking medication.'}
                            </p>
                        </div>
                    )}
                </div>
            </Modal>
        </div>
    );
}
