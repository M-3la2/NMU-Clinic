import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export default function Modal({ isOpen, onClose, title, children, maxWidth = 'max-w-lg' }) {
    const [render, setRender] = useState(isOpen);
    const [isExiting, setIsExiting] = useState(false);
    const dialogRef = useRef(null);
    const openerRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            openerRef.current = document.activeElement;
            setRender(true);
            setIsExiting(false);
            document.body.style.overflow = 'hidden';
        } else if (render) {
            setIsExiting(true);
            const timer = setTimeout(() => {
                setRender(false);
                setIsExiting(false);
                document.body.style.overflow = '';
                openerRef.current?.focus?.();
            }, 180);
            return () => {
                clearTimeout(timer);
                document.body.style.overflow = '';
            };
        }
    }, [isOpen, render]);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                onClose?.();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        // Move focus inside dialog on open
        const focusTimer = setTimeout(() => {
            dialogRef.current?.focus();
        }, 20);
        return () => {
            clearTimeout(focusTimer);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, onClose]);

    if (!render) return null;

    const modalContent = (
        <div
            className={`fixed inset-0 z-[9999] flex items-center justify-center p-4 md:p-6 transition-opacity duration-200 bg-slate-950/50 backdrop-blur-sm ${isExiting ? 'opacity-0' : 'opacity-100'}`}
        >
            <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-label={title || 'Dialog'}
                tabIndex={-1}
                className={`bg-white dark:bg-slate-900 rounded-2xl w-full ${maxWidth} max-h-[85vh] border border-slate-200 dark:border-slate-800 shadow-2xl relative z-10 transition-all duration-200 flex flex-col focus:outline-none ${isExiting ? 'scale-95 opacity-0' : 'scale-100 opacity-100 animate-scale-in'}`}
            >
                <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                    {title && <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">{title}</h3>}
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close dialog"
                        className="w-10 h-10 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                    >
                        <span className="material-symbols-outlined text-xl" aria-hidden="true">close</span>
                    </button>
                </div>
                <div className="p-6 overflow-y-auto flex-1">
                    {children}
                </div>
            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
}
