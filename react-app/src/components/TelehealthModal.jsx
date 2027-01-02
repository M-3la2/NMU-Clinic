import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '../contexts/LanguageContext';

export default function TelehealthModal({ isOpen, onClose, appointment, userDisplayName }) {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e) => {
            if (e.key === 'Escape') onClose?.();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    if (!isOpen || !appointment) return null;

    const safeRoom = `PulseDeskVisit-${String(appointment.id || 'room').replace(/[^a-zA-Z0-9]/g, '').slice(-12)}`;
    const encodedName = encodeURIComponent(userDisplayName || 'PulseDesk Participant');
    const jitsiUrl = `https://meet.jit.si/${safeRoom}#userInfo.displayName="${encodedName}"&config.prejoinPageEnabled=false&config.startWithAudioMuted=false`;

    return createPortal(
        <div className="fixed inset-0 z-[10000] bg-slate-950/85 backdrop-blur-sm flex flex-col p-3 sm:p-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col flex-1 shadow-2xl max-w-6xl w-full mx-auto">
                {/* Header */}
                <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-xl" aria-hidden="true">videocam</span>
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-sm font-extrabold text-white truncate">
                                {isAr ? 'جلسة كشف عن بُعد (Telehealth)' : 'Live Telehealth Consultation'}
                            </h3>
                            <p className="text-xs text-slate-400 truncate">
                                {appointment.patientName} • {isAr ? `د. ${appointment.doctorName}` : `Dr. ${appointment.doctorName}`} • {appointment.date} {appointment.time}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <a
                            href={jitsiUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                            <span className="material-symbols-outlined text-base" aria-hidden="true">open_in_new</span>
                            <span className="hidden sm:inline">{isAr ? 'فتح في تبويب مستقل' : 'Open in New Tab'}</span>
                        </a>
                        <button
                            type="button"
                            onClick={onClose}
                            className="h-9 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                            <span className="material-symbols-outlined text-base" aria-hidden="true">call_end</span>
                            <span>{isAr ? 'إنهاء المكالمة' : 'Leave Call'}</span>
                        </button>
                    </div>
                </div>

                {/* Embedded Video Frame */}
                <div className="flex-1 bg-black relative">
                    <iframe
                        src={jitsiUrl}
                        title="PulseDesk Telehealth Video Call"
                        allow="camera; microphone; fullscreen; display-capture; autoplay"
                        className="w-full h-full border-0"
                    />
                </div>
            </div>
        </div>,
        document.body
    );
}
