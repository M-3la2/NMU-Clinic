import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '../contexts/LanguageContext';

export default function EditPatientModal({ isOpen, onClose, onSubmit, editForm, setEditForm, actionLoading }) {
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

    return createPortal(
        <div
            className={`fixed inset-0 z-[9999] flex items-center justify-center p-4 transition-opacity duration-200 bg-slate-950/50 backdrop-blur-xs overflow-y-auto ${
                isExiting ? 'opacity-0' : 'opacity-100'
            }`}
        >
            <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
            <div
                role="dialog"
                aria-modal="true"
                aria-label="تعديل بيانات المريض"
                className={`relative z-10 bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-800 shadow-2xl transition-all duration-200 my-auto ${
                    isExiting ? 'scale-95 opacity-0' : 'scale-100 opacity-100 animate-scale-in'
                }`}
            >
                <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 rounded-xl flex items-center justify-center">
                            <span className="material-symbols-outlined text-xl" aria-hidden="true">edit_square</span>
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                            {isAr ? 'تعديل بيانات المريض' : 'Edit Patient Details'}
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="إغلاق"
                        className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                    >
                        <span className="material-symbols-outlined text-xl" aria-hidden="true">close</span>
                    </button>
                </div>

                <form onSubmit={onSubmit} className="space-y-4">
                    <div>
                        <label htmlFor="edit-patient-name" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'الاسم الكامل للمريض' : 'Patient Full Name'}
                        </label>
                        <div className="relative">
                            <span className="material-symbols-outlined text-lg text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">
                                person
                            </span>
                            <input
                                id="edit-patient-name"
                                type="text"
                                required
                                value={editForm.fullName}
                                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 ps-10 pe-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 outline-none transition-colors text-sm font-semibold text-slate-900 dark:text-white"
                                placeholder="أدخل الاسم الكامل..."
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="edit-patient-phone" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'رقم هاتف التواصل' : 'Phone Number'}
                        </label>
                        <div className="relative">
                            <span className="material-symbols-outlined text-lg text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">
                                call
                            </span>
                            <input
                                id="edit-patient-phone"
                                type="text"
                                value={editForm.phone}
                                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 ps-10 pe-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 outline-none transition-colors text-sm font-semibold text-slate-900 dark:text-white tabular-nums"
                                dir="ltr"
                                placeholder="01XXXXXXXXX"
                            />
                        </div>
                    </div>

                    <div className="pt-3 flex gap-3">
                        <button
                            type="submit"
                            disabled={actionLoading}
                            className="flex-1 h-11 bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                        >
                            {actionLoading ? (
                                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                isAr ? 'حفظ التغييرات' : 'Save Changes'
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="h-11 px-5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl font-semibold text-sm hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                        >
                            {isAr ? 'إلغاء' : 'Cancel'}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
