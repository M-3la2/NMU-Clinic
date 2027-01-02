import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, push, update, remove, onValue } from "../../services/supabaseDb";
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import Modal from '../../components/Modal';
import ConfirmModal from '../../components/ConfirmModal';
import { getDrugInfo, getSymptomRecommendations } from '../../services/ai_service';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';

export default function ManagerInventory() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [inventory, setInventory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);

    const [addModal, setAddModal] = useState(false);
    const [editModal, setEditModal] = useState({ isOpen: false, data: null });
    const [deleteModal, setDeleteModal] = useState({ isOpen: false, data: null });
    const [aiModal, setAiModal] = useState({ isOpen: false, data: null, result: null, loading: false });
    const [form, setForm] = useState({ name: '', category: '', stock: 0 });

    const [aiSearchQuery, setAiSearchQuery] = useState('');
    const [aiSearchResult, setAiSearchResult] = useState(null);
    const [aiSearchLoading, setAiSearchLoading] = useState(false);
    const [showAiSearch, setShowAiSearch] = useState(false);

    useEffect(() => {
        const invRef = ref(db, 'inventory');
        const unsub = onValue(invRef, (snap) => {
            if (snap.exists()) {
                const list = [];
                snap.forEach((child) => {
                    list.push({ id: child.key, ...child.val() });
                });
                setInventory(list);
            } else {
                setInventory([]);
            }
            setLoading(false);
        });
        return () => unsub();
    }, []);

    const handleAdd = async (e) => {
        e.preventDefault();
        setActionLoading(true);
        try {
            await push(ref(db, 'inventory'), { ...form, stock: Number(form.stock) || 0 });
            setAddModal(false);
            toast.success(isAr ? `تم إضافة ${form.name} للمخزون بنجاح` : `${form.name} added to inventory`);
            setForm({ name: '', category: '', stock: 0 });
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر إضافة الصنف' : 'Failed to add item');
        } finally {
            setActionLoading(false);
        }
    };

    const handleEdit = async (e) => {
        e.preventDefault();
        setActionLoading(true);
        try {
            await update(ref(db, `inventory/${editModal.data.id}`), {
                name: form.name,
                category: form.category,
                stock: Number(form.stock) || 0,
            });
            setEditModal({ isOpen: false, data: null });
            toast.success(isAr ? `تم تحديث بيانات ${form.name} بنجاح` : `${form.name} updated`);
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر تحديث الصنف' : 'Failed to update item');
        } finally {
            setActionLoading(false);
        }
    };

    const handleDelete = async () => {
        setActionLoading(true);
        try {
            const name = deleteModal.data.name;
            await remove(ref(db, `inventory/${deleteModal.data.id}`));
            setDeleteModal({ isOpen: false, data: null });
            toast.success(isAr ? `تم حذف ${name} من المخزون` : `${name} removed from inventory`);
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر حذف الصنف' : 'Failed to delete item');
        } finally {
            setActionLoading(false);
        }
    };

    const handleAiAnalyze = async (item) => {
        setAiModal({ isOpen: true, data: item, result: null, loading: true });
        try {
            const result = await getDrugInfo(item.name, item.category);
            setAiModal((prev) => ({ ...prev, result, loading: false }));
        } catch (err) {
            console.error(err);
            setAiModal((prev) => ({ ...prev, loading: false }));
        }
    };

    const handleAiSearch = async (e) => {
        e?.preventDefault();
        if (!aiSearchQuery.trim()) return;
        setAiSearchLoading(true);
        setShowAiSearch(true);
        setAiSearchResult(null);
        try {
            const result = await getSymptomRecommendations(aiSearchQuery);
            setAiSearchResult(result);
        } catch (err) {
            console.error(err);
        } finally {
            setAiSearchLoading(false);
        }
    };

    const getStatusBadge = (q) => {
        if (q <= 0) return <Badge variant="destructive">{isAr ? 'نفدت الكمية' : 'Out of Stock'}</Badge>;
        if (q <= 10) return <Badge variant="warning">{isAr ? 'كمية منخفضة' : 'Low Stock'}</Badge>;
        return <Badge variant="success">{isAr ? 'متوفر' : 'In Stock'}</Badge>;
    };

    return (
        <div className="space-y-6 pb-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'إدارة المخزون الطبي' : 'Medical Inventory'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {isAr ? 'تتبع الأدوية والمستلزمات الطبية المتاحة في العيادة.' : 'Track medications and clinical supplies in stock.'}
                    </p>
                </div>
                <Button
                    onClick={() => {
                        setForm({ name: '', category: '', stock: 0 });
                        setAddModal(true);
                    }}
                >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add_circle</span>
                    <span>{isAr ? 'إضافة صنف جديد' : 'Add New Item'}</span>
                </Button>
            </div>

            {/* AI Medication Assistant Bar */}
            <form
                onSubmit={handleAiSearch}
                className="bg-gradient-to-br from-cyan-950 to-slate-900 p-4 sm:p-5 rounded-2xl border border-cyan-800/40 shadow-md flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
            >
                <div className="relative flex-1">
                    <span className="material-symbols-outlined text-cyan-400 text-xl absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">
                        auto_awesome
                    </span>
                    <input
                        type="text"
                        placeholder={
                            isAr
                                ? 'اسأل المساعد الذكي عن بدائل الأدوية أو ترشيحات للأعراض...'
                                : 'Ask AI for medication alternatives or clinical suggestions...'
                        }
                        value={aiSearchQuery}
                        onChange={(e) => setAiSearchQuery(e.target.value)}
                        className="w-full h-11 bg-white/10 border border-white/15 rounded-xl ps-11 pe-4 text-sm font-medium text-white placeholder:text-slate-400 focus:border-cyan-400 outline-none transition-colors"
                    />
                </div>
                <Button type="submit" disabled={aiSearchLoading || !aiSearchQuery.trim()} className="shrink-0">
                    {aiSearchLoading ? (
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                        <>
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">auto_awesome</span>
                            <span>{isAr ? 'بحث ذكي' : 'Smart Search'}</span>
                        </>
                    )}
                </Button>
            </form>

            {/* Inventory Table */}
            <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-start min-w-[680px]">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 text-xs font-semibold border-b border-slate-100 dark:border-slate-800">
                                <th className="px-6 py-3.5 text-start">{isAr ? 'اسم الصنف' : 'Item Name'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'التصنيف' : 'Category'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'الكمية' : 'Quantity'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                                <th className="px-6 py-3.5 text-end">{isAr ? 'إجراءات' : 'Actions'}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                Array.from({ length: 4 }).map((_, i) => (
                                    <tr key={i}>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-40" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-24" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-14" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-6 w-20" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-9 w-28 ms-auto" /></td>
                                    </tr>
                                ))
                            ) : inventory.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <EmptyState
                                            icon="inventory_2"
                                            title={isAr ? 'المخزون فارغ حالياً' : 'Inventory is empty'}
                                            description={
                                                isAr
                                                    ? 'أضف أول دواء أو مستلزم طبي لبدء تتبع الكميات.'
                                                    : 'Add your first medication or supply item to begin tracking stock.'
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                inventory.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="px-6 py-4">
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">{item.name}</p>
                                            <p className="text-xs text-slate-400 tabular-nums">#{item.id.slice(-6).toUpperCase()}</p>
                                        </td>
                                        <td className="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-300">
                                            {item.category}
                                        </td>
                                        <td className="px-6 py-4 text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                                            {item.stock}
                                        </td>
                                        <td className="px-6 py-4">{getStatusBadge(item.stock)}</td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    type="button"
                                                    aria-label={isAr ? 'تحليل بالذكاء الاصطناعي' : 'AI Drug Info'}
                                                    onClick={() => handleAiAnalyze(item)}
                                                    className="w-9 h-9 flex items-center justify-center text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-600 hover:text-white rounded-xl transition-colors"
                                                >
                                                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">auto_awesome</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    aria-label={isAr ? 'تعديل الصنف' : 'Edit item'}
                                                    onClick={() => {
                                                        setForm({ name: item.name || '', category: item.category || '', stock: item.stock || 0 });
                                                        setEditModal({ isOpen: true, data: item });
                                                    }}
                                                    className="w-9 h-9 flex items-center justify-center text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-cyan-700 hover:text-white rounded-xl transition-colors"
                                                >
                                                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    aria-label={isAr ? 'حذف الصنف' : 'Delete item'}
                                                    onClick={() => setDeleteModal({ isOpen: true, data: item })}
                                                    className="w-9 h-9 flex items-center justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 hover:bg-red-600 hover:text-white rounded-xl transition-colors"
                                                >
                                                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Add Modal */}
            <Modal isOpen={addModal} onClose={() => setAddModal(false)} title={isAr ? 'إضافة صنف جديد' : 'Add Inventory Item'}>
                <form onSubmit={handleAdd} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'اسم الصنف' : 'Item Name'}
                        </label>
                        <input
                            type="text"
                            required
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            placeholder={isAr ? 'مثلاً: بانادول، شاش طبي...' : 'e.g. Panadol, Medical Gauze...'}
                            className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 outline-none text-sm font-semibold text-slate-900 dark:text-white"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'التصنيف' : 'Category'}
                            </label>
                            <input
                                type="text"
                                required
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                                placeholder={isAr ? 'أدوية، مستلزمات...' : 'Medication, Supplies...'}
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 outline-none text-sm font-semibold text-slate-900 dark:text-white"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'الكمية' : 'Quantity'}
                            </label>
                            <input
                                type="number"
                                min={0}
                                required
                                value={form.stock}
                                onChange={(e) => setForm({ ...form, stock: parseInt(e.target.value, 10) || 0 })}
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 outline-none text-sm font-semibold text-slate-900 dark:text-white tabular-nums"
                            />
                        </div>
                    </div>
                    <Button type="submit" disabled={actionLoading} className="w-full mt-2">
                        {actionLoading ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'إضافة للمخزون' : 'Add to Inventory'}
                    </Button>
                </form>
            </Modal>

            {/* Edit Modal */}
            <Modal
                isOpen={editModal.isOpen}
                onClose={() => setEditModal({ isOpen: false, data: null })}
                title={isAr ? 'تعديل بيانات الصنف' : 'Edit Inventory Item'}
            >
                <form onSubmit={handleEdit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'اسم الصنف' : 'Item Name'}
                        </label>
                        <input
                            type="text"
                            required
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 outline-none text-sm font-semibold text-slate-900 dark:text-white"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'التصنيف' : 'Category'}
                            </label>
                            <input
                                type="text"
                                required
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 outline-none text-sm font-semibold text-slate-900 dark:text-white"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                {isAr ? 'الكمية' : 'Quantity'}
                            </label>
                            <input
                                type="number"
                                min={0}
                                required
                                value={form.stock}
                                onChange={(e) => setForm({ ...form, stock: parseInt(e.target.value, 10) || 0 })}
                                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 outline-none text-sm font-semibold text-slate-900 dark:text-white tabular-nums"
                            />
                        </div>
                    </div>
                    <Button type="submit" disabled={actionLoading} className="w-full mt-2">
                        {actionLoading ? (isAr ? 'جاري التحديث...' : 'Updating...') : isAr ? 'حفظ التغييرات' : 'Save Changes'}
                    </Button>
                </form>
            </Modal>

            {/* AI Drug Info Modal */}
            <Modal
                isOpen={aiModal.isOpen}
                onClose={() => setAiModal({ isOpen: false, data: null, result: null, loading: false })}
                title={aiModal.data ? `${isAr ? 'ملف الدواء:' : 'Drug Profile:'} ${aiModal.data.name}` : ''}
                maxWidth="max-w-2xl"
            >
                {aiModal.loading ? (
                    <div className="py-12 text-center space-y-3">
                        <span className="w-8 h-8 border-2 border-cyan-600/30 border-t-cyan-600 rounded-full animate-spin inline-block" />
                        <p className="text-sm font-semibold text-slate-500">{isAr ? 'جاري تحليل البيانات الدوائية...' : 'Fetching clinical drug profile...'}</p>
                    </div>
                ) : aiModal.result && !aiModal.result._error ? (
                    <div className="space-y-3 text-sm">
                        {Object.entries(aiModal.result).map(([key, val]) => (
                            <div key={key} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                                <p className="text-xs font-bold text-cyan-700 dark:text-cyan-400 uppercase mb-1">{key}</p>
                                <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{String(val)}</p>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-sm text-slate-500 text-center py-8">
                        {isAr ? 'تعذر جلب معلومات الدواء حالياً.' : 'Unable to retrieve drug details right now.'}
                    </p>
                )}
            </Modal>

            {/* AI Smart Search Results Modal */}
            <Modal
                isOpen={showAiSearch}
                onClose={() => setShowAiSearch(false)}
                title={isAr ? 'ترشيحات المساعد الذكي' : 'AI Clinical Suggestions'}
                maxWidth="max-w-xl"
            >
                {aiSearchLoading ? (
                    <div className="py-12 text-center space-y-3">
                        <span className="w-8 h-8 border-2 border-cyan-600/30 border-t-cyan-600 rounded-full animate-spin inline-block" />
                        <p className="text-sm font-semibold text-slate-500">{isAr ? 'جاري التحليل...' : 'Analyzing...'}</p>
                    </div>
                ) : aiSearchResult && !aiSearchResult._error ? (
                    <div className="space-y-4 text-sm">
                        {aiSearchResult.analysis && (
                            <p className="p-4 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 text-slate-800 dark:text-slate-200 leading-relaxed">
                                {aiSearchResult.analysis}
                            </p>
                        )}
                        {aiSearchResult.recommendations?.map((rec, idx) => (
                            <div key={idx} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                                <div className="flex items-center justify-between gap-2 mb-1">
                                    <span className="font-bold text-slate-900 dark:text-white">{rec.name}</span>
                                    {rec.type && <Badge variant="primary">{rec.type}</Badge>}
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-300">{rec.reason}</p>
                            </div>
                        ))}
                        {aiSearchResult.advice && (
                            <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-3.5 rounded-xl border border-amber-200/70 dark:border-amber-900/50">
                                {aiSearchResult.advice}
                            </p>
                        )}
                    </div>
                ) : (
                    <p className="text-sm text-slate-500 text-center py-8">
                        {isAr ? 'تعذر إتمام البحث الذكي حالياً.' : 'Could not complete AI search right now.'}
                    </p>
                )}
            </Modal>

            <ConfirmModal
                isOpen={deleteModal.isOpen}
                onClose={() => setDeleteModal({ isOpen: false, data: null })}
                onConfirm={handleDelete}
                title={isAr ? 'حذف صنف من المخزون' : 'Delete Inventory Item'}
                message={
                    isAr
                        ? `هل أنت متأكد من حذف ${deleteModal.data?.name} من المخزون؟`
                        : `Are you sure you want to remove ${deleteModal.data?.name} from inventory?`
                }
                confirmText={isAr ? 'نعم، احذف' : 'Delete Item'}
                loading={actionLoading}
            />
        </div>
    );
}
