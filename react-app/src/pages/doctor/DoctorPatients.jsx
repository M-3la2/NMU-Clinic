import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, get, push } from 'firebase/database';
import ViewPatientModal from '../../components/ViewPatientModal';
import Modal from '../../components/Modal';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

export default function DoctorPatients() {
    const { currentUser, userProfile } = useAuth();
    const [patients, setPatients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [viewModal, setViewModal] = useState({ isOpen: false, data: null });
    const [bookModal, setBookModal] = useState({ isOpen: false, data: null });
    const [bookingForm, setBookingForm] = useState({ date: '', time: '', type: 'كشف عام' });
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        const fetchPatients = async () => {
            try {
                const usersSnap = await get(ref(db, 'users'));
                const results = [];
                if (usersSnap.exists()) {
                    usersSnap.forEach(u => {
                        const data = u.val();
                        if (data.role === 'patient') {
                            results.push({ id: u.key, ...data });
                        }
                    });
                }
                setPatients(results);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchPatients();
    }, []);

    const handleBookAppointment = async (e) => {
        e.preventDefault();
        if (!bookingForm.date || !bookingForm.time) return;
        
        setActionLoading(true);
        try {
            const apptData = {
                patientId: bookModal.data.id,
                patientName: bookModal.data.fullName,
                doctorId: currentUser.uid,
                doctorName: userProfile.fullName,
                date: bookingForm.date,
                time: bookingForm.time,
                type: bookingForm.type,
                status: 'pending',
                createdAt: new Date().toISOString()
            };
            await push(ref(db, 'appointments'), apptData);
            
            // Push Notification to the patient
            await push(ref(db, 'notifications'), {
                userId: bookModal.data.id,
                title: 'موعد جديد',
                message: `تم حجز موعد لك مع د. ${userProfile.fullName} بتاريخ ${bookingForm.date} الساعة ${bookingForm.time}`,
                date: new Date().toISOString(),
                isRead: false,
                type: 'appointment'
            });

            // Push Notification to the doctor
            await push(ref(db, 'notifications'), {
                userId: currentUser.uid,
                title: 'موعد جديد محجوز',
                message: `تم حجز موعد للمريض ${bookModal.data.fullName} بتاريخ ${bookingForm.date} الساعة ${bookingForm.time}`,
                date: new Date().toISOString(),
                isRead: false,
                type: 'appointment'
            });

            toast.success('تم حجز الموعد بنجاح');
            setBookModal({ isOpen: false, data: null });
            setBookingForm({ date: '', time: '', type: 'كشف عام' });
        } catch (err) {
            console.error(err);
            toast.error('حدث خطأ أثناء حجز الموعد');
        } finally {
            setActionLoading(false);
        }
    };

    const filteredPatients = patients.filter(p => 
        p.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) || 
        p.phone?.includes(searchTerm)
    );

    return (
        <div className="space-y-10 pb-10 text-right">
            <div className="flex flex-col md:flex-row-reverse justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">سجل المرضى</h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-1 font-medium">قاعدة بيانات شاملة لكافة المرضى المسجلين في العيادة.</p>
                </div>
                <div className="relative w-full md:w-96 group">
                    <span className="material-symbols-outlined absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-cyan-600 transition-colors">search</span>
                    <input 
                        type="text" 
                        placeholder="ابحث باسم المريض أو رقم الهاتف..." 
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 pr-14 pl-6 py-4 rounded-xl focus:ring-4 focus:ring-rose-500/10 focus:border-cyan-600 transition-all outline-none font-bold text-slate-700 dark:text-white text-right shadow-sm"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {loading ? (
                    <div className="col-span-full py-20 text-center">
                        <div className="w-12 h-12 border-4 border-cyan-200/70 dark:border-cyan-800/30 border-t-cyan-700 rounded-full animate-spin mx-auto mb-4"></div>
                        <p className="font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest text-xs">جاري مزامنة السجلات...</p>
                    </div>
                ) : filteredPatients.length === 0 ? (
                    <div className="col-span-full py-20 bg-white dark:bg-slate-900 rounded-2xl border-2 border-dashed border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center text-slate-300 dark:text-slate-700">
                        <span className="material-symbols-outlined text-6xl mb-4 opacity-20">person_off</span>
                        <p className="font-black text-xl">لا توجد سجلات مطابقة للبحث</p>
                    </div>
                ) : filteredPatients.map(patient => (
                    <div key={patient.id} className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all group relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-600/5 rounded-full blur-2xl -z-10 translate-x-1/2 -translate-y-1/2"></div>
                        
                        <div className="flex flex-row-reverse items-center gap-5 mb-8">
                            <div className="relative">
                                <img 
                                    src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${patient.fullName}&backgroundColor=fff1f2`} 
                                    className="w-16 h-16 rounded-2xl shadow-inner bg-cyan-50 dark:bg-cyan-950/50 border-2 border-white dark:border-slate-800"
                                    alt="Patient"
                                />
                                <span className="absolute -bottom-1 -left-1 w-5 h-5 bg-white dark:bg-slate-900 rounded-lg flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                                    <span className="material-symbols-outlined text-[10px] text-cyan-600 font-black">verified</span>
                                </span>
                            </div>
                            <div className="text-right flex-1">
                                <h4 className="text-xl font-black text-slate-800 dark:text-white leading-tight mb-1">{patient.fullName}</h4>
                                <p className="text-[10px] font-black text-cyan-600 dark:text-cyan-400 uppercase tracking-[0.2em]">Patient ID: {patient.id.slice(-6)}</p>
                            </div>
                        </div>
                        
                        <div className="space-y-4 mb-8">
                            <div className="flex justify-between items-center flex-row-reverse bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100/50 dark:border-slate-700/50">
                                <div className="flex items-center gap-3">
                                    <span className="text-xs font-black text-slate-600 dark:text-slate-300">{patient.phone || 'غير مسجل'}</span>
                                    <div className="w-8 h-8 bg-white dark:bg-slate-900 rounded-xl flex items-center justify-center text-slate-400 shadow-sm">
                                        <span className="material-symbols-outlined text-sm">call</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="text-xs font-black text-slate-600 dark:text-slate-300">{patient.birthDate || '--/--/----'}</span>
                                    <div className="w-8 h-8 bg-white dark:bg-slate-900 rounded-xl flex items-center justify-center text-slate-400 shadow-sm">
                                        <span className="material-symbols-outlined text-sm">calendar_today</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <button 
                                onClick={() => setViewModal({ isOpen: true, data: patient })}
                                className="bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white py-4 rounded-2xl text-xs font-black hover:bg-cyan-700 dark:hover:bg-cyan-600 transition-all shadow-lg dark:shadow-none active:scale-95"
                            >
                                عرض الملف الكامل
                            </button>
                            <button 
                                onClick={() => setBookModal({ isOpen: true, data: patient })}
                                className="bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 py-4 rounded-2xl text-xs font-black hover:bg-cyan-700 hover:text-white dark:hover:bg-cyan-700 transition-all active:scale-95 border border-cyan-200/70 dark:border-cyan-800/30"
                            >
                                حجز موعد جديد
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {/* Modals */}
            <ViewPatientModal 
                isOpen={viewModal.isOpen} 
                patient={viewModal.data} 
                onClose={() => setViewModal({ isOpen: false, data: null })} 
            />

            <Modal
                isOpen={bookModal.isOpen}
                onClose={() => setBookModal({ isOpen: false, data: null })}
                title={`حجز موعد لـ ${bookModal.data?.fullName}`}
                maxWidth="max-w-md"
            >
                <form onSubmit={handleBookAppointment} className="space-y-6 text-right p-2">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest pr-2">تاريخ الموعد</label>
                        <input 
                            type="date" 
                            required 
                            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-5 py-4 rounded-2xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 transition-all font-bold text-slate-800 dark:text-white"
                            value={bookingForm.date}
                            onChange={e => setBookingForm({...bookingForm, date: e.target.value})}
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest pr-2">وقت الموعد</label>
                        <input 
                            type="time" 
                            required 
                            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-5 py-4 rounded-2xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 transition-all font-bold text-slate-800 dark:text-white tabular-nums"
                            value={bookingForm.time}
                            onChange={e => setBookingForm({...bookingForm, time: e.target.value})}
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest pr-2">نوع الاستشارة</label>
                        <select 
                            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-5 py-4 rounded-2xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 transition-all font-bold text-slate-800 dark:text-white appearance-none"
                            value={bookingForm.type}
                            onChange={e => setBookingForm({...bookingForm, type: e.target.value})}
                        >
                            <option value="كشف عام">كشف عام</option>
                            <option value="استشارة">استشارة</option>
                            <option value="متابعة">متابعة</option>
                            <option value="طوارئ">طوارئ</option>
                        </select>
                    </div>
                    <button 
                        type="submit" 
                        disabled={actionLoading}
                        className="w-full bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white py-5 rounded-2xl font-black text-lg mt-4 hover:bg-cyan-700 dark:hover:bg-cyan-600 transition-all shadow-xl active:scale-95 flex items-center justify-center gap-3"
                    >
                        {actionLoading ? (
                            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                        ) : (
                            <>
                                <span className="material-symbols-outlined">event_available</span>
                                تأكيد الحجز للمريض
                            </>
                        )}
                    </button>
                </form>
            </Modal>
        </div>
    );
}
