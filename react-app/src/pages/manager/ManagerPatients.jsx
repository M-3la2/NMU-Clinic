import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, get, update, remove } from "../../services/supabaseDb";
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import ViewPatientModal from '../../components/ViewPatientModal';
import EditPatientModal from '../../components/EditPatientModal';
import ConfirmModal from '../../components/ConfirmModal';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';

export default function ManagerPatients() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [patients, setPatients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    const [viewModal, setViewModal] = useState({ isOpen: false, data: null });
    const [editModal, setEditModal] = useState({ isOpen: false, data: null });
    const [deleteModal, setDeleteModal] = useState({ isOpen: false, data: null });

    const [editForm, setEditForm] = useState({ fullName: '', phone: '' });
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        fetchPatients();
    }, []);

    const fetchPatients = async () => {
        setLoading(true);
        try {
            const snapshot = await get(ref(db, 'users'));
            const results = [];
            if (snapshot.exists()) {
                snapshot.forEach((child) => {
                    if (child.val().role === 'patient') {
                        results.push({ id: child.key, ...child.val() });
                    }
                });
            }
            setPatients(results);
        } catch (error) {
            console.error('Error fetching patients:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        setActionLoading(true);
        try {
            await update(ref(db, `users/${editModal.data.id}`), {
                fullName: editForm.fullName,
                phone: editForm.phone,
            });
            setPatients(
                patients.map((p) =>
                    p.id === editModal.data.id ? { ...p, fullName: editForm.fullName, phone: editForm.phone } : p
                )
            );
            setEditModal({ isOpen: false, data: null });
            toast.success(isAr ? 'تم تحديث بيانات المريض بنجاح' : 'Patient updated successfully');
        } catch (error) {
            console.error(error);
            toast.error(isAr ? 'حدث خطأ أثناء التحديث.' : 'Failed to update patient.');
        } finally {
            setActionLoading(false);
        }
    };

    const handleDelete = async () => {
        setActionLoading(true);
        try {
            await remove(ref(db, `users/${deleteModal.data.id}`));
            setPatients(patients.filter((p) => p.id !== deleteModal.data.id));
            setDeleteModal({ isOpen: false, data: null });
            toast.success(isAr ? 'تم حذف المريض بنجاح' : 'Patient deleted');
        } catch (error) {
            console.error(error);
            toast.error(isAr ? 'حدث خطأ أثناء الحذف.' : 'Failed to delete patient.');
        } finally {
            setActionLoading(false);
        }
    };

    const filteredPatients = patients.filter(
        (p) =>
            (p.fullName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (p.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (p.phone || '').includes(searchTerm)
    );

    return (
        <div className="space-y-6 pb-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'سجل المرضى' : 'Patient Directory'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {isAr ? 'إدارة ومتابعة جميع المرضى المسجلين في النظام.' : 'Manage and review all registered clinic patients.'}
                    </p>
                </div>
                <Button variant="secondary" onClick={() => window.print()}>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">print</span>
                    <span>{isAr ? 'طباعة السجل' : 'Print Directory'}</span>
                </Button>
            </div>

            <Card className="overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50/50 dark:bg-slate-800/30">
                    <div className="relative flex-1 max-w-md">
                        <span className="material-symbols-outlined text-[20px] absolute start-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden="true">
                            search
                        </span>
                        <input
                            type="text"
                            placeholder={isAr ? 'بحث بالاسم، البريد، أو رقم الهاتف...' : 'Search by name, email, or phone...'}
                            aria-label={isAr ? 'بحث عن مريض' : 'Search patients'}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full h-11 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl ps-11 pe-4 text-sm focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 outline-none transition-colors text-slate-900 dark:text-white"
                        />
                    </div>
                    <Badge variant="neutral">
                        {filteredPatients.length} {isAr ? 'مريض' : 'patients'}
                    </Badge>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-start min-w-[680px]">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 text-xs font-semibold border-b border-slate-100 dark:border-slate-800">
                                <th className="px-6 py-3.5 text-start">{isAr ? 'المريض' : 'Patient'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'معلومات الاتصال' : 'Contact Info'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'تاريخ التسجيل' : 'Registered'}</th>
                                <th className="px-6 py-3.5 text-end">{isAr ? 'إجراءات' : 'Actions'}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                Array.from({ length: 4 }).map((_, i) => (
                                    <tr key={i}>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-40" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-48" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-24" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-9 w-28 ms-auto" /></td>
                                    </tr>
                                ))
                            ) : filteredPatients.length === 0 ? (
                                <tr>
                                    <td colSpan={4}>
                                        <EmptyState
                                            icon="groups"
                                            title={isAr ? 'لا يوجد مرضى مطابقون للبحث' : 'No matching patients'}
                                            description={isAr ? 'تحقق من الاسم أو رقم الهاتف وجرب مجدداً.' : 'Check the name or phone number and try again.'}
                                        />
                                    </td>
                                </tr>
                            ) : (
                                filteredPatients.map((p) => {
                                    const initials = (p.fullName || 'P')
                                        .split(' ')
                                        .slice(0, 2)
                                        .map((n) => n[0])
                                        .join('')
                                        .toUpperCase();
                                    return (
                                        <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 font-bold text-xs flex items-center justify-center shrink-0">
                                                        {initials}
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-slate-900 dark:text-white">{p.fullName}</p>
                                                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                                            {isAr ? 'ملف نشط' : 'Active'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{p.email}</p>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums" dir="ltr">
                                                    {p.phone || (isAr ? 'غير مسجل' : 'Not provided')}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
                                                {p.createdAt
                                                    ? new Date(p.createdAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')
                                                    : isAr
                                                    ? 'قديماً'
                                                    : 'Legacy'}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setViewModal({ isOpen: true, data: p })}
                                                        aria-label={isAr ? `عرض ملف ${p.fullName}` : `View ${p.fullName}`}
                                                        className="w-9 h-9 flex items-center justify-center text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 hover:bg-cyan-700 hover:text-white rounded-xl transition-colors"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">visibility</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setEditForm({ fullName: p.fullName, phone: p.phone || '' });
                                                            setEditModal({ isOpen: true, data: p });
                                                        }}
                                                        aria-label={isAr ? `تعديل ${p.fullName}` : `Edit ${p.fullName}`}
                                                        className="w-9 h-9 flex items-center justify-center text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-cyan-700 hover:text-white rounded-xl transition-colors"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteModal({ isOpen: true, data: p })}
                                                        aria-label={isAr ? `حذف ${p.fullName}` : `Delete ${p.fullName}`}
                                                        className="w-9 h-9 flex items-center justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 hover:bg-red-600 hover:text-white rounded-xl transition-colors"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            <ViewPatientModal isOpen={viewModal.isOpen} patient={viewModal.data} onClose={() => setViewModal({ isOpen: false, data: null })} />

            <EditPatientModal
                isOpen={editModal.isOpen}
                onClose={() => setEditModal({ isOpen: false, data: null })}
                onSubmit={handleUpdate}
                editForm={editForm}
                setEditForm={setEditForm}
                actionLoading={actionLoading}
            />

            <ConfirmModal
                isOpen={deleteModal.isOpen}
                onClose={() => setDeleteModal({ isOpen: false, data: null })}
                onConfirm={handleDelete}
                title={isAr ? 'تأكيد الحذف' : 'Confirm Deletion'}
                message={
                    deleteModal.data
                        ? isAr
                            ? `هل أنت متأكد من حذف المريض ${deleteModal.data.fullName} نهائياً؟`
                            : `Are you sure you want to permanently delete ${deleteModal.data.fullName}?`
                        : ''
                }
                confirmText={isAr ? 'نعم، احذف المريض' : 'Delete Patient'}
                icon="warning"
                theme="danger"
                loading={actionLoading}
            />
        </div>
    );
}
