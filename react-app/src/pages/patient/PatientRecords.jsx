import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { db } from '../../firebase';
import { ref, get } from 'firebase/database';
import { useAuth } from '../../contexts/AuthContext';

export default function PatientRecords() {
    const { currentUser } = useAuth();
    const [records, setRecords] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedRecord, setSelectedRecord] = useState(null);
    const [refreshKey, setRefreshKey] = useState(0);

    useEffect(() => {
        const fetchRecords = async () => {
            if (!currentUser) return;
            try {
                const snapshot = await get(ref(db, 'appointments'));
                const results = [];
                if (snapshot.exists()) {
                    snapshot.forEach(child => {
                        const data = child.val();
                        if (data.patientId === currentUser.uid && data.status === 'completed') {
                            results.push({ id: child.key, ...data });
                        }
                    });
                }
                setRecords(results.reverse());
            } catch (err) { console.error(err); }
            finally { setLoading(false); }
        };
        fetchRecords();
    }, [currentUser, refreshKey]);

    return (
        <div className="space-y-8 pb-10">
            <div className="flex flex-col md:flex-row-reverse justify-between items-start md:items-center gap-6">
                <div className="text-right">
                    <h1 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">السجلات الطبية</h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-1 font-medium">تاريخك الطبي والتقارير الصادرة من العيادة.</p>
                </div>
                <button onClick={() => { setLoading(true); setRefreshKey(prev => prev + 1); }} className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-cyan-700 dark:hover:text-rose-400 hover:border-cyan-200/70 dark:hover:border-rose-900 transition-all shadow-sm">
                    <span className="material-symbols-outlined">refresh</span>
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {loading ? (
                    <div className="col-span-full py-20 text-center text-slate-400 dark:text-slate-600 font-bold">جاري تحميل سجلاتك...</div>
                ) : records.length === 0 ? (
                    <div className="col-span-full py-20 bg-white dark:bg-slate-900 rounded-2xl border-2 border-dashed border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center text-slate-400 dark:text-slate-600">
                        <span className="material-symbols-outlined text-5xl mb-4 opacity-20">folder_open</span>
                        <p className="font-bold text-lg">لا توجد تقارير طبية مسجلة حالياً</p>
                    </div>
                ) : records.map(record => (
                    <div key={record.id} className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-2xl hover:-translate-y-1 transition-all group">
                        <div className="flex justify-between items-start mb-6">
                            <span className="text-[10px] font-black bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 px-4 py-1.5 rounded-full uppercase tracking-widest border border-cyan-200/70/50 dark:border-cyan-800/60">تقرير طبي</span>
                            <div className="w-12 h-12 bg-slate-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center text-slate-400 dark:text-slate-500 group-hover:bg-cyan-700 group-hover:text-white transition-all shadow-sm">
                                <span className="material-symbols-outlined text-[20px]">medical_information</span>
                            </div>
                        </div>
                        <h4 className="text-xl font-black text-slate-800 dark:text-white text-right mb-2">د. {record.doctorName}</h4>
                        <div className="flex items-center justify-end gap-2 text-slate-400 dark:text-slate-500 text-xs font-bold mb-6">
                            <span>{record.date}</span>
                            <span className="material-symbols-outlined text-sm">calendar_today</span>
                        </div>
                        
                        <div className="space-y-4">
                            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                                <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1 text-right">التشخيص</p>
                                <p className="text-slate-600 dark:text-slate-300 text-sm text-right font-medium line-clamp-2">{record.doctorNotes || 'تم الكشف الدوري بنجاح'}</p>
                            </div>
                            
                            {record.labRequests && (
                                <div className="bg-cyan-50/50 dark:bg-cyan-950/50 p-4 rounded-2xl border border-cyan-200/70/50 dark:border-cyan-800/30">
                                    <p className="text-[10px] font-black text-cyan-700 dark:text-cyan-400 uppercase tracking-widest mb-1 text-right">التحاليل المطلوبة</p>
                                    <p className="text-rose-700 dark:text-rose-300 text-xs text-right font-black">{record.labRequests}</p>
                                </div>
                            )}
                        </div>

                        <button 
                            onClick={() => setSelectedRecord(record)}
                            className="w-full mt-8 bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white py-4 rounded-2xl font-black text-sm hover:bg-cyan-700 dark:hover:bg-cyan-600 transition-all shadow-xl shadow-slate-200 dark:shadow-none"
                        >
                            تفاصيل التقرير الكاملة
                        </button>
                    </div>
                ))}
            </div>

            {/* Detailed Record Modal */}
            {selectedRecord && createPortal(
                <div className="fixed inset-0 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md z-[9999] flex items-start justify-center overflow-y-auto py-8 px-4" onClick={() => setSelectedRecord(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl p-8 shadow-2xl animate-scale-in text-right border border-white dark:border-slate-800" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-8 flex-row-reverse border-b border-slate-50 dark:border-slate-800 pb-6">
                            <div>
                                <h3 className="text-xl font-black text-slate-800 dark:text-white">تفاصيل الكشف الطبي</h3>
                                <p className="text-xs text-slate-400 dark:text-slate-500 font-bold mt-1">{selectedRecord.date}</p>
                            </div>
                            <button onClick={() => setSelectedRecord(null)} className="w-12 h-12 rounded-2xl bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center hover:bg-cyan-50 dark:hover:bg-rose-900/30 hover:text-cyan-600 transition-all border border-slate-100 dark:border-slate-700">
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        </div>

                        <div className="space-y-8">
                            <div>
                                <h4 className="text-[10px] font-black text-cyan-700 dark:text-cyan-400 uppercase tracking-widest mb-3">التشخيص والملاحظات</h4>
                                <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed font-bold">
                                    {selectedRecord.doctorNotes || 'لا توجد ملاحظات إضافية.'}
                                </div>
                            </div>

                            {selectedRecord.prescriptions && selectedRecord.prescriptions.length > 0 && (
                                <div>
                                    <h4 className="text-[10px] font-black text-cyan-700 uppercase tracking-widest mb-3">الوصفة الطبية (الروشتة)</h4>
                                    <div className="grid grid-cols-1 gap-3">
                                        {selectedRecord.prescriptions.map((med, i) => (
                                            <div key={i} className="flex flex-row-reverse justify-between items-center bg-cyan-50/50 dark:bg-cyan-950/50 p-5 rounded-2xl border border-cyan-200/70/50 dark:border-cyan-800/30">
                                                <div className="flex items-center gap-3">
                                                    <span className="material-symbols-outlined text-cyan-600 dark:text-cyan-400">pill</span>
                                                    <span className="font-black text-slate-800 dark:text-white">{med.name}</span>
                                                </div>
                                                <div className="flex gap-4 text-[10px] font-black text-cyan-700 dark:text-cyan-400 uppercase tracking-widest">
                                                    <span>{med.dose}</span>
                                                    <span className="opacity-30">|</span>
                                                    <span>{med.freq}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {selectedRecord.labRequests && (
                                <div>
                                    <h4 className="text-[10px] font-black text-cyan-700 dark:text-cyan-400 uppercase tracking-widest mb-3">التحاليل والفحوصات المطلوبة</h4>
                                    <div className="bg-amber-50 dark:bg-amber-900/20 p-5 rounded-2xl border border-amber-100 dark:border-amber-900/30 flex items-center gap-3 flex-row-reverse">
                                        <span className="material-symbols-outlined text-amber-600 dark:text-amber-400">biotech</span>
                                        <span className="font-black text-amber-800 dark:text-amber-200 text-sm">{selectedRecord.labRequests}</span>
                                    </div>
                                </div>
                            )}
                        </div>

                        <button onClick={() => setSelectedRecord(null)} className="w-full mt-10 bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white py-5 rounded-2xl font-black hover:bg-cyan-700 dark:hover:bg-cyan-600 transition-all shadow-xl shadow-slate-200 dark:shadow-none">
                            إغلاق السجل
                        </button>
                    </div>
                </div>,
            document.body)}
        </div>
    );
}
