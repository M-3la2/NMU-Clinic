import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, onValue, push, set } from 'firebase/database';
import { useAuth } from '../../contexts/AuthContext';
import { createPortal } from 'react-dom';
import Modal from '../../components/Modal';
import { getSymptomRecommendations } from '../../services/ai_service';
import { generatePrescriptionPDF } from '../../utils/pdfGenerator';
import toast from 'react-hot-toast';

const getStatusLabel = (status) => {
    switch (status) {
        case 'pending': return { label: 'قيد الانتظار', color: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/50', icon: 'schedule' };
        case 'processing': return { label: 'جاري التجهيز', color: 'bg-cyan-50 dark:bg-cyan-900/20 text-cyan-700 dark:text-cyan-400 border-cyan-100 dark:border-cyan-900/50', icon: 'inventory_2' };
        case 'approved': return { label: 'تم القبول', color: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/50', icon: 'check_circle' };
        case 'delivering': return { label: 'جاري التوصيل', color: 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/50', icon: 'local_shipping' };
        case 'delivered': return { label: 'تم التسليم', color: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/50', icon: 'task_alt' };
        case 'cancelled': return { label: 'ملغي', color: 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/50', icon: 'cancel' };
        default: return { label: 'غير معروف', color: 'bg-slate-50 text-slate-400 border-slate-100', icon: 'help' };
    }
};

export default function PatientPharmacy() {
    const { currentUser, userProfile } = useAuth();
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
        setOrderAddress(userProfile.address || '');
        setOrderPhone(userProfile.phone || '');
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
                    title: 'طلب إعادة صرف روشتة (Refill)',
                    message: `طلب المريض ${userProfile?.fullName} تجديد الروشتة السابقة.`,
                    date: new Date().toISOString(),
                    isRead: false,
                    type: 'refill_request',
                });
            }
            toast.success('تم إرسال طلب تجديد الروشتة للطبيب بنجاح');
        } catch (err) {
            console.error(err);
            toast.error('تعذر إرسال طلب التجديد');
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
                prescriptionId: selectedPresc.id
            });
            
            // Notification for pharmacy/admin could be added here
            setOrderModal(false);
            setActiveTab('orders');
        } catch (error) {
            console.error(error);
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
        p.doctorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.meds.some(m => m.name.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const filteredOrders = orders.filter(o => 
        o.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.medications.some(m => m.name.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const hasActiveOrder = (prescId) => orders.some(o => o.prescriptionId === prescId && o.status !== 'cancelled');

    return (
        <div className="space-y-8 pb-10">
            {/* Header with Search */}
            <div className="flex flex-col lg:flex-row-reverse justify-between items-start lg:items-center gap-6">
                <div className="text-right">
                    <h1 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight">الصيدلية الذكية</h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-2 font-medium">وصفاتك الطبية وطلبات التوصيل في مكان واحد.</p>
                </div>
                
                <div className="w-full lg:w-96 relative group">
                    <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-600 group-focus-within:text-cyan-600 transition-colors">search</span>
                    <input 
                        type="text"
                        placeholder="ابحث عن دواء أو طبيب..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 border-2 border-slate-50 dark:border-slate-800 rounded-2xl py-4 pr-12 pl-12 text-right font-bold text-slate-800 dark:text-white focus:border-cyan-600/20 focus:bg-white dark:focus:bg-slate-900 outline-none transition-all shadow-sm"
                    />
                    {searchQuery && (
                        <button 
                            onClick={() => setSearchQuery('')}
                            className="absolute left-4 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 hover:bg-cyan-50 dark:hover:bg-rose-900/30 hover:text-cyan-600 transition-all"
                        >
                            <span className="material-symbols-outlined text-sm">close</span>
                        </button>
                    )}
                </div>
            </div>

            {/* AI Assistant Banner - Optimized Size */}
            <div className="relative overflow-hidden bg-gradient-to-l from-cyan-800 to-cyan-950 dark:from-cyan-800 dark:to-cyan-950 p-6 lg:p-8 rounded-2xl text-white shadow-xl">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -z-0 translate-x-1/2 -translate-y-1/2"></div>
                <div className="relative z-10 flex flex-col lg:flex-row-reverse justify-between items-center gap-6">
                    <div className="text-right lg:max-w-xl">
                        <div className="flex items-center gap-2 justify-end mb-3">
                            <span className="px-2.5 py-1 bg-white/10 rounded-full text-[9px] font-black uppercase tracking-widest border border-white/10">مساعد الذكاء الاصطناعي</span>
                            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse"></span>
                        </div>
                        <h2 className="text-xl lg:text-2xl font-black mb-2 leading-tight">هل تشعر ببعض الأعراض؟ دع المساعد الذكي يساعدك.</h2>
                        <p className="text-white/60 font-medium text-xs lg:text-sm leading-relaxed mb-6">اشرح ما تشعر به وسنقوم بترشيح الأدوية المناسبة لك فوراً.</p>
                        <button 
                            onClick={() => setShowAi(true)}
                            className="bg-white text-slate-900 px-8 py-3 rounded-xl font-black text-[11px] hover:bg-slate-100 transition-all flex items-center gap-2 shadow-lg active:scale-95"
                        >
                            <span className="material-symbols-outlined text-sm">auto_awesome</span>
                            ابدأ الدردشة الذكية
                        </button>
                    </div>
                    <div className="hidden lg:flex w-32 h-32 lg:w-40 lg:h-40 bg-white/10 backdrop-blur-md rounded-2xl border border-white/10 items-center justify-center animate-float">
                        <span className="material-symbols-outlined text-5xl lg:text-6xl text-white/40">smart_toy</span>
                    </div>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-row-reverse gap-4 border-b border-slate-100 dark:border-slate-800 pb-2">
                <button 
                    onClick={() => setActiveTab('prescriptions')}
                    className={`pb-4 px-6 text-sm font-black transition-all relative ${activeTab === 'prescriptions' ? 'text-cyan-700' : 'text-slate-400 dark:text-slate-600 hover:text-slate-600 dark:hover:text-slate-400'}`}
                >
                    الروشتات الطبية
                    {activeTab === 'prescriptions' && <div className="absolute bottom-0 right-0 left-0 h-1 bg-cyan-700 rounded-full"></div>}
                </button>
                <button 
                    onClick={() => setActiveTab('orders')}
                    className={`pb-4 px-6 text-sm font-black transition-all relative ${activeTab === 'orders' ? 'text-cyan-700' : 'text-slate-400 dark:text-slate-600 hover:text-slate-600 dark:hover:text-slate-400'}`}
                >
                    طلبات التوصيل
                    {activeTab === 'orders' && <div className="absolute bottom-0 right-0 left-0 h-1 bg-cyan-700 rounded-full"></div>}
                </button>
            </div>

            {loading ? (
                <div className="py-20 text-center">
                    <div className="w-12 h-12 border-4 border-cyan-200/70 dark:border-cyan-800/30 border-t-cyan-700 rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="font-bold text-slate-400 dark:text-slate-500">جاري تحميل البيانات...</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {activeTab === 'prescriptions' ? (
                        filteredPrescriptions.length === 0 ? (
                            <div className="py-20 text-center bg-white dark:bg-slate-900 rounded-2xl border-2 border-dashed border-slate-100 dark:border-slate-800">
                                <span className="material-symbols-outlined text-6xl text-slate-200 dark:text-slate-700 mb-4">medication</span>
                                <p className="text-slate-400 dark:text-slate-500 font-bold">لا توجد روشتات مطابقة للبحث</p>
                            </div>
                        ) : (
                            filteredPrescriptions.map(presc => {
                                const activeOrder = hasActiveOrder(presc.id);
                                return (
                                    <div key={presc.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-6 flex flex-col md:flex-row-reverse justify-between items-center gap-8 hover:shadow-xl dark:hover:shadow-rose-900/5 transition-all group">
                                        <div className="flex flex-row-reverse items-center gap-6 flex-1 text-right">
                                            <div className="w-16 h-16 bg-cyan-50 dark:bg-cyan-950/50 rounded-xl flex items-center justify-center text-cyan-700 dark:text-cyan-400 shrink-0 group-hover:scale-110 transition-transform">
                                                <span className="material-symbols-outlined text-3xl">medical_services</span>
                                            </div>
                                            <div>
                                                <h4 className="text-lg font-black text-slate-800 dark:text-white">روشتة من د. {presc.doctorName}</h4>
                                                <p className="text-xs text-slate-400 dark:text-slate-500 font-bold mt-1">تاريخ الكشف: {presc.date}</p>
                                            </div>
                                        </div>

                                        <div className="flex-1 w-full md:w-auto">
                                            <div className="flex flex-wrap justify-end gap-2">
                                                {presc.meds.map((med, i) => (
                                                    <div key={i} className="bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-4 py-2 rounded-xl flex items-center gap-3">
                                                        <span className="text-[10px] font-black text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-md">{med.dose}</span>
                                                        <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{med.name}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="shrink-0 w-full md:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleRequestRefill(presc)}
                                                className="px-4 py-3.5 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 text-cyan-800 dark:text-cyan-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                                            >
                                                <span className="material-symbols-outlined text-base" aria-hidden="true">autorenew</span>
                                                <span>تجديد الروشتة</span>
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
                                                className="px-4 py-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                                            >
                                                <span className="material-symbols-outlined text-base" aria-hidden="true">qr_code_2</span>
                                                <span>PDF</span>
                                            </button>
                                            {activeOrder ? (
                                                <div className="bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 px-5 py-3.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border border-emerald-100 dark:border-emerald-900/30">
                                                    <span className="material-symbols-outlined text-sm text-emerald-500">check_circle</span>
                                                    تم طلب التوصيل بالفعل
                                                </div>
                                            ) : (
                                                <button 
                                                    onClick={() => handleOrderMeds(presc)}
                                                    className="w-full md:w-auto bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white px-6 py-3.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 active:scale-95"
                                                >
                                                    <span className="material-symbols-outlined text-base">local_pharmacy</span>
                                                    طلب توصيل للمنزل
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        )
                    ) : (
                        filteredOrders.length === 0 ? (
                            <div className="py-20 text-center bg-white dark:bg-slate-900 rounded-2xl border-2 border-dashed border-slate-100 dark:border-slate-800">
                                <span className="material-symbols-outlined text-6xl text-slate-200 dark:text-slate-700 mb-4">local_shipping</span>
                                <p className="text-slate-400 dark:text-slate-500 font-bold">لا توجد طلبات توصيل مسجلة</p>
                            </div>
                        ) : (
                            filteredOrders.map(order => {
                                const sc = getStatusLabel(order.status);
                                return (
                                    <div key={order.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-6 flex flex-col md:flex-row-reverse justify-between items-center gap-8 hover:border-cyan-200/70 dark:hover:border-rose-900 transition-all shadow-sm">
                                        <div className="flex flex-row-reverse items-center gap-6 flex-1 text-right">
                                            <div className="w-16 h-16 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center text-slate-400 dark:text-slate-500 shrink-0">
                                                <span className="material-symbols-outlined text-3xl">package_2</span>
                                            </div>
                                            <div>
                                                <h4 className="text-lg font-black text-slate-800 dark:text-white">طلب #{order.id.slice(-6).toUpperCase()}</h4>
                                                <p className="text-xs text-slate-400 dark:text-slate-500 font-bold mt-1">تاريخ الطلب: {order.date}</p>
                                            </div>
                                        </div>

                                        <div className="flex-1 w-full md:w-auto text-right">
                                            <p className="text-xs font-black text-slate-400 dark:text-slate-500 mb-2 uppercase tracking-widest">العنوان والهاتف</p>
                                            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">📍 {order.address}</p>
                                            <p className="text-sm font-bold text-slate-500 dark:text-slate-400 mt-1">📱 {order.phone}</p>
                                        </div>

                                        <div className="shrink-0 w-full md:w-auto flex flex-col items-center md:items-end gap-3">
                                            <div className={`px-5 py-2 rounded-full border text-xs font-black flex items-center gap-2 ${sc.color}`}>
                                                <span className="material-symbols-outlined text-base">{sc.icon}</span>
                                                {sc.label}
                                            </div>
                                            <button 
                                                onClick={() => setViewingOrder(order)}
                                                className="text-[10px] font-black text-cyan-600 hover:bg-cyan-50 dark:hover:bg-rose-900/20 px-3 py-1 rounded-lg transition-all"
                                            >
                                                عرض محتويات الطلب ({order.medications.length})
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        )
                    )}
                </div>
            )}

            {/* Order Meds Details Modal */}
            <Modal isOpen={!!viewingOrder} onClose={() => setViewingOrder(null)} title="محتويات الطلب" maxWidth="max-w-md">
                <div className="space-y-4 text-right">
                    <p className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest pr-2">الأدوية المطلوبة:</p>
                    <div className="space-y-3">
                        {viewingOrder?.medications.map((med, i) => (
                            <div key={i} className="bg-slate-50 dark:bg-slate-800/50 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 flex justify-between items-center flex-row-reverse">
                                <div className="text-right">
                                    <p className="font-black text-slate-800 dark:text-white">{med.name}</p>
                                    <p className="text-[10px] font-bold text-slate-400">{med.freq}</p>
                                </div>
                                <span className="text-xs font-black text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-3 py-1 rounded-lg">
                                    {med.dose}
                                </span>
                            </div>
                        ))}
                    </div>
                    <div className="pt-4 mt-6 border-t border-slate-100 dark:border-slate-800">
                        <button 
                            onClick={() => setViewingOrder(null)}
                            className="w-full py-4 bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white rounded-xl font-black text-sm active:scale-95 transition-all"
                        >
                            إغلاق
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Order Modal (Portal) */}
            {orderModal && createPortal(
                <div className="fixed inset-0 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md z-[9999] flex items-start justify-center overflow-y-auto py-8 px-4" onClick={() => setOrderModal(false)}>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg shadow-2xl animate-scale-in text-right relative border border-white dark:border-slate-800" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center flex-row-reverse">
                            <h3 className="text-2xl font-black text-slate-800 dark:text-white">طلب توصيل منزلي</h3>
                            <button onClick={() => setOrderModal(false)} className="w-12 h-12 rounded-2xl bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center hover:bg-cyan-50 dark:hover:bg-rose-900/30 hover:text-cyan-600 transition-all border border-slate-100 dark:border-slate-700">
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        </div>

                        <div className="p-8 bg-slate-50/50 dark:bg-slate-800/30">
                            <p className="text-xs font-black text-slate-400 dark:text-slate-500 mb-4 uppercase tracking-widest">الأدوية في هذا الطلب:</p>
                            <div className="space-y-3">
                                {selectedPresc?.meds.map((med, i) => (
                                    <div key={i} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 flex justify-between items-center flex-row-reverse">
                                        <span className="font-black text-slate-800 dark:text-white">{med.name}</span>
                                        <span className="text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-3 py-1 rounded-lg border border-blue-100 dark:border-blue-900/50">{med.dose}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <form onSubmit={submitOrder} className="p-8 space-y-6">
                            <div>
                                <label className="block text-sm font-black text-slate-700 dark:text-slate-300 mb-3 pr-2">عنوان التوصيل التفصيلي</label>
                                <input 
                                    type="text"
                                    required
                                    value={orderAddress}
                                    onChange={e => setOrderAddress(e.target.value)}
                                    placeholder="مثال: المنصورة، المشاية السفلية، برج الصفوة الدور الخامس"
                                    className="w-full bg-slate-50 dark:bg-slate-800 border-2 border-transparent dark:border-slate-700 rounded-2xl py-5 px-6 text-right font-bold text-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600/20 outline-none transition-all"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-black text-slate-700 dark:text-slate-300 mb-3 pr-2">رقم الهاتف للتواصل</label>
                                <input 
                                    type="tel"
                                    required
                                    value={orderPhone}
                                    onChange={e => setOrderPhone(e.target.value)}
                                    placeholder="010XXXXXXXX"
                                    className="w-full bg-slate-50 dark:bg-slate-800 border-2 border-transparent dark:border-slate-700 rounded-2xl py-5 px-6 text-right font-bold text-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600/20 outline-none transition-all"
                                />
                            </div>

                            <button 
                                type="submit"
                                disabled={submitting}
                                className="w-full bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white py-5 rounded-xl font-black text-lg hover:bg-cyan-700 dark:hover:bg-cyan-600 transition-all flex items-center justify-center gap-3 shadow-xl dark:shadow-none active:scale-95 disabled:opacity-50"
                            >
                                {submitting ? (
                                    <><span className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></span> جاري الإرسال...</>
                                ) : (
                                    <><span className="material-symbols-outlined">local_shipping</span> إتمام طلب التوصيل</>
                                )}
                            </button>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* AI Assistant Modal */}
            <Modal isOpen={showAi} onClose={() => setShowAi(false)} title="المساعد الطبي الذكي 🤖" maxWidth="max-w-2xl">
                <div className="space-y-8 text-right">
                    <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-800">
                        <label className="block text-sm font-black text-slate-700 dark:text-slate-300 mb-4 pr-2">بماذا تشعر الآن؟ (اشرح الأعراض بالتفصيل)</label>
                        <form onSubmit={handleAiAnalyze} className="relative">
                            <textarea 
                                value={aiQuery}
                                onChange={(e) => setAiQuery(e.target.value)}
                                placeholder="مثال: أشعر بصداع شديد مع ارتفاع في درجة الحرارة منذ الأمس..."
                                className="w-full bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 rounded-2xl p-6 text-right font-bold text-slate-800 dark:text-white min-h-[150px] focus:border-cyan-600/30 outline-none transition-all resize-none"
                            ></textarea>
                            <button 
                                type="submit"
                                disabled={aiLoading || !aiQuery.trim()}
                                className="absolute bottom-4 left-4 bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white px-6 py-3 rounded-xl font-black text-xs hover:bg-cyan-700 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
                            >
                                {aiLoading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span> : <><span className="material-symbols-outlined text-sm">send</span> تحليل الأعراض</>}
                            </button>
                        </form>
                    </div>

                    {aiResult && aiResult._error === 'rate_limit' && (
                        <div className="bg-cyan-50 dark:bg-cyan-950/50 p-8 rounded-2xl border border-cyan-200/70 dark:border-cyan-800/60 text-center animate-shake">
                            <span className="material-symbols-outlined text-4xl text-cyan-600 mb-4">hourglass_empty</span>
                            <h4 className="font-black text-rose-800 dark:text-cyan-400 mb-2">عذراً، ضغط كبير على المساعد</h4>
                            <p className="text-sm font-bold text-cyan-700 dark:text-cyan-600">لقد تجاوزنا عدد الطلبات المسموح بها حالياً. يرجى الانتظار لمدة دقيقة واحدة ثم المحاولة مرة أخرى.</p>
                        </div>
                    )}

                    {aiResult && !aiResult._error && (
                        <div className="space-y-6 animate-fade-in">
                            <div className="bg-emerald-50 dark:bg-emerald-900/20 p-6 rounded-2xl border border-emerald-100 dark:border-emerald-800/50">
                                <h4 className="font-black text-emerald-800 dark:text-emerald-400 mb-2">تحليل المساعد:</h4>
                                <p className="text-sm font-medium text-emerald-700/80 dark:text-emerald-400/80 leading-relaxed">{aiResult.analysis}</p>
                            </div>

                            <div className="space-y-4">
                                <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest pr-2">الأدوية المقترحة</h4>
                                <div className="grid grid-cols-1 gap-4">
                                    {aiResult.recommendations?.map((rec, i) => (
                                        <div key={i} className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 flex flex-row-reverse items-center justify-between gap-6 hover:shadow-md transition-all">
                                            <div className="flex flex-row-reverse items-center gap-4 text-right">
                                                <div className="w-12 h-12 bg-cyan-50 dark:bg-cyan-950/50 rounded-xl flex items-center justify-center text-cyan-600 shrink-0">
                                                    <span className="material-symbols-outlined">medication</span>
                                                </div>
                                                <div>
                                                    <p className="font-black text-slate-800 dark:text-white">{rec.name}</p>
                                                    <p className="text-[10px] font-black text-cyan-600 uppercase tracking-widest">{rec.type}</p>
                                                </div>
                                            </div>
                                            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 max-w-[200px] text-right">{rec.reason}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="bg-amber-50 dark:bg-amber-900/20 p-6 rounded-2xl border border-amber-100 dark:border-amber-800/50">
                                <div className="flex items-center gap-2 justify-end mb-2 text-amber-700 dark:text-amber-400">
                                    <h4 className="font-black">نصيحة طبية هامة</h4>
                                    <span className="material-symbols-outlined text-lg">lightbulb</span>
                                </div>
                                <p className="text-sm font-medium text-amber-700/80 dark:text-amber-400/80 leading-relaxed">{aiResult.advice}</p>
                            </div>

                            <p className="text-[10px] text-slate-400 text-center font-bold italic p-4">
                                * هذه المعلومات مقدمة للاسترشاد فقط. يرجى دائماً استشارة الطبيب قبل تناول أي دواء.
                            </p>
                        </div>
                    )}
                </div>
            </Modal>
        </div>
    );
}
