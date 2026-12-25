import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '../contexts/LanguageContext';

export default function ConfirmModal({
    isOpen,
    onClose,
    onConfirm,
    title,
    message,
    confirmText,
    icon,
    theme = 'danger',
    loading,
}) {
    const { language } = useLanguage();
    const isAr = language === 'ar';
    const [render, setRender] = useState(isOpen);
    const [isExiting, setIsExiting] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setRender(true);
            setIsExiting(false);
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

    if (!render) return null;

    const themes = {
        danger: {
            iconBg: 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 border-red-200/70 dark:border-red-900/60',
            buttonBg: 'bg-red-600 hover:bg-red-700',
        },
        warning: {
            iconBg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-200/70 dark:border-amber-900/60',
            buttonBg: 'bg-amber-600 hover:bg-amber-700',
        },
        primary: {
            iconBg: 'bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-400 border-cyan-200/70 dark:border-cyan-900/60',
            buttonBg: 'bg-cyan-700 hover:bg-cyan-800',
        },
    };

    const currentTheme = themes[theme] || themes.danger;

    return createPortal(
        <div
            className={`fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs transition-opacity duration-200 ${
                isExiting ? 'opacity-0' : 'opacity-100'
            }`}
        >
            <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
            <div
                role="alertdialog"
                aria-modal="true"
                aria-label={title}
                className={`relative z-10 bg-white dark:bg-slate-900 rounded-2xl w-full max-w-sm p-6 text-center border border-slate-200 dark:border-slate-800 shadow-2xl transition-all duration-200 ${
                    isExiting ? 'scale-95 opacity-0' : 'scale-100 opacity-100 animate-scale-in'
                }`}
            >
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 border ${currentTheme.iconBg}`}>
                    <span className="material-symbols-outlined text-3xl" aria-hidden="true">
                        {icon || 'warning'}
                    </span>
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mb-2">{title}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">{message}</p>
                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={loading}
                        className={`flex-1 h-11 text-white rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-60 ${currentTheme.buttonBg}`}
                    >
                        {loading ? (
                            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            confirmText
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 h-11 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                        {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
