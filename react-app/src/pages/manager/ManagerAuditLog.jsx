import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, onValue } from "../../services/supabaseDb";
import { useLanguage } from '../../contexts/LanguageContext';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';

export default function ManagerAuditLog() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');

    useEffect(() => {
        const unsub = onValue(ref(db, 'auditLogs'), (snap) => {
            const list = [];
            if (snap.exists()) {
                snap.forEach((child) => list.push({ id: child.key, ...child.val() }));
            }
            setLogs(list.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0)).slice(0, 150));
            setLoading(false);
        });
        return () => unsub();
    }, []);

    const filtered = logs.filter(
        (l) =>
            (l.action || '').toLowerCase().includes(search.toLowerCase()) ||
            (l.actorName || '').toLowerCase().includes(search.toLowerCase()) ||
            (l.details || '').toLowerCase().includes(search.toLowerCase())
    );

    const exportCSV = () => {
        const headers = ['Timestamp', 'Action', 'Actor', 'Role', 'Target', 'Details'];
        const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const csv = [
            headers.map(esc).join(','),
            ...filtered.map((l) => [l.timestamp, l.action, l.actorName, l.actorRole, l.target, l.details].map(esc).join(',')),
        ].join('\n');
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `PulseDesk-Audit-Log-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const actionBadge = (action) => {
        if ((action || '').includes('delete') || (action || '').includes('block')) return 'destructive';
        if ((action || '').includes('create') || (action || '').includes('approve')) return 'success';
        return 'primary';
    };

    return (
        <div className="space-y-6 pb-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'سجل المراجعة والأمان (Audit Log)' : 'Security Audit Trail'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {isAr
                            ? 'توثيق لحظي لجميع العمليات الحساسة في العيادة لضمان المساءلة والامتثال.'
                            : 'Real-time log of critical clinical, billing, and administrative actions.'}
                    </p>
                </div>
                <Button variant="secondary" size="sm" onClick={exportCSV}>
                    <span className="material-symbols-outlined text-base" aria-hidden="true">download</span>
                    <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
                </Button>
            </div>

            <Card className="overflow-hidden">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50/50 dark:bg-slate-800/30">
                    <div className="relative flex-1 max-w-md">
                        <span className="material-symbols-outlined text-[20px] absolute start-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden="true">
                            search
                        </span>
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={isAr ? 'بحث بالإجراء، المستخدم، أو التفاصيل...' : 'Filter by action, user, or details...'}
                            className="w-full h-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl ps-11 pe-4 text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-600"
                        />
                    </div>
                    <Badge variant="neutral">{filtered.length}</Badge>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-start min-w-[700px]">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 text-xs font-semibold border-b border-slate-100 dark:border-slate-800">
                                <th className="px-6 py-3.5 text-start">{isAr ? 'الوقت' : 'Timestamp'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'الحدث' : 'Action'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'المنفذ' : 'Actor'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'التفاصيل' : 'Details'}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                Array.from({ length: 4 }).map((_, i) => (
                                    <tr key={i}>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-28" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-6 w-24" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-28" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-48" /></td>
                                    </tr>
                                ))
                            ) : filtered.length === 0 ? (
                                <tr>
                                    <td colSpan={4}>
                                        <EmptyState
                                            icon="policy"
                                            title={isAr ? 'لا توجد أحداث مسجلة بعد' : 'No audit events recorded yet'}
                                            description={
                                                isAr
                                                    ? 'ستظهر العمليات الإدارية والطبية الحساسة هنا تلقائياً.'
                                                    : 'Critical administrative and clinical events will be logged here automatically.'
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                filtered.map((log) => (
                                    <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                        <td className="px-6 py-3.5 text-xs font-semibold text-slate-500 tabular-nums whitespace-nowrap">
                                            {log.timestamp ? new Date(log.timestamp).toLocaleString(isAr ? 'ar-EG' : 'en-US') : '--'}
                                        </td>
                                        <td className="px-6 py-3.5">
                                            <Badge variant={actionBadge(log.action)}>{log.action}</Badge>
                                        </td>
                                        <td className="px-6 py-3.5">
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">{log.actorName}</p>
                                            <p className="text-[11px] text-slate-400 uppercase">{log.actorRole}</p>
                                        </td>
                                        <td className="px-6 py-3.5 text-sm text-slate-600 dark:text-slate-300">
                                            {log.details || log.target || '--'}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
