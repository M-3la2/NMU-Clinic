import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { db } from '../../firebase';
import { ref, get } from 'firebase/database';
import { useAuth } from '../../contexts/AuthContext';
import AISearch from '../../components/AISearch';

export default function DoctorRecords() {
    const { currentUser } = useAuth();
    const [records, setRecords] = useState([]);
    const [loading, setLoading] = useState(true);

    const [selectedRecord, setSelectedRecord] = useState(null);

    useEffect(() => {
        if (!currentUser) return;
        const fetchRecords = async () => {
            try {
                const snapshot = await get(ref(db, 'appointments'));
                const results = [];
                if (snapshot.exists()) {
                    snapshot.forEach(child => {
                        const data = child.val();
                        if (data.doctorId === currentUser.uid && data.status === 'completed') {
                            results.push({ id: child.key, ...data });
                        }
                    });
                }
                setRecords(results.reverse());
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchRecords();
    }, [currentUser]);

    return (
        <div className="space-y-10 pb-10 text-right">
            <div className="flex flex-col md:flex-row-reverse justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">الأرشيف الطبي الذكي</h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-1 font-medium italic">مراجعة كافة التقارير والحالات مع قوة البحث بالذكاء الاصطناعي.</p>
                </div>
                <div className="w-full md:w-auto flex-1 max-w-xl">
                    <AISearch 
                        role="Doctor" 
                        placeholder="ابحث في تاريخ المرضى (مثلاً: حالات البرد في الشتاء)..." 
                        contextData={records} 
                    />
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto custom-scrollbar">
                    <table className="w-full text-right min-w-[800px]">
                        <thead>
                            <tr className="bg-slate-50/50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] border-b border-slate-100 dark:border-slate-800">
                                <th className="px-8 py-6">المريض</th>
                                <th className="px-8 py-6">تاريخ الكشف</th>
                                <th className="px-8 py-6">ملخص التشخيص</th>
                                <th className="px-8 py-6 text-center">الإجراء</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                            {loading ? (
                                <tr>
                                    <td colSpan="4" className="text-center p-20">
                                        <div className="flex flex-col items-center justify-center text-slate-400">
                                            <div className="w-12 h-12 border-4 border-cyan-200/70 dark:border-cyan-800/30 border-t-cyan-700 rounded-full animate-spin mb-4"></div>
                                            <p className="font-black text-xs uppercase tracking-widest">جاري تحميل الأرشيف...</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : records.length === 0 ? (
                                <tr>
                                    <td colSpan="4" className="text-center p-20">
                                        <div className="flex flex-col items-center justify-center text-slate-400/50 italic font-bold">
                                            <span className="material-symbols-outlined text-6xl mb-4">folder_off</span>
                                            <p className="text-lg">لا توجد سجلات طبية حتى الآن</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : records.map(record => (
                                <tr key={record.id} className="hover:bg-cyan-50/20 dark:hover:bg-rose-900/5 transition-all group">
                                    <td className="px-8 py-6">
                                        <div className="font-black text-slate-800 dark:text-white text-lg leading-tight mb-1">{record.patientName}</div>
                                        <p className="text-[10px] text-cyan-600 dark:text-cyan-400 font-black uppercase tracking-widest">ID: {record.id.slice(-6)}</p>
                                    </td>
                                    <td className="px-8 py-6">
                                        <div className="flex items-center justify-end gap-2 text-sm font-bold text-slate-600 dark:text-slate-300">
                                            <span>{record.date}</span>
                                            <span className="material-symbols-outlined text-sm text-slate-400">calendar_today</span>
                                        </div>
                                    </td>
                                    <td className="px-8 py-6 max-w-xs">
                                        <p className="text-sm text-slate-500 dark:text-slate-400 font-medium truncate leading-relaxed">
                                            {record.doctorNotes || 'تم إنهاء الكشف بنجاح.'}
                                        </p>
                                    </td>
                                    <td className="px-8 py-6">
                                        <div className="flex justify-center">
                                            <button 
                                                onClick={() => setSelectedRecord(record)} 
                                                className="w-12 h-12 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 text-slate-400 dark:text-slate-500 flex items-center justify-center rounded-2xl hover:text-cyan-700 dark:hover:text-rose-400 hover:border-cyan-200 dark:hover:border-rose-900 transition-all shadow-sm group-hover:scale-110 group-hover:shadow-lg"
                                            >
                                                <span className="material-symbols-outlined text-[24px]">visibility</span>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Record Detail Modal */}
            {selectedRecord && createPortal(
                <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-lg z-[9999] flex items-start justify-center overflow-y-auto py-12 px-4 animate-fade-in" onClick={() => setSelectedRecord(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-3xl p-8 lg:p-12 shadow-2xl animate-scale-in text-right border border-white/10" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-10 flex-row-reverse border-b border-slate-100 dark:border-slate-800 pb-8">
                            <div className="text-right">
                                <h3 className="text-2xl font-black text-slate-800 dark:text-white">تفاصيل التقرير الطبي</h3>
                                <div className="flex items-center justify-end gap-2 text-cyan-700 dark:text-cyan-400 font-black mt-2 text-sm uppercase tracking-widest">
                                    <span>{selectedRecord.date}</span>
                                    <span className="material-symbols-outlined text-sm">event_available</span>
                                </div>
                            </div>
                            <button 
                                onClick={() => setSelectedRecord(null)} 
                                className="w-14 h-14 rounded-2xl bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center hover:bg-cyan-700 hover:text-white transition-all active:scale-90"
                            >
                                <span className="material-symbols-outlined text-2xl">close</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
                            <div className="space-y-3">
                                <h4 className="text-[10px] font-black text-cyan-600 dark:text-cyan-400 uppercase tracking-[0.2em] pr-2">بيانات المريض</h4>
                                <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-700/50 group hover:bg-white dark:hover:bg-slate-800 transition-all">
                                    <p className="font-black text-xl text-slate-800 dark:text-white leading-tight mb-2">{selectedRecord.patientName}</p>
                                    <p className="text-xs text-slate-400 dark:text-slate-500 font-bold uppercase tracking-widest">ID: {selectedRecord.patientId.slice(-8)}</p>
                                </div>
                            </div>
                            <div className="space-y-3">
                                <h4 className="text-[10px] font-black text-cyan-600 dark:text-cyan-400 uppercase tracking-[0.2em] pr-2">نوع الاستشارة</h4>
                                <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-700/50 group hover:bg-white dark:hover:bg-slate-800 transition-all">
                                    <p className="font-black text-xl text-slate-800 dark:text-white leading-tight mb-2">{selectedRecord.type || 'كشف عام'}</p>
                                    <div className="flex items-center justify-end gap-2 text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                                        <span>{selectedRecord.time}</span>
                                        <span className="material-symbols-outlined text-sm">schedule</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-8">
                            <div className="space-y-3">
                                <h4 className="text-[10px] font-black text-cyan-600 dark:text-cyan-400 uppercase tracking-[0.2em] pr-2">التشخيص الطبي والملاحظات</h4>
                                <div className="bg-slate-50 dark:bg-slate-800/50 p-8 rounded-2xl border border-slate-100 dark:border-slate-700/50 min-h-[140px] text-slate-700 dark:text-slate-300 leading-relaxed font-bold text-lg text-right">
                                    {selectedRecord.doctorNotes || 'تم إنهاء الكشف وتسجيل الحالة بنجاح دون ملاحظات إضافية.'}
                                </div>
                            </div>

                            {selectedRecord.prescriptions && selectedRecord.prescriptions.length > 0 && (
                                <div className="space-y-4">
                                    <h4 className="text-[10px] font-black text-cyan-600 dark:text-cyan-400 uppercase tracking-[0.2em] pr-2">الروشتة الدوائية المعتمدة</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {selectedRecord.prescriptions.map((med, i) => (
                                            <div key={i} className="flex flex-row-reverse justify-between items-center bg-cyan-50/30 dark:bg-rose-900/10 p-5 rounded-2xl border border-cyan-200/70/50 dark:border-cyan-800/30 group hover:bg-cyan-700 hover:text-white transition-all">
                                                <div className="font-black text-slate-800 dark:text-white group-hover:text-white text-base">{med.name}</div>
                                                <div className="flex flex-col items-start text-xs font-black text-cyan-700 dark:text-cyan-400 group-hover:text-cyan-100 uppercase tracking-tighter">
                                                    <span>{med.dose}</span>
                                                    <span>{med.freq}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="pt-10 flex gap-4">
                            <button 
                                onClick={() => window.print()}
                                className="flex-1 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 py-5 rounded-xl font-black hover:bg-slate-100 dark:hover:bg-slate-700 transition-all flex items-center justify-center gap-2"
                            >
                                <span className="material-symbols-outlined">print</span>
                                طباعة التقرير
                            </button>
                            <button 
                                onClick={() => setSelectedRecord(null)} 
                                className="flex-[2] bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white py-5 rounded-xl font-black hover:bg-cyan-700 dark:hover:bg-cyan-600 transition-all shadow-2xl dark:shadow-none active:scale-95"
                            >
                                إغلاق السجل الطبي
                            </button>
                        </div>
                    </div>
                </div>,
            document.body)}
        </div>
    );
}
