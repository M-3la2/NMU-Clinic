import React, { useEffect, useState } from 'react';
import { db } from '../../firebase';
import { ref, onValue, push, set, remove } from "../../services/supabaseDb";
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { analyzeMedicalImage } from '../../services/ai_service';
import toast from 'react-hot-toast';
import Modal from '../../components/Modal';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';

const CATEGORIES = [
    { id: 'blood', ar: 'تحاليل دم ومختبر', en: 'Blood Work & Labs' },
    { id: 'xray', ar: 'أشعة ورنين (Radiology)', en: 'Radiology / X-Ray' },
    { id: 'cardio', ar: 'رسم قلب وفحوصات', en: 'ECG & Diagnostics' },
    { id: 'other', ar: 'تقارير طبية أخرى', en: 'Other Reports' },
];

function compressImageToDataUrl(file, maxDim = 900) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => {
            const img = new Image();
            img.onerror = reject;
            img.onload = () => {
                const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.72));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

export default function LabVaultPage() {
    const { currentUser, userRole, userProfile } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [patients, setPatients] = useState([]);
    const [selectedPatientId, setSelectedPatientId] = useState(userRole === 'patient' ? currentUser?.uid : '');
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [categoryFilter, setCategoryFilter] = useState('all');

    const [uploadModal, setUploadModal] = useState(false);
    const [viewReport, setViewReport] = useState(null);
    const [title, setTitle] = useState('');
    const [category, setCategory] = useState('blood');
    const [notes, setNotes] = useState('');
    const [imageDataUrl, setImageDataUrl] = useState('');
    const [runAi, setRunAi] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (userRole === 'patient') {
            setSelectedPatientId(currentUser?.uid || '');
            return;
        }
        const unsub = onValue(ref(db, 'users'), (snap) => {
            const list = [];
            if (snap.exists()) {
                snap.forEach((child) => {
                    if (child.val().role === 'patient') list.push({ id: child.key, ...child.val() });
                });
            }
            setPatients(list);
            setSelectedPatientId((prev) => prev || list[0]?.id || '');
        });
        return () => unsub();
    }, [currentUser, userRole]);

    useEffect(() => {
        if (!selectedPatientId) {
            setReports([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        const unsub = onValue(ref(db, `labReports/${selectedPatientId}`), (snap) => {
            const list = [];
            if (snap.exists()) {
                snap.forEach((child) => list.push({ id: child.key, ...child.val() }));
            }
            setReports(list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)));
            setLoading(false);
        });
        return () => unsub();
    }, [selectedPatientId]);

    const handleFileChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const compressed = await compressImageToDataUrl(file);
            setImageDataUrl(compressed);
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر قراءة الصورة' : 'Could not process image');
        }
    };

    const handleUpload = async (e) => {
        e.preventDefault();
        if (!selectedPatientId || !title.trim()) return;
        setSubmitting(true);
        try {
            let aiSummary = '';
            let aiFindings = [];
            if (runAi && imageDataUrl) {
                const base64 = imageDataUrl.split(',')[1];
                const aiRes = await analyzeMedicalImage(base64, category === 'xray' ? 'xray' : 'lab_result');
                if (aiRes && !aiRes._error) {
                    aiSummary = aiRes.analysis || '';
                    aiFindings = Array.isArray(aiRes.findings) ? aiRes.findings : [];
                }
            }

            await set(push(ref(db, `labReports/${selectedPatientId}`)), {
                title: title.trim(),
                category,
                notes: notes.trim(),
                imageUrl: imageDataUrl || '',
                aiSummary,
                aiFindings,
                uploadedBy: userProfile?.fullName || 'User',
                uploadedRole: userRole,
                date: new Date().toISOString().split('T')[0],
                createdAt: new Date().toISOString(),
            });

            toast.success(isAr ? 'تم حفظ التقرير في الخزينة الطبية بنجاح' : 'Report saved to Lab Vault');
            setUploadModal(false);
            setTitle('');
            setNotes('');
            setImageDataUrl('');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر حفظ التقرير' : 'Failed to save report');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (reportId) => {
        try {
            await remove(ref(db, `labReports/${selectedPatientId}/${reportId}`));
            setViewReport(null);
            toast.success(isAr ? 'تم حذف التقرير' : 'Report deleted');
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر الحذف' : 'Delete failed');
        }
    };

    const filtered = reports.filter((r) => categoryFilter === 'all' || r.category === categoryFilter);
    const catLabel = (id) => {
        const found = CATEGORIES.find((c) => c.id === id);
        return found ? (isAr ? found.ar : found.en) : id;
    };

    return (
        <div className="space-y-6 pb-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'خزينة التحاليل والأشعة (Lab Vault)' : 'Lab & Radiology Vault'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {isAr
                            ? 'أرشيف دائم لجميع نتائج المختبر والأشعة مع ملخصات الذكاء الاصطناعي.'
                            : 'Persistent archive of lab results, imaging scans, and AI clinical summaries.'}
                    </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                    {userRole !== 'patient' && (
                        <select
                            value={selectedPatientId}
                            onChange={(e) => setSelectedPatientId(e.target.value)}
                            aria-label={isAr ? 'اختر المريض' : 'Select patient'}
                            className="h-11 px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
                        >
                            {patients.length === 0 && <option value="">{isAr ? 'لا يوجد مرضى' : 'No patients'}</option>}
                            {patients.map((p) => (
                                <option key={p.id} value={p.id}>{p.fullName}</option>
                            ))}
                        </select>
                    )}
                    <Button disabled={!selectedPatientId} onClick={() => setUploadModal(true)}>
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">upload_file</span>
                        <span>{isAr ? 'إضافة تحليل / أشعة' : 'Upload Report'}</span>
                    </Button>
                </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 flex-wrap">
                <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                        categoryFilter === 'all'
                            ? 'bg-cyan-700 text-white border-cyan-700'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                    }`}
                >
                    {isAr ? 'الكل' : 'All'} ({reports.length})
                </button>
                {CATEGORIES.map((c) => (
                    <button
                        key={c.id}
                        type="button"
                        onClick={() => setCategoryFilter(c.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                            categoryFilter === c.id
                                ? 'bg-cyan-700 text-white border-cyan-700'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                        }`}
                    >
                        {isAr ? c.ar : c.en}
                    </button>
                ))}
            </div>

            {/* Reports Grid */}
            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <Skeleton className="h-56" />
                    <Skeleton className="h-56" />
                    <Skeleton className="h-56" />
                </div>
            ) : filtered.length === 0 ? (
                <Card>
                    <EmptyState
                        icon="biotech"
                        title={isAr ? 'لا توجد تحاليل أو أشعة محفوظة بعد' : 'No lab or radiology reports yet'}
                        description={
                            isAr
                                ? 'ارفع صور التحاليل أو الأشعة لحفظها دائماً وتحليلها بالذكاء الاصطناعي.'
                                : 'Upload lab work or imaging scans to archive permanently with AI extraction.'
                        }
                    />
                </Card>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filtered.map((rep) => (
                        <Card key={rep.id} className="overflow-hidden flex flex-col hover:border-cyan-400/70 transition-colors">
                            {rep.imageUrl ? (
                                <button
                                    type="button"
                                    onClick={() => setViewReport(rep)}
                                    className="h-40 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
                                >
                                    <img src={rep.imageUrl} alt={rep.title} className="w-full h-full object-cover" />
                                </button>
                            ) : (
                                <div className="h-24 bg-cyan-50/70 dark:bg-cyan-950/30 flex items-center justify-center text-cyan-700 dark:text-cyan-400">
                                    <span className="material-symbols-outlined text-4xl" aria-hidden="true">description</span>
                                </div>
                            )}
                            <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-2">
                                        <Badge variant="primary">{catLabel(rep.category)}</Badge>
                                        <span className="text-xs text-slate-400 tabular-nums">{rep.date}</span>
                                    </div>
                                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{rep.title}</h3>
                                    {rep.aiSummary && (
                                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 line-clamp-3 leading-relaxed">
                                            {rep.aiSummary}
                                        </p>
                                    )}
                                </div>
                                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                    <span className="text-[11px] text-slate-400 truncate">{rep.uploadedBy}</span>
                                    <Button size="sm" variant="secondary" onClick={() => setViewReport(rep)}>
                                        {isAr ? 'عرض التقرير' : 'View'}
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            )}

            {/* Upload Modal */}
            <Modal
                isOpen={uploadModal}
                onClose={() => setUploadModal(false)}
                title={isAr ? 'إضافة تحليل أو أشعة جديدة' : 'Upload Lab / Radiology Report'}
                maxWidth="max-w-lg"
            >
                <form onSubmit={handleUpload} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'عنوان التقرير' : 'Report Title'}
                        </label>
                        <input
                            type="text"
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder={isAr ? 'مثلاً: صورة دم كاملة (CBC) أو أشعة صدر' : 'e.g. Complete Blood Count (CBC) or Chest X-Ray'}
                            className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 rounded-xl text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-cyan-600"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'التصنيف' : 'Category'}
                        </label>
                        <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 rounded-xl text-sm font-semibold text-slate-900 dark:text-white"
                        >
                            {CATEGORIES.map((c) => (
                                <option key={c.id} value={c.id}>{isAr ? c.ar : c.en}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'صورة التحليل أو الأشعة' : 'Scan / Image File'}
                        </label>
                        <input
                            type="file"
                            accept="image/*"
                            onChange={handleFileChange}
                            className="w-full text-xs text-slate-600 dark:text-slate-300 file:me-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-cyan-50 file:text-cyan-800 file:font-bold"
                        />
                        {imageDataUrl && (
                            <img src={imageDataUrl} alt="Preview" className="mt-3 h-36 w-full object-cover rounded-xl border border-slate-200 dark:border-slate-700" />
                        )}
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            {isAr ? 'ملاحظات إضافية' : 'Clinical Notes'}
                        </label>
                        <textarea
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-600 resize-none"
                        />
                    </div>

                    {imageDataUrl && (
                        <label className="flex items-center gap-2 text-xs font-bold text-cyan-800 dark:text-cyan-300">
                            <input
                                type="checkbox"
                                checked={runAi}
                                onChange={(e) => setRunAi(e.target.checked)}
                                className="w-4 h-4 rounded text-cyan-700"
                            />
                            <span>{isAr ? 'استخراج ملخص طبي تلقائي بالذكاء الاصطناعي (Vision AI)' : 'Run automatic Vision AI summary extraction'}</span>
                        </label>
                    )}

                    <Button type="submit" disabled={submitting} className="w-full">
                        {submitting ? (isAr ? 'جاري الحفظ والتحليل...' : 'Saving & analyzing...') : isAr ? 'حفظ في الخزينة الطبية' : 'Save to Lab Vault'}
                    </Button>
                </form>
            </Modal>

            {/* View Report Modal */}
            <Modal
                isOpen={Boolean(viewReport)}
                onClose={() => setViewReport(null)}
                title={viewReport?.title || ''}
                maxWidth="max-w-2xl"
            >
                {viewReport && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <Badge variant="primary">{catLabel(viewReport.category)}</Badge>
                            <span className="text-xs text-slate-500 tabular-nums">{viewReport.date}</span>
                        </div>

                        {viewReport.imageUrl && (
                            <img src={viewReport.imageUrl} alt={viewReport.title} className="w-full max-h-[380px] object-contain rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800" />
                        )}

                        {viewReport.aiSummary && (
                            <div className="p-4 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200/70 dark:border-cyan-800/60 space-y-2">
                                <p className="text-xs font-extrabold text-cyan-800 dark:text-cyan-300 flex items-center gap-1.5">
                                    <span className="material-symbols-outlined text-base" aria-hidden="true">auto_awesome</span>
                                    {isAr ? 'تحليل الذكاء الاصطناعي' : 'AI Clinical Summary'}
                                </p>
                                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{viewReport.aiSummary}</p>
                                {viewReport.aiFindings?.length > 0 && (
                                    <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1 pt-1">
                                        {viewReport.aiFindings.map((f, i) => (
                                            <li key={i}>• {f}</li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}

                        {viewReport.notes && (
                            <p className="text-sm text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl">
                                {viewReport.notes}
                            </p>
                        )}

                        <div className="flex justify-between gap-3 pt-2">
                            <Button variant="destructive" size="sm" onClick={() => handleDelete(viewReport.id)}>
                                {isAr ? 'حذف التقرير' : 'Delete'}
                            </Button>
                            <Button variant="secondary" size="sm" onClick={() => setViewReport(null)}>
                                {isAr ? 'إغلاق' : 'Close'}
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
