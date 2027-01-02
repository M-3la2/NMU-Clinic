import React, { useEffect, useMemo, useRef, useState } from 'react';
import { db } from '../../firebase';
import { ref, onValue, push, set } from "../../services/supabaseDb";
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import toast from 'react-hot-toast';
import { Button, Card, EmptyState } from '../../components/ui';

export default function MessagesPage() {
    const { currentUser, userRole, userProfile } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [contacts, setContacts] = useState([]);
    const [selectedContact, setSelectedContact] = useState(null);
    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState('');
    const [sending, setSending] = useState(false);
    const bottomRef = useRef(null);

    // Load counterpart contacts (Patients see Doctors; Doctors see Patients)
    useEffect(() => {
        if (!currentUser) return;
        const targetRole = userRole === 'doctor' ? 'patient' : 'doctor';
        const unsub = onValue(ref(db, 'users'), (snap) => {
            const list = [];
            if (snap.exists()) {
                snap.forEach((child) => {
                    const u = child.val();
                    if (u.role === targetRole) {
                        list.push({ id: child.key, ...u });
                    }
                });
            }
            setContacts(list);
            setSelectedContact((prev) => prev || list[0] || null);
        });
        return () => unsub();
    }, [currentUser, userRole]);

    const threadId = useMemo(() => {
        if (!currentUser || !selectedContact) return null;
        return [currentUser.uid, selectedContact.id].sort().join('__');
    }, [currentUser, selectedContact]);

    useEffect(() => {
        if (!threadId) {
            setMessages([]);
            return;
        }
        const unsub = onValue(ref(db, `messages/${threadId}`), (snap) => {
            const list = [];
            if (snap.exists()) {
                snap.forEach((child) => list.push({ id: child.key, ...child.val() }));
            }
            setMessages(list.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0)));
            setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
        });
        return () => unsub();
    }, [threadId]);

    const handleSend = async (e) => {
        e.preventDefault();
        const text = draft.trim();
        if (!text || !threadId || !selectedContact) return;
        setSending(true);
        try {
            await set(push(ref(db, `messages/${threadId}`)), {
                senderId: currentUser.uid,
                senderName: userProfile?.fullName || 'User',
                senderRole: userRole,
                text,
                createdAt: new Date().toISOString(),
            });

            await set(push(ref(db, 'notifications')), {
                userId: selectedContact.id,
                title: isAr ? `رسالة جديدة من ${userProfile?.fullName}` : `New message from ${userProfile?.fullName}`,
                message: text.slice(0, 90),
                date: new Date().toISOString(),
                isRead: false,
                type: 'message',
            });

            setDraft('');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر إرسال الرسالة' : 'Failed to send message');
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="space-y-6 pb-8">
            <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {isAr ? 'الرسائل الطبية الآمنة' : 'Secure Clinical Messaging'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr
                        ? 'تواصل مباشر وموثّق للمتابعة بعد الكشف داخل منظومة العيادة.'
                        : 'Direct, in-portal follow-up communication between patients and clinicians.'}
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[540px]">
                {/* Contact Sidebar */}
                <Card className="lg:col-span-4 p-4 flex flex-col">
                    <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-2 mb-3">
                        {userRole === 'doctor'
                            ? isAr ? 'المرضى' : 'Patients'
                            : isAr ? 'الأطباء' : 'Doctors'}
                    </h2>

                    {contacts.length === 0 ? (
                        <EmptyState
                            icon="forum"
                            title={isAr ? 'لا توجد جهات اتصال بعد' : 'No contacts available'}
                        />
                    ) : (
                        <div className="space-y-1.5 overflow-y-auto max-h-[480px]">
                            {contacts.map((c) => {
                                const active = selectedContact?.id === c.id;
                                const initials = (c.fullName || 'U').slice(0, 2).toUpperCase();
                                return (
                                    <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => setSelectedContact(c)}
                                        className={`w-full flex items-center gap-3 p-3 rounded-xl text-start transition-colors border ${
                                            active
                                                ? 'bg-cyan-50 dark:bg-cyan-950/60 border-cyan-200 dark:border-cyan-800 text-cyan-900 dark:text-cyan-200'
                                                : 'bg-transparent border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                                        }`}
                                    >
                                        <div className="w-10 h-10 rounded-xl bg-cyan-100 dark:bg-cyan-900/50 text-cyan-800 dark:text-cyan-300 font-bold text-xs flex items-center justify-center shrink-0">
                                            {initials}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-bold truncate">
                                                {c.role === 'doctor' ? (isAr ? `د. ${c.fullName}` : `Dr. ${c.fullName}`) : c.fullName}
                                            </p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                                {c.specialization || c.email}
                                            </p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </Card>

                {/* Conversation Thread */}
                <Card className="lg:col-span-8 flex flex-col overflow-hidden">
                    {selectedContact ? (
                        <>
                            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                <div>
                                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                        {selectedContact.role === 'doctor'
                                            ? isAr ? `د. ${selectedContact.fullName}` : `Dr. ${selectedContact.fullName}`
                                            : selectedContact.fullName}
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        {selectedContact.specialization || selectedContact.email}
                                    </p>
                                </div>
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                    {isAr ? 'مشفّر داخل العيادة' : 'In-Portal Secure'}
                                </span>
                            </div>

                            <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[400px] bg-slate-50/50 dark:bg-[#0b1120]">
                                {messages.length === 0 ? (
                                    <EmptyState
                                        icon="chat_bubble_outline"
                                        title={isAr ? 'ابدأ المحادثة' : 'Start the conversation'}
                                        description={isAr ? 'أرسل رسالة متابعة طبية آمنة الآن.' : 'Send a secure follow-up message below.'}
                                    />
                                ) : (
                                    messages.map((m) => {
                                        const mine = m.senderId === currentUser.uid;
                                        return (
                                            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                                                <div
                                                    className={`max-w-[78%] px-4 py-2.5 rounded-2xl text-sm ${
                                                        mine
                                                            ? 'bg-cyan-700 text-white'
                                                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
                                                    }`}
                                                >
                                                    <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
                                                    <p className={`text-[10px] mt-1 tabular-nums ${mine ? 'text-cyan-100/80' : 'text-slate-400'}`}>
                                                        {m.createdAt
                                                            ? new Date(m.createdAt).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
                                                                  hour: '2-digit',
                                                                  minute: '2-digit',
                                                              })
                                                            : ''}
                                                    </p>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                                <div ref={bottomRef} />
                            </div>

                            <form onSubmit={handleSend} className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                                <input
                                    type="text"
                                    value={draft}
                                    onChange={(e) => setDraft(e.target.value)}
                                    placeholder={isAr ? 'اكتب رسالتك هنا...' : 'Type your message...'}
                                    className="flex-1 h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-600"
                                />
                                <Button type="submit" disabled={sending || !draft.trim()}>
                                    <span className="material-symbols-outlined text-lg" aria-hidden="true">send</span>
                                    <span>{isAr ? 'إرسال' : 'Send'}</span>
                                </Button>
                            </form>
                        </>
                    ) : (
                        <div className="flex-1 flex items-center justify-center">
                            <EmptyState icon="forum" title={isAr ? 'اختر محادثة للبدء' : 'Select a contact to message'} />
                        </div>
                    )}
                </Card>
            </div>
        </div>
    );
}
