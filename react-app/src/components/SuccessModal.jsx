import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

export default function SuccessModal({ isOpen, onClose, title, message }) {
    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e) => {
            if (e.key === 'Escape') onClose?.();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs animate-fade-in">
            <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title || 'تمت العملية بنجاح'}
                className="relative z-10 bg-white dark:bg-slate-900 rounded-2xl w-full max-w-sm shadow-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col items-center text-center animate-scale-in"
            >
                <div className="w-14 h-14 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-900/60 rounded-2xl flex items-center justify-center mb-4">
                    <span className="material-symbols-outlined text-3xl" aria-hidden="true">check_circle</span>
                </div>

                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mb-1.5">
                    {title || 'تمت العملية بنجاح'}
                </h3>

                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed mb-6">
                    {message}
                </p>

                <button
                    type="button"
                    onClick={onClose}
                    className="w-full h-11 bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white rounded-xl font-bold text-sm transition-colors"
                >
                    حسناً، فهمت
                </button>
            </div>
        </div>,
        document.body
    );
}
