import { useState, useEffect, useRef } from 'react';
import { db } from '../../firebase';
import { ref, get, update, push, onValue } from "../../services/supabaseDb";
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import Modal from '../../components/Modal';
import TelehealthModal from '../../components/TelehealthModal';
import { analyzeClinicalData, analyzeMedicalImage, checkDrugInteractions, getDrugAlternative, getDrugInfo, generatePreVisitBrief } from '../../services/ai_service';
import { SOAP_TEMPLATES, formatSoapToNotes } from '../../utils/clinicalTemplates';
import { generatePrescriptionPDF } from '../../utils/pdfGenerator';
import { AIDraftBanner, ProUpsellNotice } from '../../components/AIDraftBanner';
import { isProPlan } from '../../services/tenantConfig';
import toast from 'react-hot-toast';

// --- Sub-Components ---

const VitalsStats = ({ vitals, onShowHistory, historyCount, isAr }) => (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-50/80 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700 flex flex-col items-center justify-center text-center">
            <div className="w-10 h-10 bg-white dark:bg-slate-900 rounded-xl shadow-xs flex items-center justify-center text-cyan-600 mb-2">
                <span className="material-symbols-outlined">cake</span>
            </div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {isAr ? 'العمر' : 'Age'}
            </span>
            <span className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                {vitals?.age ? (isAr ? `${vitals.age} سنة` : `${vitals.age} yrs`) : '--'}
            </span>
        </div>
        <div className="bg-slate-50/80 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700 flex flex-col items-center justify-center text-center">
            <div className="w-10 h-10 bg-white dark:bg-slate-900 rounded-xl shadow-xs flex items-center justify-center text-emerald-500 mb-2">
                <span className="material-symbols-outlined">monitor_heart</span>
            </div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {isAr ? 'النبض' : 'Heart Rate'}
            </span>
            <span className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                {vitals?.pulse || vitals?.heartRate || '--'} bpm
            </span>
        </div>
        <div className="bg-slate-50/80 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700 flex flex-col items-center justify-center text-center">
            <div className="w-10 h-10 bg-white dark:bg-slate-900 rounded-xl shadow-xs flex items-center justify-center text-blue-500 mb-2">
                <span className="material-symbols-outlined">blood_pressure</span>
            </div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {isAr ? 'الضغط' : 'Blood Pressure'}
            </span>
            <span className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                {vitals?.bp || vitals?.bloodPressure || '--'}
            </span>
        </div>
        <button
            type="button"
            className="bg-cyan-700 hover:bg-cyan-800 p-4 rounded-2xl shadow-sm flex flex-col items-center justify-center text-center transition-colors"
            onClick={onShowHistory}
        >
            <div className="w-10 h-10 bg-white/15 rounded-xl flex items-center justify-center text-white mb-2">
                <span className="material-symbols-outlined">history</span>
            </div>
            <span className="text-[11px] font-bold text-cyan-100 uppercase tracking-wider">
                {isAr ? 'السجل' : 'History'}
            </span>
            <span className="text-base font-extrabold text-white tabular-nums">
                {isAr ? `${historyCount} زيارة` : `${historyCount} visits`}
            </span>
        </button>
    </div>
);

const HistoryPanel = ({ history, onClose, isAr }) => (
    <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-[10000] flex justify-end">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl p-6 overflow-y-auto custom-scrollbar border-s border-slate-200 dark:border-slate-800">
            <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {isAr ? 'السجل الطبي التاريخي' : 'Past Clinical Visits'}
                </h3>
                <button
                    type="button"
                    onClick={onClose}
                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-cyan-700 transition-colors"
                >
                    <span className="material-symbols-outlined">close</span>
                </button>
            </div>
            <div className="space-y-3">
                {history.length === 0 ? (
                    <div className="text-center py-16 text-slate-400">
                        <span className="material-symbols-outlined text-5xl">folder_off</span>
                        <p className="mt-3 text-sm font-semibold">
                            {isAr ? 'لا توجد سجلات سابقة لهذا المريض' : 'No prior visits recorded for this patient'}
                        </p>
                    </div>
                ) : history.map((h, i) => (
                    <div key={i} className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 p-4 rounded-xl space-y-2">
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-500">
                                {isAr ? `د. ${h.doctorName || 'المختص'}` : `Dr. ${h.doctorName || 'Specialist'}`}
                            </span>
                            <span className="px-2.5 py-0.5 bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 text-[11px] font-bold rounded-full tabular-nums">
                                {h.date}
                            </span>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                            {h.doctorNotes || h.diagnosis}
                        </p>
                        {h.prescriptions && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                                {h.prescriptions.map((p, j) => (
                                    <span key={j} className="text-[11px] font-semibold bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
                                        {p.name}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    </div>
);

const PrescriptionSection = ({ prescription, setPrescription, userProfile, onCheckInteractions, isChecking, interactionData, swappingIdx, setSwappingIdx, isAr }) => (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex-1 flex flex-col shadow-xs">
        {interactionData && interactionData.hasInteraction && (
            <div className="mb-5">
                <div className={`p-4 rounded-2xl border flex flex-col gap-2 ${
                    interactionData.severity === 'high'
                        ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/50'
                        : interactionData.severity === 'medium'
                            ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50'
                            : 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900/50'
                }`}>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <span className={`material-symbols-outlined ${interactionData.severity === 'high' ? 'text-red-600' : 'text-amber-600'}`}>warning</span>
                            <h5 className={`font-extrabold text-sm ${interactionData.severity === 'high' ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'}`}>
                                {isAr
                                    ? `تنبيه تعارض دوائي (${interactionData.severity === 'high' ? 'خطير' : 'متوسط'})`
                                    : `Drug Interaction Alert (${interactionData.severity})`}
                            </h5>
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">AI Safety Guard</span>
                    </div>
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300 leading-relaxed">{interactionData.explanation}</p>

                    {interactionData.alternatives?.length > 0 && (
                        <div className="mt-1 space-y-1.5">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                {isAr ? 'البدائل المقترحة:' : 'Suggested Alternatives:'}
                            </p>
                            {interactionData.alternatives.map((alt, i) => (
                                <div key={i} className="bg-white/70 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800 flex justify-between items-center gap-3">
                                    <div>
                                        <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                            {isAr ? `البديل: ${alt.suggested}` : `Alternative: ${alt.suggested}`}
                                        </p>
                                        <p className="text-[11px] text-slate-500">{alt.reason}</p>
                                    </div>
                                    <span className="text-xs font-semibold line-through text-slate-400">{alt.original}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        )}

        <div className="flex justify-between items-center mb-5">
            <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-cyan-50 dark:bg-cyan-950/60 rounded-xl flex items-center justify-center text-cyan-700 dark:text-cyan-400">
                    <span className="material-symbols-outlined text-xl">prescriptions</span>
                </div>
                <h4 className="font-extrabold text-base text-slate-900 dark:text-white">
                    {isAr ? 'الروشتة الدوائية' : 'Prescription'}
                </h4>
            </div>
            <div className="flex gap-2">
                <button
                    type="button"
                    onClick={onCheckInteractions}
                    disabled={isChecking || prescription.length === 0}
                    className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-cyan-700 hover:text-white transition-colors disabled:opacity-50"
                >
                    {isChecking
                        ? <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        : <span className="material-symbols-outlined text-sm">security</span>}
                    {isAr ? 'فحص التعارضات' : 'Check Interactions'}
                </button>
                <button
                    type="button"
                    onClick={() => setPrescription([...prescription, { name: '', dose: '', freq: '' }])}
                    aria-label={isAr ? 'إضافة دواء' : 'Add medication'}
                    className="w-9 h-9 rounded-xl bg-cyan-700 text-white flex items-center justify-center hover:bg-cyan-800 transition-colors"
                >
                    <span className="material-symbols-outlined text-xl">add</span>
                </button>
            </div>
        </div>

        <div className="space-y-3 flex-1 max-h-[380px] overflow-y-auto custom-scrollbar">
            {prescription.length === 0 ? (
                <div className="text-center py-12 text-slate-400 flex flex-col items-center">
                    <span className="material-symbols-outlined text-4xl mb-2 opacity-40">medication</span>
                    <span className="text-sm font-semibold">{isAr ? 'لا توجد أدوية مضافة' : 'No medications added'}</span>
                </div>
            ) : prescription.map((med, idx) => (
                <div key={idx} className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200/70 dark:border-slate-700 flex flex-col gap-3 group relative">
                    <button
                        type="button"
                        onClick={() => setPrescription(prescription.filter((_, i) => i !== idx))}
                        aria-label={isAr ? 'حذف الدواء' : 'Remove medication'}
                        className="absolute end-2 top-2 w-7 h-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-400 hover:text-red-600 flex items-center justify-center transition-colors"
                    >
                        <span className="material-symbols-outlined text-base">close</span>
                    </button>
                    <div className="flex items-center gap-2 pe-9">
                        <span className="w-2 h-2 bg-cyan-600 rounded-full shrink-0" />
                        <div className="flex-1 relative">
                            <input
                                placeholder={isAr ? 'اسم الدواء (تجاري أو علمي)' : 'Medication name (brand or generic)'}
                                className="w-full bg-transparent font-bold text-slate-900 dark:text-white outline-none focus:text-cyan-700 dark:focus:text-cyan-400 transition-colors text-sm pe-9"
                                value={med.name}
                                onChange={e => {
                                    const n = [...prescription]; n[idx].name = e.target.value; setPrescription(n);
                                }}
                            />
                            {med.name && (
                                <button
                                    type="button"
                                    onClick={async () => {
                                        if (!med.name || swappingIdx === idx) return;
                                        setSwappingIdx(idx);
                                        const res = await getDrugAlternative(med.name);
                                        if (res && res.alternatives && res.alternatives.length > 0) {
                                            const alt = res.alternatives[0];
                                            const n = [...prescription];
                                            n[idx].name = alt.name;
                                            n[idx].dose = alt.dose || n[idx].dose;
                                            setPrescription(n);
                                        }
                                        setSwappingIdx(null);
                                    }}
                                    className={`absolute end-0 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-slate-200/70 dark:bg-slate-700 text-slate-500 hover:text-cyan-700 flex items-center justify-center transition-colors ${swappingIdx === idx ? 'animate-spin text-cyan-600' : ''}`}
                                    title={isAr ? 'تبديل ببديل متاح' : 'Swap with alternative'}
                                >
                                    <span className="material-symbols-outlined text-base">sync</span>
                                </button>
                            )}
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200/60 dark:border-slate-800">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">
                                {isAr ? 'الجرعة' : 'Dosage'}
                            </span>
                            <input
                                className="w-full bg-transparent font-semibold text-xs outline-none text-slate-800 dark:text-slate-200"
                                placeholder={isAr ? 'مثال: 500mg' : 'e.g., 500mg'}
                                value={med.dose}
                                onChange={e => {
                                    const n = [...prescription]; n[idx].dose = e.target.value; setPrescription(n);
                                }}
                            />
                        </div>
                        <div className="bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200/60 dark:border-slate-800">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">
                                {isAr ? 'التكرار' : 'Frequency'}
                            </span>
                            <input
                                className="w-full bg-transparent font-semibold text-xs outline-none text-slate-800 dark:text-slate-200"
                                placeholder={isAr ? '3 مرات يومياً' : '3x daily'}
                                value={med.freq}
                                onChange={e => {
                                    const n = [...prescription]; n[idx].freq = e.target.value; setPrescription(n);
                                }}
                            />
                        </div>
                    </div>
                </div>
            ))}
        </div>

        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">
                    {isAr ? 'توقيع الطبيب المعتمد' : 'Doctor Authorization'}
                </p>
                <p className="font-extrabold text-slate-900 dark:text-white text-sm">
                    {isAr ? `د. ${userProfile?.fullName}` : `Dr. ${userProfile?.fullName}`}
                </p>
                <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                    {userProfile?.specialization || (isAr ? 'استشاري متخصص' : 'Consultant Specialist')}
                </p>
            </div>
            <div className="w-14 h-14 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400">
                <span className="material-symbols-outlined text-2xl">signature</span>
            </div>
        </div>
    </div>
);

const VitalsEntry = ({ vitalsForm, setVitalsForm, isAr }) => (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs">
        <div className="flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 bg-blue-50 dark:bg-blue-950/50 rounded-xl flex items-center justify-center text-blue-600 dark:text-blue-400">
                <span className="material-symbols-outlined text-xl">analytics</span>
            </div>
            <h4 className="font-extrabold text-base text-slate-900 dark:text-white">
                {isAr ? 'المؤشرات الحيوية' : 'Vital Signs'}
            </h4>
        </div>

        <div className="grid grid-cols-2 gap-3.5">
            <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isAr ? 'ضغط الدم' : 'Blood Pressure'}
                </label>
                <input
                    placeholder="120/80"
                    dir="ltr"
                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 rounded-xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 transition-all font-bold text-center text-sm text-slate-900 dark:text-white tabular-nums"
                    value={vitalsForm.bp}
                    onChange={e => setVitalsForm({ ...vitalsForm, bp: e.target.value })}
                />
            </div>
            <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isAr ? 'السكري (mg/dL)' : 'Glucose (mg/dL)'}
                </label>
                <input
                    placeholder="90"
                    dir="ltr"
                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 rounded-xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 transition-all font-bold text-center text-sm text-slate-900 dark:text-white tabular-nums"
                    value={vitalsForm.sugar}
                    onChange={e => setVitalsForm({ ...vitalsForm, sugar: e.target.value })}
                />
            </div>
            <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isAr ? 'النبض (bpm)' : 'Pulse (bpm)'}
                </label>
                <input
                    placeholder="75"
                    dir="ltr"
                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 rounded-xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 transition-all font-bold text-center text-sm text-slate-900 dark:text-white tabular-nums"
                    value={vitalsForm.pulse}
                    onChange={e => setVitalsForm({ ...vitalsForm, pulse: e.target.value })}
                />
            </div>
            <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isAr ? 'الحرارة (°C)' : 'Temp (°C)'}
                </label>
                <input
                    placeholder="37"
                    dir="ltr"
                    className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 rounded-xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 transition-all font-bold text-center text-sm text-slate-900 dark:text-white tabular-nums"
                    value={vitalsForm.temp}
                    onChange={e => setVitalsForm({ ...vitalsForm, temp: e.target.value })}
                />
            </div>
        </div>
    </div>
);

const DiagnosisSection = ({ notes, setNotes, isAr }) => (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs flex flex-col">
        <div className="flex items-center gap-2 mb-3">
            <span className="material-symbols-outlined text-cyan-700 dark:text-cyan-400 text-xl">edit_note</span>
            <span className="text-base font-extrabold text-slate-900 dark:text-white">
                {isAr ? 'التشخيص الطبي' : 'Clinical Notes & Diagnosis'}
            </span>
        </div>
        <textarea
            rows="7"
            className="w-full flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4 rounded-xl font-medium text-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600 outline-none transition-all resize-none text-sm leading-relaxed"
            placeholder={
                isAr
                    ? 'ابدأ بكتابة الوصف التفصيلي للحالة والتشخيص النهائي هنا...'
                    : 'Enter subjective complaints, objective findings, assessment, and treatment plan...'
            }
            value={notes}
            onChange={e => setNotes(e.target.value)}
        />
    </div>
);

export default function DoctorSchedule() {
    const { currentUser, userProfile } = useAuth();
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedDate, setSelectedDate] = useState(new Date().toLocaleDateString('en-CA'));
    const [filterMode, setFilterMode] = useState('daily');

    const [examModal, setExamModal] = useState({ isOpen: false, data: null });
    const [notes, setNotes] = useState('');
    const [vitals, setVitals] = useState(null);
    const [history, setHistory] = useState([]);
    const [showHistory, setShowHistory] = useState(false);
    const [prescription, setPrescription] = useState([{ name: '', dose: '', freq: '' }]);
    const [aiResult, setAiResult] = useState(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [cooldown, setCooldown] = useState(0);
    const [inventory, setInventory] = useState([]);
    const [imageAnalysis, setImageAnalysis] = useState(null);
    const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
    const [imagePreview, setImagePreview] = useState(null);
    const [vitalsForm, setVitalsForm] = useState({ bp: '', sugar: '', pulse: '', temp: '' });
    const [interactionData, setInteractionData] = useState(null);
    const [isCheckingInteractions, setIsCheckingInteractions] = useState(false);
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [viewDate, setViewDate] = useState(new Date());
    const [swappingIdx, setSwappingIdx] = useState(null);
    const [patientMeta, setPatientMeta] = useState(null);
    const [preVisitBrief, setPreVisitBrief] = useState(null);
    const [loadingBrief, setLoadingBrief] = useState(false);
    const [isDictating, setIsDictating] = useState(false);
    const [refillRequests, setRefillRequests] = useState([]);
    const [videoAppt, setVideoAppt] = useState(null);
    const recognitionRef = useRef(null);
    const [drugInfoModal, setDrugInfoModal] = useState({ isOpen: false, data: null, drugName: '' });
    const [isLoadingDrugInfo, setIsLoadingDrugInfo] = useState(false);
    const [planTier, setPlanTier] = useState('pro');
    const [aiDraftUsed, setAiDraftUsed] = useState(false);
    const [clinicianVerified, setClinicianVerified] = useState(false);

    const fileInputRef = useRef(null);
    const proEnabled = isProPlan(planTier);

    useEffect(() => {
        return onValue(ref(db, 'settings/planTier'), (snap) => {
            if (snap.exists()) setPlanTier(snap.val());
        });
    }, []);

    useEffect(() => {
        if (!currentUser) return;

        const apptsRef = ref(db, 'appointments');
        const unsubAppts = onValue(apptsRef, (snapshot) => {
            const results = [];
            if (snapshot.exists()) {
                snapshot.forEach(child => {
                    const data = child.val();
                    if (data.doctorId === currentUser.uid) {
                        results.push({ id: child.key, ...data });
                    }
                });
            }
            setAppointments(results.sort((a, b) => {
                const dateA = new Date(`${a.date} ${(a.time || '').replace('PM', ' PM').replace('AM', ' AM')}`);
                const dateB = new Date(`${b.date} ${(b.time || '').replace('PM', ' PM').replace('AM', ' AM')}`);
                return dateB - dateA;
            }));
            setLoading(false);
        });

        const invRef = ref(db, 'products');
        const unsubInv = onValue(invRef, (invSnap) => {
            if (invSnap.exists()) {
                setInventory(Object.values(invSnap.val()));
            }
        });

        return () => {
            unsubAppts();
            unsubInv();
        };
    }, [currentUser, refreshKey]);

    useEffect(() => {
        let timer;
        if (cooldown > 0) {
            timer = setInterval(() => setCooldown(c => c - 1), 1000);
        }
        return () => clearInterval(timer);
    }, [cooldown]);

    const handleRefresh = () => setRefreshKey(prev => prev + 1);

    const handleOpenExam = async (appt) => {
        try {
            setNotes('');
            setPrescription([{ name: '', dose: '', freq: '' }]);
            setAiResult(null);
            setInteractionData(null);
            setPreVisitBrief(null);
            setAiDraftUsed(false);
            setClinicianVerified(false);
            setIsAnalyzing(false);
            setVitalsForm({ bp: '', sugar: '', pulse: '', temp: '' });

            const [vitalsSnap, apptsSnap, patientSnap] = await Promise.all([
                get(ref(db, `healthMetrics/${appt.patientId}`)),
                get(ref(db, 'appointments')),
                get(ref(db, `users/${appt.patientId}`)),
            ]);

            if (patientSnap.exists()) {
                setPatientMeta(patientSnap.val());
            } else {
                setPatientMeta(null);
            }

            if (vitalsSnap.exists()) {
                const data = vitalsSnap.val();
                const latest = Object.values(data).reverse()[0];
                setVitals(latest);
            } else {
                setVitals(null);
            }

            const historyData = [];
            if (apptsSnap.exists()) {
                apptsSnap.forEach(child => {
                    const d = child.val();
                    if (d.patientId === appt.patientId && d.status === 'completed' && child.key !== appt.id) {
                        historyData.push({ id: child.key, ...d });
                    }
                });
            }
            setHistory(historyData.reverse());
            setExamModal({ isOpen: true, data: appt });
        } catch (err) {
            console.error(err);
        }
    };

    const handleGenerateBrief = async () => {
        if (!examModal.data) return;
        setLoadingBrief(true);
        try {
            const brief = await generatePreVisitBrief(
                examModal.data.patientName,
                vitals,
                history,
                examModal.data.intake || { allergies: patientMeta?.allergies, chronicConditions: patientMeta?.chronicConditions }
            );
            if (brief && !brief._error) {
                setPreVisitBrief(brief);
                setAiDraftUsed(true);
            } else {
                toast.error(isAr ? 'تعذر توليد الملخص حالياً' : 'Unable to generate AI brief right now');
            }
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر توليد الملخص حالياً' : 'Unable to generate AI brief right now');
        } finally {
            setLoadingBrief(false);
        }
    };

    const handleApplySoapTemplate = (tpl) => {
        setNotes(formatSoapToNotes(tpl));
        toast.success(isAr ? `تم تطبيق قالب: ${tpl.labelAr}` : `Applied template: ${tpl.labelEn || tpl.labelAr}`);
    };

    useEffect(() => {
        if (!currentUser) return;
        const unsub = onValue(ref(db, 'refillRequests'), (snap) => {
            const list = [];
            if (snap.exists()) {
                snap.forEach((child) => {
                    const d = child.val();
                    if (d.doctorId === currentUser.uid && d.status === 'pending') {
                        list.push({ id: child.key, ...d });
                    }
                });
            }
            setRefillRequests(list);
        });
        return () => unsub();
    }, [currentUser]);

    const handleRefillDecision = async (req, status) => {
        try {
            await update(ref(db, `refillRequests/${req.id}`), { status, decidedAt: new Date().toISOString() });
            await push(ref(db, 'notifications'), {
                userId: req.patientId,
                title: status === 'approved'
                    ? (isAr ? 'تمت الموافقة على تجديد الروشتة' : 'Prescription Refill Approved')
                    : (isAr ? 'تم رفض طلب تجديد الروشتة' : 'Prescription Refill Declined'),
                message: status === 'approved'
                    ? (isAr
                        ? `وافق د. ${userProfile?.fullName} على إعادة صرف الروشتة. يمكنك طلب التوصيل الآن.`
                        : `Dr. ${userProfile?.fullName} approved your prescription refill. You can now order delivery.`)
                    : (isAr
                        ? `يرجى حجز موعد متابعة مع د. ${userProfile?.fullName} قبل تجديد الدواء.`
                        : `Please book a follow-up visit with Dr. ${userProfile?.fullName} before refilling this medication.`),
                date: new Date().toISOString(),
                isRead: false,
                type: 'refill_decision',
            });
            toast.success(
                status === 'approved'
                    ? (isAr ? 'تمت الموافقة على التجديد' : 'Refill approved')
                    : (isAr ? 'تم رفض الطلب' : 'Refill declined')
            );
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر تحديث طلب التجديد' : 'Failed to update refill request');
        }
    };

    const toggleVoiceDictation = () => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            toast.error(isAr ? 'المتصفح لا يدعم الإملاء الصوتي (استخدم Chrome أو Edge)' : 'Browser does not support Voice Dictation (use Chrome or Edge)');
            return;
        }
        if (isDictating) {
            recognitionRef.current?.stop();
            setIsDictating(false);
            return;
        }
        const recognition = new SpeechRecognition();
        recognition.lang = isAr ? 'ar-EG' : 'en-US';
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.onresult = (event) => {
            const transcript = Array.from(event.results)
                .slice(event.resultIndex)
                .map((r) => r[0].transcript)
                .join(' ');
            if (transcript) {
                setNotes((prev) => (prev ? `${prev}\n${transcript}` : transcript));
                setAiDraftUsed(true);
            }
        };
        recognition.onerror = () => setIsDictating(false);
        recognition.onend = () => setIsDictating(false);
        recognitionRef.current = recognition;
        recognition.start();
        setIsDictating(true);
        toast.success(isAr ? 'بدأ الإملاء الصوتي... تحدث الآن' : 'Voice dictation started... speak now');
    };

    const handleInteractionCheck = async () => {
        if (prescription.length === 0 || !prescription.some(p => p.name)) return;
        setIsCheckingInteractions(true);
        setInteractionData(null);
        try {
            const result = await checkDrugInteractions(prescription.filter(p => p.name), history);
            setInteractionData(result);
        } catch (err) {
            console.error(err);
        } finally {
            setIsCheckingInteractions(false);
        }
    };

    const handleAIAnalysis = async () => {
        const hasVitals = vitalsForm.bp || vitalsForm.pulse || vitalsForm.temp || vitalsForm.sugar;

        if (!notes && !hasVitals) {
            toast.error(
                isAr
                    ? 'يرجى إدخال ملاحظات طبية أو مؤشرات حيوية لتحليل الحالة'
                    : 'Please enter clinical notes or vitals to run AI analysis'
            );
            return;
        }

        setIsAnalyzing(true);
        setAiResult(null);
        try {
            const result = await analyzeClinicalData(notes || 'Vitals analysis', vitalsForm, history);

            if (result?._error === 'rate_limit') {
                setAiResult(result);
                setCooldown(60);
            } else if (result) {
                const suggestionsWithStock = result.suggestions?.map(s => {
                    const inStock = inventory.some(item =>
                        item.name.toLowerCase().includes(s.name.toLowerCase()) && item.quantity > 0
                    );
                    return { ...s, inStock };
                });
                setAiResult({ ...result, suggestions: suggestionsWithStock });
                setAiDraftUsed(true);
            } else {
                setAiResult({ _error: 'api_error' });
            }
        } catch (err) {
            console.error('AI Analysis Error:', err);
            setAiResult({ _error: 'unknown' });
        }
        setIsAnalyzing(false);
    };

    const handleShowDrugInfo = async (drugName, category = 'General') => {
        setIsLoadingDrugInfo(true);
        setDrugInfoModal({ isOpen: true, data: null, drugName });
        try {
            const info = await getDrugInfo(drugName, category);
            setDrugInfoModal({ isOpen: true, data: info, drugName });
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'فشل في جلب معلومات الدواء' : 'Failed to fetch drug details');
        } finally {
            setIsLoadingDrugInfo(false);
        }
    };

    const handleImageUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setIsAnalyzingImage(true);
        setImageAnalysis(null);
        setImagePreview(URL.createObjectURL(file));

        const reader = new FileReader();
        reader.onloadend = async () => {
            const base64 = reader.result.split(',')[1];
            try {
                const type = file.type.includes('image') ? 'lab_result' : 'xray';
                const result = await analyzeMedicalImage(base64, type);
                setImageAnalysis(result);
                setAiDraftUsed(true);
            } catch (err) {
                console.error(err);
            } finally {
                setIsAnalyzingImage(false);
            }
        };
        reader.readAsDataURL(file);
    };

    const applyAISuggestions = () => {
        if (aiResult?.suggestions) {
            setPrescription(aiResult.suggestions);
        }
    };

    const handleFinishExam = async () => {
        if (!examModal.data) return;
        if (aiDraftUsed && !clinicianVerified) {
            toast.error(
                isAr
                    ? 'يرجى تأكيد مراجعة الطبيب لمسودات الذكاء الاصطناعي والروشتة قبل الحفظ.'
                    : 'Please confirm physician review of all AI drafts and prescriptions before saving.'
            );
            return;
        }
        try {
            await update(ref(db, `appointments/${examModal.data.id}`), {
                status: 'completed',
                doctorNotes: notes,
                prescriptions: prescription.filter(p => p.name),
                vitals: vitalsForm,
                aiDraftUsed,
                clinicianVerified: true,
                clinicianVerifiedAt: new Date().toISOString(),
            });

            const newVitalEntry = {
                bp: vitalsForm.bp || '120/80',
                pulse: vitalsForm.pulse || '75',
                sugar: vitalsForm.sugar || '90',
                temp: vitalsForm.temp || '37',
                date: new Date().toISOString(),
                source: 'examination',
            };
            await push(ref(db, `healthMetrics/${examModal.data.patientId}`), newVitalEntry);

            await push(ref(db, 'invoices'), {
                patientId: examModal.data.patientId,
                patientName: examModal.data.patientName,
                doctorId: currentUser.uid,
                doctorName: userProfile.fullName,
                appointmentId: examModal.data.id,
                amount: 500,
                service: isAr ? `كشف: ${examModal.data.type || 'عام'}` : `Consultation: ${examModal.data.type || 'General'}`,
                date: new Date().toISOString().split('T')[0],
                status: 'pending',
            });

            await push(ref(db, 'notifications'), {
                userId: examModal.data.patientId,
                title: isAr ? 'تقرير طبي جديد' : 'New Medical Report',
                message: isAr
                    ? `د. ${userProfile.fullName} قام بإنهاء كشفك وكتابة التقرير والوصفة الطبية.`
                    : `Dr. ${userProfile.fullName} completed your consultation and uploaded your clinical report & prescription.`,
                date: new Date().toISOString(),
                isRead: false,
                type: 'report',
            });

            toast.success(isAr ? 'تم إنهاء الكشف وحفظ التقرير بنجاح' : 'Consultation completed and report saved');
            setExamModal({ isOpen: false, data: null });
            setShowHistory(false);
            handleRefresh();
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر حفظ التقرير' : 'Failed to save report');
        }
    };

    const filteredAppts = filterMode === 'all'
        ? appointments
        : appointments.filter(a => a.date === selectedDate);

    const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
    const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

    const generateCalendarDays = () => {
        const year = viewDate.getFullYear();
        const month = viewDate.getMonth();
        const daysInMonth = getDaysInMonth(year, month);
        const firstDay = getFirstDayOfMonth(year, month);
        const days = [];
        for (let i = 0; i < firstDay; i++) days.push(null);
        for (let i = 1; i <= daysInMonth; i++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
            days.push({ day: i, dateStr });
        }
        return days;
    };

    const weekdayLabels = isAr
        ? ['أحد', 'ثين', 'ثلا', 'ربع', 'خميس', 'جمعة', 'سبت']
        : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return (
        <div className="space-y-8 pb-10">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'جدول المواعيد والكشوفات' : 'Appointments & Consultations'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {isAr
                            ? 'إدارة مواعيدك، فلترة الكشوفات، ومتابعة سجل الحالات.'
                            : 'Manage your daily schedule, run AI-assisted consultations, and issue QR prescriptions.'}
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={handleRefresh}
                        aria-label={isAr ? 'تحديث' : 'Refresh'}
                        className="w-11 h-11 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-500 hover:text-cyan-700 dark:hover:text-cyan-400 hover:border-cyan-300 dark:hover:border-cyan-800 transition-colors shadow-xs"
                    >
                        <span className="material-symbols-outlined">refresh</span>
                    </button>

                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setShowDatePicker(!showDatePicker)}
                            className="h-11 flex items-center gap-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 rounded-xl font-bold text-sm text-slate-700 dark:text-white hover:border-cyan-600 transition-colors shadow-xs tabular-nums"
                        >
                            <span className="material-symbols-outlined text-cyan-600 text-xl">calendar_month</span>
                            {filterMode === 'all' ? (isAr ? 'عرض الكل' : 'All Dates') : selectedDate}
                        </button>

                        {showDatePicker && (
                            <div className="absolute top-full end-0 mt-2 z-[50] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xl w-[300px]">
                                <div className="flex justify-between items-center mb-4">
                                    <h4 className="font-extrabold text-slate-900 dark:text-white text-sm">
                                        {viewDate.toLocaleString(isAr ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' })}
                                    </h4>
                                    <div className="flex gap-1">
                                        <button
                                            type="button"
                                            onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))}
                                            className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500"
                                        >
                                            <span className="material-symbols-outlined text-sm">chevron_left</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))}
                                            className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500"
                                        >
                                            <span className="material-symbols-outlined text-sm">chevron_right</span>
                                        </button>
                                    </div>
                                </div>
                                <div className="grid grid-cols-7 gap-1 mb-4">
                                    {weekdayLabels.map(d => (
                                        <div key={d} className="text-center text-[10px] font-bold text-slate-400 uppercase py-1">{d}</div>
                                    ))}
                                    {generateCalendarDays().map((d, index) => {
                                        if (!d) return <div key={`empty-${index}`} className="h-8" />;
                                        const isSelected = selectedDate === d.dateStr && filterMode === 'daily';
                                        return (
                                            <button
                                                type="button"
                                                key={d.dateStr}
                                                onClick={() => { setSelectedDate(d.dateStr); setFilterMode('daily'); setShowDatePicker(false); }}
                                                className={`h-8 rounded-lg text-xs font-bold transition-colors flex items-center justify-center tabular-nums ${
                                                    isSelected
                                                        ? 'bg-cyan-700 text-white shadow-xs'
                                                        : 'hover:bg-cyan-50 dark:hover:bg-cyan-950/40 text-slate-700 dark:text-slate-300'
                                                }`}
                                            >
                                                {d.day}
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                                    <button
                                        type="button"
                                        onClick={() => { setFilterMode('all'); setShowDatePicker(false); }}
                                        className="w-full py-2.5 bg-cyan-700 hover:bg-cyan-800 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                                    >
                                        <span className="material-symbols-outlined text-sm">list_alt</span>
                                        {isAr ? 'عرض كافة المواعيد' : 'Show All Appointments'}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {refillRequests.length > 0 && (
                <div className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-amber-600" aria-hidden="true">autorenew</span>
                            <span className="text-xs font-extrabold text-amber-900 dark:text-amber-300">
                                {isAr
                                    ? `طلبات تجديد الروشتات بانتظار موافقتك (${refillRequests.length})`
                                    : `Pending Prescription Refill Requests (${refillRequests.length})`}
                            </span>
                        </div>
                    </div>
                    <div className="space-y-2">
                        {refillRequests.map((req) => (
                            <div key={req.id} className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/60 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <p className="text-sm font-bold text-slate-900 dark:text-white">{req.patientName}</p>
                                    <p className="text-xs text-slate-500">
                                        {(req.medications || []).map((m) => m.name).join(', ') || (isAr ? 'روشتة سابقة' : 'Previous prescription')}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleRefillDecision(req, 'approved')}
                                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                                    >
                                        {isAr ? 'موافقة' : 'Approve'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleRefillDecision(req, 'denied')}
                                        className="px-3.5 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 hover:bg-red-600 hover:text-white text-red-600 dark:text-red-400 text-xs font-bold transition-colors"
                                    >
                                        {isAr ? 'رفض' : 'Decline'}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                <div className="lg:col-span-1 space-y-5">
                    <div className="bg-gradient-to-br from-cyan-700 to-cyan-900 rounded-2xl p-6 text-white shadow-lg overflow-hidden relative">
                        <p className="text-cyan-100 text-xs font-bold uppercase tracking-wider mb-1">
                            {isAr ? 'إجمالي الحالات المعروضة' : 'Total Displayed Cases'}
                        </p>
                        <h3 className="text-4xl font-extrabold tabular-nums">{filteredAppts.length}</h3>
                        <div className="mt-6 flex flex-wrap gap-2">
                            <span className="px-3 py-1 bg-white/15 rounded-lg text-xs font-bold tabular-nums">
                                {isAr ? 'مكتمل:' : 'Completed:'} {filteredAppts.filter(a => a.status === 'completed').length}
                            </span>
                            <span className="px-3 py-1 bg-white/15 rounded-lg text-xs font-bold tabular-nums">
                                {isAr ? 'انتظار:' : 'Waiting:'} {filteredAppts.filter(a => a.status !== 'completed').length}
                            </span>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
                        <h4 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                            <span className="material-symbols-outlined text-cyan-600 text-lg">filter_list</span>
                            {isAr ? 'حالة الفلترة' : 'Filter View'}
                        </h4>
                        <div className="space-y-2">
                            <button
                                type="button"
                                onClick={() => setFilterMode('daily')}
                                className={`w-full px-4 py-3 rounded-xl flex items-center justify-between border transition-all text-sm font-bold ${
                                    filterMode === 'daily'
                                        ? 'border-cyan-600 bg-cyan-50/70 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300'
                                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                                }`}
                            >
                                <span>{isAr ? 'عرض حسب اليوم' : 'Daily View'}</span>
                                {filterMode === 'daily' && <span className="w-2 h-2 bg-cyan-600 rounded-full" />}
                            </button>
                            <button
                                type="button"
                                onClick={() => setFilterMode('all')}
                                className={`w-full px-4 py-3 rounded-xl flex items-center justify-between border transition-all text-sm font-bold ${
                                    filterMode === 'all'
                                        ? 'border-cyan-600 bg-cyan-50/70 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300'
                                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                                }`}
                            >
                                <span>{isAr ? 'عرض كافة السجلات' : 'All Records'}</span>
                                {filterMode === 'all' && <span className="w-2 h-2 bg-cyan-600 rounded-full" />}
                            </button>
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-3 space-y-4">
                    {loading ? (
                        <div className="bg-white dark:bg-slate-900 rounded-2xl p-16 text-center border border-slate-200 dark:border-slate-800">
                            <div className="w-10 h-10 border-4 border-cyan-200 dark:border-cyan-900 border-t-cyan-600 rounded-full animate-spin mx-auto mb-3" />
                            <p className="text-sm font-semibold text-slate-500">
                                {isAr ? 'جاري مزامنة قاعدة البيانات...' : 'Syncing schedule...'}
                            </p>
                        </div>
                    ) : filteredAppts.length === 0 ? (
                        <div className="bg-white dark:bg-slate-900 rounded-2xl p-16 text-center border-2 border-dashed border-slate-200 dark:border-slate-800">
                            <span className="material-symbols-outlined text-5xl text-slate-300 dark:text-slate-700 mb-3">event_available</span>
                            <p className="font-bold text-slate-600 dark:text-slate-400 text-base">
                                {isAr ? 'لا توجد سجلات مطابقة لمعايير البحث حالياً' : 'No appointments match this filter'}
                            </p>
                            <button
                                type="button"
                                onClick={() => setFilterMode('all')}
                                className="mt-4 text-sm text-cyan-700 dark:text-cyan-400 font-bold hover:underline"
                            >
                                {isAr ? 'عرض كافة المواعيد السابقة' : 'View all past & upcoming appointments'}
                            </button>
                        </div>
                    ) : filteredAppts.map(appt => (
                        <div
                            key={appt.id}
                            className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-cyan-500/40 transition-all shadow-xs"
                        >
                            <div className="flex items-center gap-4">
                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                                    appt.status === 'completed'
                                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                                        : 'bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-400'
                                }`}>
                                    <span className="material-symbols-outlined text-2xl">
                                        {appt.status === 'completed' ? 'check_circle' : 'person'}
                                    </span>
                                </div>
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h4 className="font-extrabold text-slate-900 dark:text-white text-base">{appt.patientName}</h4>
                                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider tabular-nums">
                                            #{appt.id.slice(-6).toUpperCase()}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3 text-xs font-semibold text-slate-500 mt-1 tabular-nums">
                                        <span className="flex items-center gap-1">
                                            <span className="material-symbols-outlined text-sm">calendar_month</span>
                                            <span>{appt.date}</span>
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <span className="material-symbols-outlined text-sm">schedule</span>
                                            <span dir="ltr">{appt.time}</span>
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                                {(appt.visitMode === 'telehealth' || appt.roomId === 'telehealth') && appt.status !== 'completed' && (
                                    <button
                                        type="button"
                                        onClick={() => setVideoAppt(appt)}
                                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
                                    >
                                        <span className="material-symbols-outlined text-base" aria-hidden="true">videocam</span>
                                        <span>{isAr ? 'مكالمة فيديو' : 'Video Call'}</span>
                                    </button>
                                )}
                                {appt.status !== 'completed' ? (
                                    <button
                                        type="button"
                                        onClick={() => handleOpenExam(appt)}
                                        className="bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-colors"
                                    >
                                        {isAr ? 'بدء الكشف الطبي' : 'Start Exam'}
                                    </button>
                                ) : (
                                    <div className="flex flex-col items-start sm:items-end gap-1">
                                        <span className="text-emerald-700 dark:text-emerald-400 font-bold text-[11px] px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/50 rounded-lg flex items-center gap-1 border border-emerald-200/70 dark:border-emerald-900/50">
                                            <span className="material-symbols-outlined text-xs">verified</span>
                                            {isAr ? 'مكتمل ومؤرشف' : 'Completed'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                generatePrescriptionPDF({
                                                    prescriptionId: appt.id,
                                                    patientName: appt.patientName,
                                                    doctorName: userProfile?.fullName || appt.doctorName,
                                                    date: appt.date,
                                                    diagnosis: appt.doctorNotes || appt.diagnosis,
                                                    medications: appt.prescriptions || [],
                                                    allergies: appt.allergies || appt.intake?.allergies || '',
                                                })
                                            }
                                            className="text-xs font-bold text-cyan-700 dark:text-cyan-400 hover:underline flex items-center gap-1"
                                        >
                                            <span className="material-symbols-outlined text-sm" aria-hidden="true">qr_code_2</span>
                                            {isAr ? 'تحميل روشتة PDF' : 'Download QR PDF'}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <Modal
                isOpen={examModal.isOpen}
                onClose={() => { setExamModal({ isOpen: false, data: null }); setShowHistory(false); }}
                title={
                    isAr
                        ? `كشف طبي: ${examModal.data?.patientName || ''}`
                        : `Consultation: ${examModal.data?.patientName || ''}`
                }
                maxWidth="max-w-4xl"
            >
                <div className="flex flex-col gap-6">
                    {/* Critical Allergy & Chronic Conditions Banner */}
                    {(examModal.data?.intake?.allergies || examModal.data?.allergies || patientMeta?.allergies || examModal.data?.intake?.chronicConditions || patientMeta?.chronicConditions) && (
                        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex items-start gap-3">
                            <span className="material-symbols-outlined text-red-600 dark:text-red-400 text-2xl shrink-0" aria-hidden="true">warning</span>
                            <div>
                                <p className="text-xs font-extrabold text-red-700 dark:text-red-300 uppercase tracking-wide">
                                    {isAr ? 'تنبيه سريري — حساسية وأمراض مزمنة' : 'Clinical Alert — Allergies & Chronic Conditions'}
                                </p>
                                <p className="text-sm font-bold text-red-900 dark:text-red-100 mt-0.5">
                                    {isAr ? 'الحساسية:' : 'Allergies:'}{' '}
                                    {examModal.data?.intake?.allergies || examModal.data?.allergies || patientMeta?.allergies || (isAr ? 'غير مسجلة' : 'None reported')}
                                    {(examModal.data?.intake?.chronicConditions || patientMeta?.chronicConditions) && (
                                        <>
                                            {' • '}
                                            {isAr ? 'الأمراض المزمنة:' : 'Chronic:'}{' '}
                                            {examModal.data?.intake?.chronicConditions || patientMeta?.chronicConditions}
                                        </>
                                    )}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Pre-Visit Digital Intake Summary + AI Pre-Visit Brief */}
                    <div className="p-4 rounded-2xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200/70 dark:border-cyan-900/50 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-cyan-700 dark:text-cyan-400 text-xl" aria-hidden="true">summarize</span>
                                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                    {isAr ? 'ملخص ما قبل الزيارة (مسودة AI خاضعة للمراجعة)' : 'Pre-Visit Intake & AI Draft Brief'}
                                </h4>
                            </div>
                            {proEnabled && (
                                <button
                                    type="button"
                                    onClick={handleGenerateBrief}
                                    disabled={loadingBrief}
                                    className="px-3.5 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
                                >
                                    {loadingBrief ? (
                                        <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        <span className="material-symbols-outlined text-base" aria-hidden="true">auto_awesome</span>
                                    )}
                                    <span>{isAr ? 'توليد مسودة ملخص AI' : 'Generate AI Draft Brief'}</span>
                                </button>
                            )}
                        </div>
                        {!proEnabled && (
                            <ProUpsellNotice
                                featureName={isAr ? 'مسودات AI قبل الكشف وVoice-to-SOAP' : 'AI Pre-Visit Briefs & Voice-to-SOAP'}
                            />
                        )}

                        {examModal.data?.intake && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
                                    <span className="text-slate-400 font-semibold block">
                                        {isAr ? 'الشكوى الرئيسية' : 'Chief Complaint'}
                                    </span>
                                    <span className="font-bold text-slate-800 dark:text-slate-100">
                                        {examModal.data.intake.chiefComplaint || '-'}
                                    </span>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
                                    <span className="text-slate-400 font-semibold block">
                                        {isAr ? 'الأدوية الحالية' : 'Current Medications'}
                                    </span>
                                    <span className="font-bold text-slate-800 dark:text-slate-100">
                                        {examModal.data.intake.currentMedications || (isAr ? 'لا يوجد' : 'None')}
                                    </span>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
                                    <span className="text-slate-400 font-semibold block">
                                        {isAr ? 'شدة الأعراض' : 'Symptom Severity'}
                                    </span>
                                    <span className="font-extrabold text-cyan-700 dark:text-cyan-400 tabular-nums">
                                        {examModal.data.intake.severity || '-'}/10
                                    </span>
                                </div>
                            </div>
                        )}

                        {preVisitBrief && (
                            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800 space-y-2 text-xs">
                                <p className="font-bold text-slate-800 dark:text-slate-100 leading-relaxed">{preVisitBrief.summary}</p>
                                {preVisitBrief.keyPoints?.length > 0 && (
                                    <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                                        {preVisitBrief.keyPoints.map((pt, idx) => (
                                            <li key={idx}>• {pt}</li>
                                        ))}
                                    </ul>
                                )}
                                {preVisitBrief.riskFlags?.length > 0 && (
                                    <div className="pt-2 border-t border-red-100 dark:border-red-900/50 text-red-600 dark:text-red-400 font-bold">
                                        {isAr ? 'تنبيهات:' : 'Risk Flags:'} {preVisitBrief.riskFlags.join(' — ')}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <VitalsStats vitals={vitals} historyCount={history.length} onShowHistory={() => setShowHistory(true)} isAr={isAr} />
                    {showHistory && <HistoryPanel history={history} onClose={() => setShowHistory(false)} isAr={isAr} />}

                    {/* SOAP Note Template Picker + Voice-to-SOAP Dictation */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                                {isAr ? 'قوالب SOAP الجاهزة:' : 'SOAP Templates:'}
                            </span>
                            {SOAP_TEMPLATES.map((tpl) => (
                                <button
                                    key={tpl.id}
                                    type="button"
                                    onClick={() => handleApplySoapTemplate(tpl)}
                                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-700 hover:text-white text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                                >
                                    + {isAr ? tpl.labelAr : (tpl.labelEn || tpl.labelAr)}
                                </button>
                            ))}
                        </div>
                        <button
                            type="button"
                            disabled={!proEnabled}
                            onClick={toggleVoiceDictation}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                                isDictating
                                    ? 'bg-red-600 text-white animate-pulse'
                                    : 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 hover:bg-cyan-700 hover:text-white'
                            }`}
                        >
                            <span className="material-symbols-outlined text-base" aria-hidden="true">
                                {isDictating ? 'stop_circle' : 'mic'}
                            </span>
                            <span>
                                {isDictating
                                    ? (isAr ? 'إيقاف الإملاء' : 'Stop Dictation')
                                    : (isAr ? 'مسودة Voice-to-SOAP (Pro)' : 'Voice-to-SOAP Draft (Pro)')}
                            </span>
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <DiagnosisSection notes={notes} setNotes={setNotes} isAr={isAr} />
                        <VitalsEntry vitalsForm={vitalsForm} setVitalsForm={setVitalsForm} isAr={isAr} />
                    </div>

                    {/* Vision AI Image Analysis */}
                    <div className="bg-slate-50 dark:bg-slate-800/50 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl p-5 text-center relative overflow-hidden">
                        <input
                            type="file"
                            ref={fileInputRef}
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="absolute inset-0 opacity-0 cursor-pointer z-10"
                        />
                        <div className="relative z-0">
                            {imagePreview ? (
                                <div className="text-start">
                                    <div className="flex items-center justify-between mb-3">
                                        <h5 className="font-bold text-sm text-slate-900 dark:text-white">
                                            {isAr ? 'تحليل الأشعة والنتائج المعملية (Vision AI)' : 'Radiology & Lab Image Analysis (Vision AI)'}
                                        </h5>
                                        <button
                                            type="button"
                                            onClick={() => { setImageAnalysis(null); setImagePreview(null); }}
                                            className="text-xs font-bold text-red-500 relative z-20"
                                        >
                                            {isAr ? 'حذف' : 'Remove'}
                                        </button>
                                    </div>
                                    <div className="mb-3 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 h-44 relative">
                                        <img src={imagePreview} alt="Upload preview" className="w-full h-full object-cover" />
                                        {isAnalyzingImage && (
                                            <div className="absolute inset-0 bg-slate-950/60 flex items-center justify-center text-white text-xs font-bold">
                                                {isAr ? 'جاري التحليل...' : 'Analyzing image...'}
                                            </div>
                                        )}
                                    </div>
                                    {imageAnalysis && <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{imageAnalysis.analysis}</p>}
                                </div>
                            ) : (
                                <div className="py-3">
                                    <span className="material-symbols-outlined text-3xl text-slate-400 mb-1">add_photo_alternate</span>
                                    <p className="text-xs font-bold text-slate-500">
                                        {isAr ? 'ارفع صورة للأشعة أو التحاليل للتحليل بالذكاء الاصطناعي (اختياري)' : 'Upload an X-ray or lab scan for Vision AI analysis (optional)'}
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Gemini Clinical Decision Support (Doctor-Reviewed Drafts Only) */}
                    {proEnabled && (
                    <div className="bg-slate-900 dark:bg-slate-950 rounded-2xl p-6 text-white shadow-xl border border-cyan-600/20 space-y-4">
                        <AIDraftBanner compact />
                        <div className="flex flex-wrap justify-between items-center gap-3">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 bg-cyan-500/15 rounded-xl flex items-center justify-center border border-cyan-500/30">
                                    <span className="material-symbols-outlined text-cyan-400">auto_awesome</span>
                                </div>
                                <div>
                                    <h4 className="font-extrabold text-base">
                                        {isAr ? 'مساعد المسودات السريرية (AI Draft)' : 'AI Clinical Draft Copilot'}
                                    </h4>
                                    <p className="text-[11px] text-slate-400">
                                        {isAr ? 'مسودة مقترحة تتطلب مراجعة واعتماد الطبيب المختص' : 'Doctor-reviewed drafts only — never autonomous medical advice'}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={handleAIAnalysis}
                                disabled={isAnalyzing || cooldown > 0}
                                className="bg-white text-slate-900 px-5 py-2.5 rounded-xl text-xs font-bold hover:bg-cyan-500 hover:text-white transition-colors disabled:opacity-50"
                            >
                                {isAnalyzing
                                    ? (isAr ? 'جاري التحليل...' : 'Analyzing...')
                                    : cooldown > 0
                                        ? (isAr ? `متاح بعد ${cooldown}ث` : `Retry in ${cooldown}s`)
                                        : (isAr ? 'تحليل الحالة' : 'Analyze Case')}
                            </button>
                        </div>

                        {aiResult && aiResult._error === 'rate_limit' && (
                            <div className="bg-white/5 p-5 rounded-xl border border-white/10 text-center">
                                <span className="material-symbols-outlined text-3xl text-amber-400 mb-2">hourglass_empty</span>
                                <h4 className="font-bold text-amber-300 text-sm mb-1">
                                    {isAr ? 'عذراً، ضغط كبير على المساعد' : 'AI Rate Limit Reached'}
                                </h4>
                                <p className="text-xs text-slate-400">
                                    {isAr ? 'يرجى الانتظار دقيقة واحدة ثم المحاولة مرة أخرى.' : 'Please wait one minute and try again.'}
                                </p>
                            </div>
                        )}

                        {aiResult && !aiResult._error && (
                            <div className="space-y-4">
                                <div className="bg-white/5 p-4 rounded-xl border border-white/10">
                                    <p className="text-sm font-medium leading-relaxed text-slate-100">{aiResult.summary}</p>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl">
                                        <div className="flex justify-between items-center mb-3">
                                            <h5 className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
                                                {isAr ? 'الأدوية المقترحة' : 'Suggested Medications'}
                                            </h5>
                                            <button
                                                type="button"
                                                onClick={applyAISuggestions}
                                                className="bg-emerald-500 hover:bg-emerald-600 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold"
                                            >
                                                {isAr ? 'تطبيق الكل' : 'Apply All'}
                                            </button>
                                        </div>
                                        <div className="space-y-2.5">
                                            {aiResult.suggestions?.map((s, i) => (
                                                <div key={i} className="p-3 bg-white/5 rounded-xl border border-white/10 flex flex-col gap-1">
                                                    <div className="flex justify-between items-center gap-2">
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                type="button"
                                                                className="font-bold text-sm text-white hover:text-cyan-400 transition-colors flex items-center gap-1"
                                                                onClick={() => handleShowDrugInfo(s.name, s.type || 'General')}
                                                            >
                                                                {s.name}
                                                                <span className="material-symbols-outlined text-xs opacity-60">info</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={async () => {
                                                                    if (swappingIdx === `ai-${i}`) return;
                                                                    setSwappingIdx(`ai-${i}`);
                                                                    const res = await getDrugAlternative(s.name);
                                                                    if (res && res.alternatives && res.alternatives.length > 0) {
                                                                        const alt = res.alternatives[0];
                                                                        const newSug = [...aiResult.suggestions];
                                                                        newSug[i] = { ...newSug[i], name: alt.name, dose: alt.dose || newSug[i].dose };
                                                                        setAiResult({ ...aiResult, suggestions: newSug });
                                                                        toast.success(isAr ? `تم استبدال الدواء بـ ${alt.name}` : `Swapped to ${alt.name}`);
                                                                    } else {
                                                                        toast.error(isAr ? 'لم يتم العثور على بديل مختلف حالياً' : 'No alternative found right now');
                                                                    }
                                                                    setSwappingIdx(null);
                                                                }}
                                                                className={`w-6 h-6 rounded-md bg-white/10 text-slate-300 hover:text-emerald-400 flex items-center justify-center ${swappingIdx === `ai-${i}` ? 'animate-spin text-emerald-400' : ''}`}
                                                                title={isAr ? 'تبديل ببديل متاح' : 'Swap with alternative'}
                                                            >
                                                                <span className="material-symbols-outlined text-sm">sync</span>
                                                            </button>
                                                        </div>
                                                        {s.inStock ? (
                                                            <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-bold">
                                                                {isAr ? 'متوفر' : 'In Stock'}
                                                            </span>
                                                        ) : (
                                                            <span className="text-[10px] bg-red-500/20 text-red-300 px-2 py-0.5 rounded font-bold">
                                                                {isAr ? 'غير متوفر' : 'Out of Stock'}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-[11px] text-slate-400">{s.dose} — {s.freq}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="bg-cyan-500/10 border border-cyan-500/20 p-4 rounded-xl">
                                        <h5 className="text-[11px] font-bold text-cyan-300 uppercase tracking-wider mb-3">
                                            {isAr ? 'تنبيهات AI' : 'Clinical Cautions'}
                                        </h5>
                                        <ul className="space-y-1.5">
                                            {aiResult.warnings?.map((w, i) => (
                                                <li key={i} className="text-xs font-medium text-slate-300 leading-relaxed">• {w}</li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                    )}

                    <PrescriptionSection
                        prescription={prescription}
                        setPrescription={setPrescription}
                        userProfile={userProfile}
                        onCheckInteractions={handleInteractionCheck}
                        isChecking={isCheckingInteractions}
                        interactionData={interactionData}
                        swappingIdx={swappingIdx}
                        setSwappingIdx={setSwappingIdx}
                        isAr={isAr}
                    />

                    {aiDraftUsed && (
                        <label className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={clinicianVerified}
                                onChange={(e) => setClinicianVerified(e.target.checked)}
                                className="mt-0.5 w-4 h-4 rounded border-amber-400 text-[#2E7EB8] focus:ring-[#2E7EB8]"
                            />
                            <span className="text-xs font-bold text-amber-900 dark:text-amber-200 leading-relaxed">
                                {isAr
                                    ? 'أقر كطبيب مرخص بأنني راجعت وتحققت سريرياً من جميع الملاحظات ومسودات الذكاء الاصطناعي والروشتة الدوائية قبل الاعتماد والحفظ.'
                                    : 'Physician Attestation: I have clinically reviewed and verified all notes, AI-generated drafts, and prescriptions before signing and saving.'}
                            </span>
                        </label>
                    )}

                    <div className="flex flex-col sm:flex-row gap-3">
                        <button
                            type="button"
                            onClick={() =>
                                generatePrescriptionPDF({
                                    prescriptionId: examModal.data?.id,
                                    patientName: examModal.data?.patientName,
                                    doctorName: userProfile?.fullName || examModal.data?.doctorName,
                                    date: examModal.data?.date,
                                    diagnosis: notes,
                                    medications: prescription.filter((p) => p.name),
                                    allergies: examModal.data?.intake?.allergies || patientMeta?.allergies || '',
                                })
                            }
                            className="sm:w-56 py-3.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                        >
                            <span className="material-symbols-outlined text-lg" aria-hidden="true">qr_code_2</span>
                            <span>{isAr ? 'تحميل روشتة PDF (QR)' : 'Download QR PDF'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleFinishExam}
                            className="flex-1 py-3.5 bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white rounded-xl font-extrabold text-sm transition-colors shadow-sm"
                        >
                            {isAr ? 'إنهاء الكشف وحفظ التقرير' : 'Complete Exam & Save Report'}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Drug Info Modal */}
            <Modal
                isOpen={drugInfoModal.isOpen}
                onClose={() => setDrugInfoModal({ isOpen: false, data: null, drugName: '' })}
                title={isAr ? `تفاصيل الدواء: ${drugInfoModal.drugName}` : `Medication Details: ${drugInfoModal.drugName}`}
                maxWidth="max-w-2xl"
            >
                {isLoadingDrugInfo ? (
                    <div className="py-16 text-center">
                        <div className="w-10 h-10 border-4 border-cyan-200 border-t-cyan-700 rounded-full animate-spin mx-auto mb-3" />
                        <p className="text-sm font-semibold text-slate-500">
                            {isAr ? 'جاري جلب تفاصيل الدواء...' : 'Fetching pharmacology details...'}
                        </p>
                    </div>
                ) : drugInfoModal.data ? (
                    <div className="space-y-5">
                        <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-5 border border-slate-200/70 dark:border-slate-700">
                            <h5 className="font-extrabold text-sm text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                                <span className="material-symbols-outlined text-blue-500 text-lg">database</span>
                                {isAr ? 'البيانات الأساسية' : 'Basic Information'}
                            </h5>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">
                                        {isAr ? 'الاسم العلمي' : 'Generic Name'}
                                    </span>
                                    <p className="font-bold text-xs text-slate-800 dark:text-slate-200">
                                        {drugInfoModal.data.genericName || (isAr ? 'غير متوفر' : 'N/A')}
                                    </p>
                                </div>
                                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">
                                        {isAr ? 'الاسم التجاري' : 'Brand Name'}
                                    </span>
                                    <p className="font-bold text-xs text-slate-800 dark:text-slate-200">
                                        {drugInfoModal.data.brandName || (isAr ? 'غير متوفر' : 'N/A')}
                                    </p>
                                </div>
                                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">
                                        {isAr ? 'الفئة الدوائية' : 'Drug Class'}
                                    </span>
                                    <p className="font-bold text-xs text-slate-800 dark:text-slate-200">
                                        {drugInfoModal.data.drugClass || (isAr ? 'غير متوفر' : 'N/A')}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="bg-emerald-50/60 dark:bg-emerald-950/20 rounded-2xl p-5 border border-emerald-200/70 dark:border-emerald-900/40 space-y-3">
                            <h5 className="font-extrabold text-sm text-emerald-800 dark:text-emerald-400 flex items-center gap-2">
                                <span className="material-symbols-outlined text-lg">medical_information</span>
                                {isAr ? 'بيانات الاستخدام' : 'Clinical Usage'}
                            </h5>
                            <div className="p-3.5 bg-white/80 dark:bg-slate-900/70 rounded-xl">
                                <span className="text-[10px] font-bold text-emerald-600 uppercase block mb-0.5">
                                    {isAr ? 'دواعي الاستعمال' : 'Indications'}
                                </span>
                                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
                                    {drugInfoModal.data.indications || (isAr ? 'غير متوفر' : 'N/A')}
                                </p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="p-3.5 bg-white/80 dark:bg-slate-900/70 rounded-xl">
                                    <span className="text-[10px] font-bold text-emerald-600 uppercase block mb-0.5">
                                        {isAr ? 'الجرعة' : 'Dosage'}
                                    </span>
                                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                        {drugInfoModal.data.dosage || (isAr ? 'غير متوفر' : 'N/A')}
                                    </p>
                                </div>
                                <div className="p-3.5 bg-white/80 dark:bg-slate-900/70 rounded-xl">
                                    <span className="text-[10px] font-bold text-emerald-600 uppercase block mb-0.5">
                                        {isAr ? 'طريقة الإعطاء' : 'Route'}
                                    </span>
                                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                        {drugInfoModal.data.route || (isAr ? 'غير متوفر' : 'N/A')}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="bg-red-50/60 dark:bg-red-950/20 rounded-2xl p-5 border border-red-200/70 dark:border-red-900/40 space-y-3">
                            <h5 className="font-extrabold text-sm text-red-700 dark:text-red-400 flex items-center gap-2">
                                <span className="material-symbols-outlined text-lg">warning</span>
                                {isAr ? 'القيود والمخاطر' : 'Safety & Contraindications'}
                            </h5>
                            <div className="p-3.5 bg-white/80 dark:bg-slate-900/70 rounded-xl">
                                <span className="text-[10px] font-bold text-red-600 uppercase block mb-0.5">
                                    {isAr ? 'موانع الاستعمال' : 'Contraindications'}
                                </span>
                                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
                                    {drugInfoModal.data.contraindications || (isAr ? 'غير متوفر' : 'N/A')}
                                </p>
                            </div>
                            <div className="p-3.5 bg-white/80 dark:bg-slate-900/70 rounded-xl">
                                <span className="text-[10px] font-bold text-red-600 uppercase block mb-0.5">
                                    {isAr ? 'الآثار الجانبية' : 'Side Effects'}
                                </span>
                                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
                                    {drugInfoModal.data.sideEffects || (isAr ? 'غير متوفر' : 'N/A')}
                                </p>
                            </div>
                            <div className="p-3.5 bg-white/80 dark:bg-slate-900/70 rounded-xl">
                                <span className="text-[10px] font-bold text-red-600 uppercase block mb-0.5">
                                    {isAr ? 'التداخلات الدوائية' : 'Drug Interactions'}
                                </span>
                                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
                                    {drugInfoModal.data.interactions || (isAr ? 'غير متوفر' : 'N/A')}
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setDrugInfoModal({ isOpen: false, data: null, drugName: '' })}
                            className="w-full py-3 bg-slate-900 dark:bg-slate-800 text-white rounded-xl font-bold text-sm hover:opacity-90 transition-opacity"
                        >
                            {isAr ? 'إغلاق التفاصيل' : 'Close Details'}
                        </button>
                    </div>
                ) : (
                    <div className="py-16 text-center text-sm text-slate-400 font-semibold">
                        {isAr ? 'عذراً، لم نتمكن من العثور على معلومات لهذا الدواء.' : 'Unable to find pharmacology details for this medication.'}
                    </div>
                )}
            </Modal>

            <TelehealthModal
                isOpen={Boolean(videoAppt)}
                onClose={() => setVideoAppt(null)}
                appointment={videoAppt}
                userDisplayName={userProfile?.fullName ? `Dr. ${userProfile.fullName}` : 'Doctor'}
            />
        </div>
    );
}
