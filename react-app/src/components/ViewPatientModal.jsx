import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { db } from '../firebase';
import { ref, get, push } from "../services/supabaseDb";
import { useLanguage } from '../contexts/LanguageContext';
import toast from 'react-hot-toast';

export default function ViewPatientModal({ isOpen, onClose, patient }) {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [render, setRender] = useState(isOpen);
    const [isExiting, setIsExiting] = useState(false);
    const [healthData, setHealthData] = useState(null);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showVitalsEntry, setShowVitalsEntry] = useState(false);
    const [vitalsForm, setVitalsForm] = useState({ bp: '', pulse: '', sugar: '', temp: '' });
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setRender(true);
            setIsExiting(false);
            fetchPatientDetails();
        } else if (render) {
            setIsExiting(true);
            const timer = setTimeout(() => {
                setRender(false);
                setIsExiting(false);
            }, 180);
            return () => clearTimeout(timer);
        }
    }, [isOpen, render]);

    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e) => {
            if (e.key === 'Escape') onClose?.();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    const fetchPatientDetails = async () => {
        if (!patient?.id) return;
        setLoading(true);
        try {
            const healthSnap = await get(ref(db, `healthMetrics/${patient.id}`));
            if (healthSnap.exists()) {
                const data = healthSnap.val();
                const entries = Object.values(data);
                setHealthData(entries[entries.length - 1]);
            } else {
                setHealthData(null);
            }

            const apptsSnap = await get(ref(db, 'appointments'));
            const patientHistory = [];
            if (apptsSnap.exists()) {
                apptsSnap.forEach((child) => {
                    const d = child.val();
                    if (d.patientId === patient.id && d.status === 'completed') {
                        patientHistory.push({ id: child.key, ...d });
                    }
                });
            }
            setHistory(patientHistory.reverse());
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateVitals = async (e) => {
        e.preventDefault();
        if (!vitalsForm.bp && !vitalsForm.pulse) return;
        setActionLoading(true);
        try {
            await push(ref(db, `healthMetrics/${patient.id}`), {
                ...vitalsForm,
                date: new Date().toISOString(),
                source: 'manual_update',
            });
            toast.success(isAr ? 'تم تحديث القياسات الحيوية بنجاح' : 'Vitals updated successfully');
            setShowVitalsEntry(false);
            setVitalsForm({ bp: '', pulse: '', sugar: '', temp: '' });
            fetchPatientDetails();
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر حفظ القياسات الحيوية' : 'Failed to save vitals');
        } finally {
            setActionLoading(false);
        }
    };

    if (!render || !patient) return null;

    const initials = (patient.fullName || 'P')
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase();

    return createPortal(
        <div
            className={`fixed inset-0 z-[9999] flex items-center justify-center p-4 md:p-8 transition-opacity duration-200 bg-slate-950/50 backdrop-blur-xs overflow-y-auto ${
                isExiting ? 'opacity-0' : 'opacity-100'
            }`}
        >
            <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
            <div
                role="dialog"
                aria-modal="true"
                aria-label={isAr ? `ملف المريض ${patient.fullName}` : `Patient profile ${patient.fullName}`}
                className={`relative z-10 bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl max-h-[88vh] overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xl transition-all duration-200 flex flex-col my-auto ${
                    isExiting ? 'scale-95 opacity-0' : 'scale-100 opacity-100 animate-scale-in'
                }`}
            >
                {/* Header */}
                <div className="bg-gradient-to-br from-cyan-900 to-slate-900 px-6 py-5 text-white flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                        <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/15 flex items-center justify-center text-lg font-extrabold text-cyan-100 shrink-0">
                            {initials}
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-xl font-extrabold tracking-tight truncate">{patient.fullName}</h3>
                            <span className="inline-block mt-1 px-2.5 py-0.5 bg-white/10 rounded-md text-[11px] font-semibold text-cyan-200 tabular-nums">
                                ID: {patient.id?.slice(-6).toUpperCase()}
                            </span>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={isAr ? 'إغلاق' : 'Close'}
                        className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-xl transition-colors shrink-0"
                    >
                        <span className="material-symbols-outlined text-xl" aria-hidden="true">close</span>
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-6 bg-slate-50 dark:bg-[#0b1120] space-y-6">
                    {/* Vitals */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                                {isAr ? 'أحدث المؤشرات الحيوية' : 'Latest Vital Signs'}
                            </h4>
                            <button
                                type="button"
                                onClick={() => setShowVitalsEntry((v) => !v)}
                                className="text-xs font-bold text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/60 px-3 py-1.5 rounded-lg hover:bg-cyan-100 dark:hover:bg-cyan-900/50 transition-colors flex items-center gap-1"
                            >
                                <span className="material-symbols-outlined text-sm" aria-hidden="true">
                                    {showVitalsEntry ? 'close' : 'add'}
                                </span>
                                {showVitalsEntry ? (isAr ? 'إلغاء' : 'Cancel') : (isAr ? 'تحديث يدوي' : 'Log Vitals')}
                            </button>
                        </div>

                        {showVitalsEntry ? (
                            <form
                                onSubmit={handleUpdateVitals}
                                className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4"
                            >
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                    <VitalsInput label={isAr ? 'الضغط' : 'BP'} placeholder="120/80" value={vitalsForm.bp} onChange={(v) => setVitalsForm({ ...vitalsForm, bp: v })} />
                                    <VitalsInput label={isAr ? 'النبض' : 'Pulse'} placeholder="75" value={vitalsForm.pulse} onChange={(v) => setVitalsForm({ ...vitalsForm, pulse: v })} />
                                    <VitalsInput label={isAr ? 'السكر' : 'Glucose'} placeholder="95" value={vitalsForm.sugar} onChange={(v) => setVitalsForm({ ...vitalsForm, sugar: v })} />
                                    <VitalsInput label={isAr ? 'الحرارة' : 'Temp'} placeholder="37" value={vitalsForm.temp} onChange={(v) => setVitalsForm({ ...vitalsForm, temp: v })} />
                                </div>
                                <button
                                    type="submit"
                                    disabled={actionLoading}
                                    className="w-full h-10 bg-cyan-700 hover:bg-cyan-800 text-white rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-2"
                                >
                                    {actionLoading ? (
                                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        isAr ? 'حفظ القياسات الجديدة' : 'Save Vitals'
                                    )}
                                </button>
                            </form>
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <VitalCard icon="monitor_heart" label={isAr ? 'النبض' : 'Heart Rate'} value={healthData?.pulse || '--'} unit="bpm" color="red" />
                                <VitalCard icon="blood_pressure" label={isAr ? 'الضغط' : 'Blood Pressure'} value={healthData?.bp || '--'} unit="mmHg" color="cyan" />
                                <VitalCard icon="bloodtype" label={isAr ? 'السكر' : 'Glucose'} value={healthData?.sugar || '--'} unit="mg/dL" color="emerald" />
                                <VitalCard icon="weight" label={isAr ? 'الوزن' : 'Weight'} value={healthData?.weight || '--'} unit="kg" color="amber" />
                            </div>
                        )}
                    </div>

                    {/* Contact Info */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <ContactItem icon="mail" label={isAr ? 'البريد الإلكتروني' : 'Email'} value={patient.email || '--'} />
                        <ContactItem icon="call" label={isAr ? 'رقم الهاتف' : 'Phone'} value={patient.phone || (isAr ? 'غير مسجل' : 'Not set')} />
                        <ContactItem icon="cake" label={isAr ? 'تاريخ الميلاد' : 'Date of Birth'} value={patient.birthDate || '--'} />
                    </div>

                    {/* Medical History */}
                    <div className="space-y-3">
                        <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                            {isAr ? 'السجل الطبي (آخر الزيارات)' : 'Medical History (Recent Visits)'}
                        </h4>
                        {loading ? (
                            <div className="py-8 text-center text-xs text-slate-400">
                                {isAr ? 'جاري تحميل السجلات...' : 'Loading records...'}
                            </div>
                        ) : history.length === 0 ? (
                            <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 p-8 rounded-2xl text-center text-slate-400">
                                <span className="material-symbols-outlined text-4xl mb-2" aria-hidden="true">folder_off</span>
                                <p className="text-sm font-semibold">
                                    {isAr ? 'لا يوجد تاريخ مرضي مسجل' : 'No medical history recorded'}
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {history.map((h) => (
                                    <div
                                        key={h.id}
                                        className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 rounded-xl"
                                    >
                                        <div className="flex items-center justify-between gap-2 mb-2">
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                {isAr ? `د. ${h.doctorName}` : `Dr. ${h.doctorName}`}
                                            </p>
                                            <span className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/60 px-2.5 py-0.5 rounded-md tabular-nums">
                                                {h.date}
                                            </span>
                                        </div>
                                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                                            {h.doctorNotes || (isAr ? 'كشف طبي دوري' : 'Routine clinical checkup')}
                                        </p>
                                        {h.prescriptions?.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5">
                                                {h.prescriptions.map((p, j) => (
                                                    <span
                                                        key={j}
                                                        className="text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-lg"
                                                    >
                                                        {p.name}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-10 px-6 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl font-bold text-sm transition-colors"
                    >
                        {isAr ? 'إغلاق الملف' : 'Close Profile'}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}

function VitalsInput({ label, placeholder, value, onChange }) {
    return (
        <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">{label}</label>
            <input
                type="text"
                placeholder={placeholder}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                dir="ltr"
                className="w-full h-10 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 rounded-xl text-center font-semibold text-slate-800 dark:text-white text-xs outline-none focus:border-cyan-600 tabular-nums"
            />
        </div>
    );
}

function VitalCard({ icon, label, value, unit, color }) {
    const colors = {
        red: 'text-red-600 bg-red-50 dark:bg-red-950/50 dark:text-red-400',
        cyan: 'text-cyan-700 bg-cyan-50 dark:bg-cyan-950/50 dark:text-cyan-400',
        emerald: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-400',
        amber: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-400',
    };
    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 rounded-xl flex flex-col items-center text-center">
            <div className={`w-9 h-9 ${colors[color]} rounded-lg flex items-center justify-center mb-2`}>
                <span className="material-symbols-outlined text-lg" aria-hidden="true">{icon}</span>
            </div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</p>
            <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {value} <span className="text-[10px] text-slate-400 font-medium">{unit}</span>
            </p>
        </div>
    );
}

function ContactItem({ icon, label, value }) {
    return (
        <div className="flex items-center gap-3 p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800">
            <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 shrink-0">
                <span className="material-symbols-outlined text-lg" aria-hidden="true">{icon}</span>
            </div>
            <div className="min-w-0 flex-1">
                <p className="text-[11px] text-slate-400 font-semibold">{label}</p>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{value}</p>
            </div>
        </div>
    );
}
