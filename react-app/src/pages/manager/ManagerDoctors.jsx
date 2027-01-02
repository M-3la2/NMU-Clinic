import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, get, remove, update } from "../../services/supabaseDb";
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import ConfirmModal from '../../components/ConfirmModal';
import Modal from '../../components/Modal';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';

export default function ManagerDoctors() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    const [deleteModal, setDeleteModal] = useState({ isOpen: false, data: null });
    const [editModal, setEditModal] = useState({ isOpen: false, data: null });
    const [editForm, setEditForm] = useState({ fullName: '', phone: '', specialization: '' });
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        fetchDoctors();
    }, []);

    const fetchDoctors = async () => {
        setLoading(true);
        try {
            const snapshot = await get(ref(db, 'users'));
            const results = [];
            if (snapshot.exists()) {
                snapshot.forEach((child) => {
                    const userData = child.val();
                    if (userData.role && userData.role.toLowerCase() === 'doctor') {
                        results.push({ id: child.key, ...userData });
                    }
                });
            }
            setDoctors(results);
        } catch (error) {
            console.error('Error fetching doctors:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteModal.data) return;
        setActionLoading(true);
        try {
            await remove(ref(db, `users/${deleteModal.data.id}`));
            setDoctors(doctors.filter((d) => d.id !== deleteModal.data.id));
            setDeleteModal({ isOpen: false, data: null });
            toast.success(isAr ? 'تم حذف حساب الطبيب بنجاح' : 'Doctor account deleted');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر حذف حساب الطبيب' : 'Failed to delete doctor');
        } finally {
            setActionLoading(false);
        }
    };

    const handleEditSubmit = async (e) => {
        e.preventDefault();
        setActionLoading(true);
        try {
            const updated = {
                fullName: editForm.fullName,
                phone: editForm.phone,
                specialization: editForm.specialization || (isAr ? 'ممارس عام' : 'General Practitioner'),
            };
            await update(ref(db, `users/${editModal.data.id}`), updated);
            setDoctors(doctors.map((d) => (d.id === editModal.data.id ? { ...d, ...updated } : d)));
            setEditModal({ isOpen: false, data: null });
            toast.success(isAr ? 'تم تحديث بيانات الطبيب بنجاح' : 'Doctor details updated');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر تحديث بيانات الطبيب' : 'Failed to update doctor');
        } finally {
            setActionLoading(false);
        }
    };

    const filteredDoctors = doctors.filter(
        (d) =>
            d.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            d.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            d.specialization?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="space-y-6 pb-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'إدارة الكادر الطبي' : 'Medical Staff'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {isAr ? 'عرض وإدارة الأطباء المسجلين وتخصصاتهم في العيادة.' : 'View and manage registered doctors and their specialties.'}
                    </p>
                </div>
                <div className="relative w-full sm:w-80">
                    <span className="material-symbols-outlined text-[20px] absolute start-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden="true">
                        search
                    </span>
                    <input
                        type="text"
                        placeholder={isAr ? 'بحث بالاسم، التخصص، أو البريد...' : 'Search by name, specialty, or email...'}
                        aria-label={isAr ? 'بحث عن طبيب' : 'Search doctors'}
                        className="w-full h-11 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 ps-11 pe-4 rounded-xl text-sm focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 outline-none transition-colors text-slate-900 dark:text-white shadow-xs"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-start min-w-[680px]">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 text-xs font-semibold border-b border-slate-100 dark:border-slate-800">
                                <th className="px-6 py-3.5 text-start">{isAr ? 'الطبيب' : 'Doctor'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'التخصص' : 'Specialty'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'رقم الهاتف' : 'Phone'}</th>
                                <th className="px-6 py-3.5 text-end">{isAr ? 'إجراءات' : 'Actions'}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                Array.from({ length: 4 }).map((_, i) => (
                                    <tr key={i}>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-44" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-6 w-28" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-24" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-9 w-20 ms-auto" /></td>
                                    </tr>
                                ))
                            ) : filteredDoctors.length === 0 ? (
                                <tr>
                                    <td colSpan={4}>
                                        <EmptyState
                                            icon="stethoscope"
                                            title={isAr ? 'لا يوجد أطباء مطابقون' : 'No doctors found'}
                                            description={
                                                isAr
                                                    ? 'جرب تعديل كلمة البحث أو أضف طبيباً جديداً من صفحة إضافة مستخدم.'
                                                    : 'Try another search query or add a new doctor from Add User.'
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                filteredDoctors.map((doctor) => {
                                    const initials = (doctor.fullName || 'DR')
                                        .split(' ')
                                        .slice(0, 2)
                                        .map((n) => n[0])
                                        .join('')
                                        .toUpperCase();
                                    return (
                                        <tr key={doctor.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 font-bold text-xs flex items-center justify-center shrink-0">
                                                        {initials}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{doctor.fullName}</p>
                                                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{doctor.email}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <Badge variant="primary">
                                                    {doctor.specialization || (isAr ? 'ممارس عام' : 'General Practitioner')}
                                                </Badge>
                                            </td>
                                            <td className="px-6 py-4 text-sm font-semibold text-slate-700 dark:text-slate-300 tabular-nums" dir="ltr">
                                                {doctor.phone || '---'}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        aria-label={isAr ? `تعديل د. ${doctor.fullName}` : `Edit Dr. ${doctor.fullName}`}
                                                        onClick={() => {
                                                            setEditForm({
                                                                fullName: doctor.fullName || '',
                                                                phone: doctor.phone || '',
                                                                specialization: doctor.specialization || '',
                                                            });
                                                            setEditModal({ isOpen: true, data: doctor });
                                                        }}
                                                        className="w-9 h-9 flex items-center justify-center text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-cyan-700 hover:text-white rounded-xl transition-colors"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label={isAr ? `حذف د. ${doctor.fullName}` : `Delete Dr. ${doctor.fullName}`}
                                                        onClick={() => setDeleteModal({ isOpen: true, data: doctor })}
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

            <ConfirmModal
                isOpen={deleteModal.isOpen}
                onClose={() => setDeleteModal({ isOpen: false, data: null })}
                onConfirm={handleDelete}
                title={isAr ? 'حذف طبيب' : 'Delete Doctor'}
                message={
                    isAr
                        ? `هل أنت متأكد من حذف الحساب الخاص بـ د. ${deleteModal.data?.fullName}؟ لا يمكن التراجع عن هذا الإجراء.`
                        : `Are you sure you want to permanently delete Dr. ${deleteModal.data?.fullName}? This action cannot be undone.`
                }
                confirmText={isAr ? 'نعم، احذف الحساب' : 'Delete Account'}
                loading={actionLoading}
            />

            <Modal
                isOpen={editModal.isOpen}
                onClose={() => setEditModal({ isOpen: false, data: null })}
                title={isAr ? 'تعديل بيانات الطبيب' : 'Edit Doctor Details'}
                maxWidth="max-w-md"
            >
                <form onSubmit={handleEditSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'الاسم الكامل' : 'Full Name'}
                        </label>
                        <input
                            type="text"
                            required
                            value={editForm.fullName}
                            onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                            className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 text-sm font-semibold text-slate-900 dark:text-white"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'التخصص' : 'Specialty'}
                        </label>
                        <input
                            type="text"
                            value={editForm.specialization}
                            onChange={(e) => setEditForm({ ...editForm, specialization: e.target.value })}
                            placeholder={isAr ? 'مثال: استشاري قلب' : 'e.g. Cardiology Consultant'}
                            className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 text-sm font-semibold text-slate-900 dark:text-white"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'رقم الهاتف' : 'Phone Number'}
                        </label>
                        <input
                            type="text"
                            value={editForm.phone}
                            onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                            dir="ltr"
                            className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 text-sm font-semibold text-slate-900 dark:text-white tabular-nums"
                        />
                    </div>
                    <Button type="submit" disabled={actionLoading} className="w-full mt-2">
                        {actionLoading ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ التغييرات' : 'Save Changes'}
                    </Button>
                </form>
            </Modal>
        </div>
    );
}
