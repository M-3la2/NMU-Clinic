import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../../firebase';
import { ref, onValue } from "../../services/supabaseDb";
import { useLanguage } from '../../contexts/LanguageContext';

export default function WaitingRoomDisplay() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [appointments, setAppointments] = useState([]);
    const [clock, setClock] = useState(new Date());

    const today = new Date().toISOString().split('T')[0];

    useEffect(() => {
        const timer = setInterval(() => setClock(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const unsub = onValue(ref(db, 'appointments'), (snap) => {
            const list = [];
            if (snap.exists()) {
                snap.forEach((child) => {
                    const d = child.val();
                    if (d.date === today && d.status !== 'cancelled' && d.status !== 'completed') {
                        list.push({ id: child.key, ...d });
                    }
                });
            }
            setAppointments(list.sort((a, b) => String(a.time || '').localeCompare(String(b.time || ''))));
        });
        return () => unsub();
    }, [today]);

    const nowServing = appointments.filter((a) => a.status === 'in-progress');
    const waiting = appointments.filter((a) => a.status !== 'in-progress');

    return (
        <div className="min-h-screen bg-[#0b1120] text-white p-6 sm:p-10 flex flex-col justify-between">
            {/* Top Bar */}
            <header className="flex items-center justify-between gap-4 pb-6 border-b border-slate-800">
                <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-cyan-600 flex items-center justify-center shadow-lg">
                        <span className="material-symbols-outlined text-3xl" aria-hidden="true">local_hospital</span>
                    </div>
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">NMU Clinic</h1>
                        <p className="text-sm text-cyan-400 font-semibold">
                            {isAr ? 'شاشة صالة الانتظار الحية' : 'Live Clinic Waiting Room Queue'}
                        </p>
                    </div>
                </div>

                <div className="text-end">
                    <p className="text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight">
                        {clock.toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    <p className="text-xs text-slate-400 tabular-nums">{today}</p>
                </div>
            </header>

            {/* Main Board */}
            <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 py-8">
                {/* Now Serving */}
                <section className="lg:col-span-7 bg-gradient-to-br from-cyan-900/70 to-slate-900 border border-cyan-700/40 rounded-3xl p-8 flex flex-col">
                    <div className="flex items-center gap-3 mb-6">
                        <span className="w-3 h-3 rounded-full bg-emerald-400" />
                        <h2 className="text-xl font-extrabold text-cyan-200 uppercase tracking-wider">
                            {isAr ? 'يدخل للكشف الآن' : 'Now Serving'}
                        </h2>
                    </div>

                    {nowServing.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-slate-400 py-12">
                            <span className="material-symbols-outlined text-6xl mb-3 opacity-30" aria-hidden="true">stethoscope</span>
                            <p className="text-lg font-semibold">
                                {isAr ? 'بانتظار استدعاء المريض التالي' : 'Waiting for next patient call'}
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {nowServing.map((appt, idx) => (
                                <div
                                    key={appt.id}
                                    className="p-6 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-between gap-4"
                                >
                                    <div className="flex items-center gap-5">
                                        <div className="w-16 h-16 rounded-2xl bg-emerald-500 text-slate-950 font-extrabold text-2xl flex items-center justify-center tabular-nums">
                                            #{idx + 1}
                                        </div>
                                        <div>
                                            <p className="text-2xl sm:text-3xl font-extrabold">{appt.patientName}</p>
                                            <p className="text-sm text-cyan-200 font-semibold mt-1">
                                                {isAr ? `د. ${appt.doctorName}` : `Dr. ${appt.doctorName}`}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-end">
                                        <span className="px-4 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 text-sm font-bold">
                                            {appt.roomName || (isAr ? 'غرفة الفحص' : 'Exam Room')}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* Up Next */}
                <section className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-3xl p-8 flex flex-col">
                    <h2 className="text-lg font-extrabold text-slate-300 uppercase tracking-wider mb-6">
                        {isAr ? 'قائمة الانتظار القادمة' : 'Up Next'} ({waiting.length})
                    </h2>

                    {waiting.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
                            {isAr ? 'لا يوجد مرضى في الانتظار حالياً' : 'Queue is currently empty'}
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {waiting.slice(0, 6).map((appt, i) => (
                                <div
                                    key={appt.id}
                                    className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700/60 flex items-center justify-between gap-3"
                                >
                                    <div className="flex items-center gap-3">
                                        <span className="w-9 h-9 rounded-xl bg-slate-700 text-cyan-300 font-extrabold text-sm flex items-center justify-center tabular-nums">
                                            {i + 1}
                                        </span>
                                        <div>
                                            <p className="font-bold text-base">{appt.patientName}</p>
                                            <p className="text-xs text-slate-400">
                                                {isAr ? `د. ${appt.doctorName}` : `Dr. ${appt.doctorName}`}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="text-sm font-bold text-cyan-400 tabular-nums" dir="ltr">
                                        {appt.time}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </main>

            <footer className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span>{isAr ? 'تحديث تلقائي لحظي • NMU Clinic' : 'Live auto-updating display • NMU Clinic'}</span>
                <Link to="/manager/dashboard" className="text-cyan-400 hover:underline font-semibold">
                    {isAr ? 'العودة للوحة التحكم' : 'Back to Dashboard'}
                </Link>
            </footer>
        </div>
    );
}
