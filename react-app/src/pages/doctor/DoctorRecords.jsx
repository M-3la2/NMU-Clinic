import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { db } from '../../firebase';
import { ref, get } from "../../services/supabaseDb";
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import AISearch from '../../components/AISearch';
import { Card, Button, EmptyState, Skeleton } from '../../components/ui';

export default function DoctorRecords() {
    const { currentUser, userRole } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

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
                        const isVisible =
                            userRole === 'manager'
                                ? data.status === 'completed'
                                : data.doctorId === currentUser.uid && data.status === 'completed';
                        if (isVisible) {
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
    }, [currentUser, userRole]);

    return (
        <div className="space-y-8 pb-10">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'الأرشيف الطبي الذكي' : 'Smart Medical Archive'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {isAr
                            ? 'مراجعة كافة التقارير والحالات مع قوة البحث بالذكاء الاصطناعي.'
                            : 'Review completed clinical reports and patient history with AI-powered search.'}
                    </p>
                </div>
                <div className="w-full md:w-auto flex-1 max-w-xl">
                    <AISearch
                        role="Doctor"
                        placeholder={
                            isAr
                                ? 'ابحث في تاريخ المرضى (مثلاً: حالات البرد في الشتاء)...'
                                : 'Search patient history (e.g., hypertension follow-ups)...'
                        }
                        contextData={records}
                    />
                </div>
            </div>

            <Card padding="p-0" className="overflow-hidden">
                <div className="overflow-x-auto custom-scrollbar">
                    <table className="w-full text-start min-w-[720px]">
                        <thead>
                            <tr className="bg-slate-50/70 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                                <th className="px-6 py-4 text-start">{isAr ? 'المريض' : 'Patient'}</th>
                                <th className="px-6 py-4 text-start">{isAr ? 'تاريخ الكشف' : 'Visit Date'}</th>
                                <th className="px-6 py-4 text-start">{isAr ? 'ملخص التشخيص' : 'Diagnosis Summary'}</th>
                                <th className="px-6 py-4 text-center">{isAr ? 'الإجراء' : 'Action'}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                Array.from({ length: 4 }).map((_, i) => (
                                    <tr key={i}>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-36" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-24" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-64" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-9 w-9 mx-auto rounded-xl" /></td>
                                    </tr>
                                ))
                            ) : records.length === 0 ? (
                                <tr>
                                    <td colSpan="4" className="p-8">
                                        <EmptyState
                                            icon="folder_off"
                                            title={isAr ? 'لا توجد سجلات طبية حتى الآن' : 'No medical records yet'}
                                            description={
                                                isAr
                                                    ? 'ستظهر التقارير الطبية هنا تلقائياً بعد إتمام الكشوفات.'
                                                    : 'Completed consultation reports will appear here automatically.'
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                records.map(record => (
                                    <tr key={record.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-slate-900 dark:text-white text-sm">
                                                {record.patientName}
                                            </div>
                                            <p className="text-[11px] text-cyan-600 dark:text-cyan-400 font-semibold uppercase tracking-wider tabular-nums">
                                                ID: {record.id.slice(-6).toUpperCase()}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                                                <span className="material-symbols-outlined text-base text-slate-400">calendar_today</span>
                                                <span>{record.date}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 max-w-sm">
                                            <p className="text-sm text-slate-600 dark:text-slate-300 truncate">
                                                {record.doctorNotes || (isAr ? 'تم إنهاء الكشف بنجاح.' : 'Consultation completed.')}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex justify-center">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedRecord(record)}
                                                    aria-label={isAr ? 'عرض التقرير' : 'View Report'}
                                                    className="w-10 h-10 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center rounded-xl hover:text-cyan-700 dark:hover:text-cyan-400 hover:border-cyan-300 dark:hover:border-cyan-700 transition-all"
                                                >
                                                    <span className="material-symbols-outlined text-xl">visibility</span>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            {selectedRecord && createPortal(
                <div
                    className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[9999] flex items-start justify-center overflow-y-auto py-10 px-4"
                    onClick={() => setSelectedRecord(null)}
                >
                    <div
                        className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-3xl p-6 md:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-6 my-auto"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-5">
                            <div>
                                <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                                    {isAr ? 'تفاصيل التقرير الطبي' : 'Clinical Report Details'}
                                </h3>
                                <div className="flex items-center gap-1.5 text-cyan-700 dark:text-cyan-400 font-bold mt-1 text-xs tabular-nums">
                                    <span className="material-symbols-outlined text-sm">event_available</span>
                                    <span>{selectedRecord.date}</span>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedRecord(null)}
                                aria-label={isAr ? 'إغلاق' : 'Close'}
                                className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-cyan-700 hover:text-white flex items-center justify-center transition-colors"
                            >
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                                <p className="text-[11px] font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider mb-1">
                                    {isAr ? 'بيانات المريض' : 'Patient'}
                                </p>
                                <p className="font-extrabold text-base text-slate-900 dark:text-white">
                                    {selectedRecord.patientName}
                                </p>
                                <p className="text-xs text-slate-400 font-semibold mt-0.5 tabular-nums">
                                    ID: {selectedRecord.patientId?.slice(-8).toUpperCase()}
                                </p>
                            </div>
                            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                                <p className="text-[11px] font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider mb-1">
                                    {isAr ? 'نوع الاستشارة' : 'Visit Type'}
                                </p>
                                <p className="font-extrabold text-base text-slate-900 dark:text-white">
                                    {selectedRecord.type || (isAr ? 'كشف عام' : 'General Consultation')}
                                </p>
                                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 mt-0.5 tabular-nums">
                                    <span className="material-symbols-outlined text-sm">schedule</span>
                                    <span>{selectedRecord.time}</span>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <h4 className="text-xs font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
                                {isAr ? 'التشخيص الطبي والملاحظات' : 'Diagnosis & Clinical Notes'}
                            </h4>
                            <div className="bg-slate-50 dark:bg-slate-800/50 p-5 rounded-xl border border-slate-100 dark:border-slate-800 min-h-[110px] text-slate-700 dark:text-slate-200 leading-relaxed font-medium text-sm whitespace-pre-wrap">
                                {selectedRecord.doctorNotes ||
                                    (isAr
                                        ? 'تم إنهاء الكشف وتسجيل الحالة بنجاح دون ملاحظات إضافية.'
                                        : 'Consultation completed with no additional clinical notes.')}
                            </div>
                        </div>

                        {selectedRecord.prescriptions && selectedRecord.prescriptions.length > 0 && (
                            <div className="space-y-3">
                                <h4 className="text-xs font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
                                    {isAr ? 'الروشتة الدوائية المعتمدة' : 'Approved Prescription'}
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {selectedRecord.prescriptions.map((med, i) => (
                                        <div
                                            key={i}
                                            className="flex justify-between items-center gap-3 bg-cyan-50/50 dark:bg-cyan-950/30 p-4 rounded-xl border border-cyan-200/70 dark:border-cyan-800/40"
                                        >
                                            <div className="font-bold text-slate-900 dark:text-white text-sm">{med.name}</div>
                                            <div className="text-end text-xs font-bold text-cyan-700 dark:text-cyan-400 shrink-0">
                                                <div>{med.dose}</div>
                                                <div className="text-[11px] opacity-80">{med.freq}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-3">
                            <Button variant="secondary" icon="print" className="flex-1" onClick={() => window.print()}>
                                {isAr ? 'طباعة التقرير' : 'Print Report'}
                            </Button>
                            <Button variant="primary" className="flex-[2]" onClick={() => setSelectedRecord(null)}>
                                {isAr ? 'إغلاق السجل الطبي' : 'Close Report'}
                            </Button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
