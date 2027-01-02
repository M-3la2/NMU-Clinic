import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { db } from '../firebase';
import { ref, update, onValue } from "../services/supabaseDb";
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

export default function NotificationBell() {
    const { currentUser } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [notifications, setNotifications] = useState([]);
    const [isOpen, setIsOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const bellRef = useRef(null);
    const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });

    useEffect(() => {
        if (!currentUser) return;

        const notifRef = ref(db, 'notifications');
        const unsub = onValue(notifRef, (snap) => {
            if (snap.exists()) {
                const list = [];
                snap.forEach((child) => {
                    const data = child.val();
                    if (data.userId === currentUser.uid) {
                        list.push({ id: child.key, ...data });
                    }
                });
                const sorted = list.sort((a, b) => new Date(b.date) - new Date(a.date));
                setNotifications(sorted);
                setUnreadCount(sorted.filter((n) => !n.isRead).length);
            } else {
                setNotifications([]);
                setUnreadCount(0);
            }
        });

        return () => unsub();
    }, [currentUser]);

    const markAllRead = async () => {
        try {
            const updates = {};
            notifications.forEach((n) => {
                if (!n.isRead) updates[`notifications/${n.id}/isRead`] = true;
            });
            if (Object.keys(updates).length > 0) {
                await update(ref(db), updates);
            }
            setUnreadCount(0);
            setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        } catch (err) {
            console.error(err);
        }
    };

    const handleToggle = () => {
        if (!isOpen && bellRef.current) {
            const rect = bellRef.current.getBoundingClientRect();
            const width = 320;
            const computedLeft = Math.min(
                Math.max(12, isAr ? rect.left : rect.right - width),
                window.innerWidth - width - 12
            );
            setDropdownPos({
                top: rect.bottom + 8,
                left: computedLeft,
            });
            markAllRead();
        }
        setIsOpen((prev) => !prev);
    };

    useEffect(() => {
        if (!isOpen) return;
        const handleClick = (e) => {
            if (bellRef.current && !bellRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        const handleKey = (e) => {
            if (e.key === 'Escape') setIsOpen(false);
        };
        const timer = setTimeout(() => {
            document.addEventListener('click', handleClick);
            document.addEventListener('keydown', handleKey);
        }, 0);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('click', handleClick);
            document.removeEventListener('keydown', handleKey);
        };
    }, [isOpen]);

    return (
        <>
            <button
                ref={bellRef}
                type="button"
                onClick={handleToggle}
                aria-label={isAr ? `التنبيهات (${unreadCount} غير مقروء)` : `Notifications (${unreadCount} unread)`}
                aria-expanded={isOpen}
                className="relative w-11 h-11 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-cyan-700 dark:hover:text-cyan-400 hover:border-cyan-300 dark:hover:border-cyan-800 transition-colors shadow-xs"
            >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">notifications</span>
                {unreadCount > 0 && (
                    <span
                        aria-live="polite"
                        className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 bg-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums"
                    >
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {isOpen &&
                createPortal(
                    <div
                        role="region"
                        aria-label={isAr ? 'قائمة التنبيهات' : 'Notifications list'}
                        className="fixed w-80 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 z-[9999] overflow-hidden animate-fade-in"
                        style={{ top: dropdownPos.top, left: dropdownPos.left }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50">
                            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                                {isAr ? 'التنبيهات' : 'Notifications'}
                            </h4>
                            <span className="text-[11px] font-bold text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/60 px-2 py-0.5 rounded-md tabular-nums">
                                {unreadCount} {isAr ? 'جديد' : 'new'}
                            </span>
                        </div>
                        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                            {notifications.length === 0 ? (
                                <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs font-medium">
                                    {isAr ? 'لا توجد تنبيهات حالياً' : 'No notifications yet'}
                                </div>
                            ) : (
                                notifications.map((n) => (
                                    <div
                                        key={n.id}
                                        className={`p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                                            !n.isRead ? 'bg-cyan-50/40 dark:bg-cyan-950/20' : ''
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-2 mb-1">
                                            <h5 className="font-bold text-slate-900 dark:text-white text-xs">{n.title}</h5>
                                            <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                                                {new Date(n.date).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                })}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{n.message}</p>
                                    </div>
                                ))
                            )}
                        </div>
                        <div className="p-2.5 bg-slate-50 dark:bg-slate-800/50 text-center border-t border-slate-100 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-400 transition-colors"
                            >
                                {isAr ? 'إغلاق' : 'Close'}
                            </button>
                        </div>
                    </div>,
                    document.body
                )}
        </>
    );
}
