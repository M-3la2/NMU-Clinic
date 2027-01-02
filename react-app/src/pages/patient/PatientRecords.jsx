import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { db } from '../../firebase';
import { ref, get } from "../../services/supabaseDb";
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { Card, Badge, Button, EmptyState, Skeleton } from '../../components/ui';

export default function PatientRecords() {
    const { currentUser } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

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
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchRecords();
    }, [currentUser, refreshKey]);

    return (
        <div className="space-y-8 pb-10">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'السجلات الطبية' : 'Medical Records'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {isAr
                            ? 'تاريخك الطبي والتقارير الصادرة من العيادة.'
                            : 'Your complete clinical history, diagnoses, and visit reports.'}
                    </p>
                </div>
                <Button
                    variant="secondary"
                    size="sm"
                    icon="refresh"
                    onClick={() => {
                        setLoading(true);
                        setRefreshKey(prev => prev + 1);
                    }}
                >
                    {isAr ? 'تحديث' : 'Refresh'}
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {loading ? (
                    Array.from({ length: 3 }).map((_, i) => (
                        <Card key={i} className="space-y-4">
                            <div className="flex justify-between">
                                <Skeleton className="h-6 w-24 rounded-full" />
                                <Skeleton className="h-10 w-10 rounded-xl" />
                            </div>
                            <Skeleton className="h-5 w-40" />
                            <Skeleton className="h-16 w-full rounded-xl" />
                            <Skeleton className="h-10 w-full rounded-xl" />
                        </Card>
                    ))
                ) : records.length === 0 ? (
                    <div className="col-span-full">
                        <Card>
                            <EmptyState
                                icon="folder_open"
                                title={isAr ? 'لا توجد تقارير طبية مسجلة حالياً' : 'No medical reports yet'}
                                description={
                                    isAr
                                        ? 'ستظهر تقاريرك الطبية والروشتات هنا بعد إتمام زياراتك للعيادة.'
                                        : 'Your visit summaries and prescriptions will appear here after your consultations.'
                                }
                            />
                        </Card>
                    </div>
                ) : (
                    records.map(record => (
                        <Card
                            key={record.id}
                            className="hover:border-cyan-500/40 hover:shadow-md transition-all flex flex-col justify-between gap-5"
                        >
                            <div className="space-y-4">
                                <div className="flex justify-between items-start">
                                    <Badge variant="info">{isAr ? 'تقرير طبي' : 'Medical Report'}</Badge>
                                    <div className="w-10 h-10 bg-cyan-50 dark:bg-cyan-950/60 rounded-xl flex items-center justify-center text-cyan-700 dark:text-cyan-400">
                                        <span className="material-symbols-outlined text-xl">medical_information</span>
                                    </div>
                                </div>

                                <div>
                                    <h4 className="text-lg font-extrabold text-slate-900 dark:text-white">
                                        {isAr ? `د. ${record.doctorName}` : `Dr. ${record.doctorName}`}
                                    </h4>
                                    <div className="flex items-center gap-1.5 text-slate-400 text-xs font-semibold mt-1 tabular-nums">
                                        <span className="material-symbols-outlined text-sm">calendar_today</span>
                                        <span>{record.date}</span>
                                    </div>
                                </div>

                                <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800">
                                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                        {isAr ? 'التشخيص' : 'Diagnosis'}
                                    </p>
                                    <p className="text-slate-600 dark:text-slate-300 text-sm line-clamp-2">
                                        {record.doctorNotes || (isAr ? 'تم الكشف الدوري بنجاح' : 'Routine checkup completed')}
                                    </p>
                                </div>

                                {record.labRequests && (
                                    <div className="bg-amber-50/70 dark:bg-amber-950/30 p-3.5 rounded-xl border border-amber-200/70 dark:border-amber-900/40">
                                        <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider mb-1">
                                            {isAr ? 'التحاليل المطلوبة' : 'Requested Labs'}
                                        </p>
                                        <p className="text-amber-900 dark:text-amber-200 text-xs font-bold">{record.labRequests}</p>
                                    </div>
                                )}
                            </div>

                            <Button variant="primary" size="sm" className="w-full" onClick={() => setSelectedRecord(record)}>
                                {isAr ? 'تفاصيل التقرير الكاملة' : 'View Full Report'}
                            </Button>
                        </Card>
                    ))
                )}
            </div>

            {selectedRecord && createPortal(
                <div
                    className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[9999] flex items-start justify-center overflow-y-auto py-8 px-4"
                    onClick={() => setSelectedRecord(null)}
                >
                    <div
                        className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl p-6 md:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-6 my-auto"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-5">
                            <div>
                                <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                                    {isAr ? 'تفاصيل الكشف الطبي' : 'Consultation Summary'}
                                </h3>
                                <p className="text-xs text-slate-400 font-semibold mt-1 tabular-nums">
                                    {selectedRecord.date} — {isAr ? `د. ${selectedRecord.doctorName}` : `Dr. ${selectedRecord.doctorName}`}
                                </p>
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

                        <div className="space-y-5">
                            <div>
                                <h4 className="text-xs font-bold text-cyan-700 dark:text-cyan-400 uppercase tracking-wider mb-2">
                                    {isAr ? 'التشخيص والملاحظات' : 'Diagnosis & Notes'}
                                </h4>
                                <div className="bg-slate-50 dark:bg-slate-800/50 p-5 rounded-xl border border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-200 leading-relaxed text-sm font-medium whitespace-pre-wrap">
                                    {selectedRecord.doctorNotes || (isAr ? 'لا توجد ملاحظات إضافية.' : 'No additional clinical notes.')}
                                </div>
                            </div>

                            {selectedRecord.prescriptions && selectedRecord.prescriptions.length > 0 && (
                                <div>
                                    <h4 className="text-xs font-bold text-cyan-700 dark:text-cyan-400 uppercase tracking-wider mb-2">
                                        {isAr ? 'الوصفة الطبية (الروشتة)' : 'Prescription'}
                                    </h4>
                                    <div className="grid grid-cols-1 gap-2.5">
                                        {selectedRecord.prescriptions.map((med, i) => (
                                            <div
                                                key={i}
                                                className="flex justify-between items-center gap-3 bg-cyan-50/50 dark:bg-cyan-950/40 p-4 rounded-xl border border-cyan-200/70 dark:border-cyan-800/40"
                                            >
                                                <div className="flex items-center gap-2.5">
                                                    <span className="material-symbols-outlined text-cyan-600 dark:text-cyan-400">pill</span>
                                                    <span className="font-bold text-slate-900 dark:text-white text-sm">{med.name}</span>
                                                </div>
                                                <div className="flex items-center gap-2 text-xs font-bold text-cyan-700 dark:text-cyan-400 shrink-0">
                                                    <span>{med.dose}</span>
                                                    <span className="opacity-40">|</span>
                                                    <span>{med.freq}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {selectedRecord.labRequests && (
                                <div>
                                    <h4 className="text-xs font-bold text-cyan-700 dark:text-cyan-400 uppercase tracking-wider mb-2">
                                        {isAr ? 'التحاليل والفحوصات المطلوبة' : 'Requested Lab Tests'}
                                    </h4>
                                    <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-xl border border-amber-200/70 dark:border-amber-900/40 flex items-center gap-3">
                                        <span className="material-symbols-outlined text-amber-600 dark:text-amber-400">biotech</span>
                                        <span className="font-bold text-amber-900 dark:text-amber-200 text-sm">{selectedRecord.labRequests}</span>
                                    </div>
                                </div>
                            )}
                        </div>

                        <Button variant="primary" size="lg" className="w-full" onClick={() => setSelectedRecord(null)}>
                            {isAr ? 'إغلاق السجل' : 'Close Record'}
                        </Button>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
