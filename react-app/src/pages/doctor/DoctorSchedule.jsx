import { useState, useEffect, useRef } from 'react';
import { db } from '../../firebase';
import { ref, get, update, push, onValue, set, remove } from 'firebase/database';
import { useAuth } from '../../contexts/AuthContext';
import Modal from '../../components/Modal';
import TelehealthModal from '../../components/TelehealthModal';
import { analyzeClinicalData, analyzeMedicalImage, checkDrugInteractions, getDrugAlternative, getDrugInfo, generatePreVisitBrief } from '../../services/ai_service';
import { SOAP_TEMPLATES, formatSoapToNotes } from '../../utils/clinicalTemplates';
import { generatePrescriptionPDF } from '../../utils/pdfGenerator';
import toast from 'react-hot-toast';

// --- Sub-Components ---

const VitalsStats = ({ vitals, onShowHistory, historyCount }) => (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-50/80 dark:bg-slate-800/50 p-5 rounded-2xl border border-white dark:border-slate-700 shadow-sm flex flex-col items-center justify-center text-center group hover:bg-white dark:hover:bg-slate-800 hover:shadow-md transition-all">
            <div className="w-10 h-10 bg-white dark:bg-slate-900 rounded-xl shadow-sm flex items-center justify-center text-cyan-600 mb-3 group-hover:scale-110 transition-transform">
                <span className="material-symbols-outlined">cake</span>
            </div>
            <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">العمر</span>
            <span className="text-lg font-black text-slate-800 dark:text-white">{vitals?.age ? `${vitals.age} سنة` : '--'}</span>
        </div>
        <div className="bg-slate-50/80 dark:bg-slate-800/50 p-5 rounded-2xl border border-white dark:border-slate-700 shadow-sm flex flex-col items-center justify-center text-center group hover:bg-white dark:hover:bg-slate-800 hover:shadow-md transition-all">
            <div className="w-10 h-10 bg-white dark:bg-slate-900 rounded-xl shadow-sm flex items-center justify-center text-emerald-500 mb-3 group-hover:scale-110 transition-transform">
                <span className="material-symbols-outlined">monitor_heart</span>
            </div>
            <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">النبض</span>
            <span className="text-lg font-black text-slate-800 dark:text-white">{vitals?.pulse || vitals?.heartRate || '--'} bpm</span>
        </div>
        <div className="bg-slate-50/80 dark:bg-slate-800/50 p-5 rounded-2xl border border-white dark:border-slate-700 shadow-sm flex flex-col items-center justify-center text-center group hover:bg-white dark:hover:bg-slate-800 hover:shadow-md transition-all">
            <div className="w-10 h-10 bg-white dark:bg-slate-900 rounded-xl shadow-sm flex items-center justify-center text-blue-500 mb-3 group-hover:scale-110 transition-transform">
                <span className="material-symbols-outlined">blood_pressure</span>
            </div>
            <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">الضغط</span>
            <span className="text-lg font-black text-slate-800 dark:text-white">{vitals?.bp || vitals?.bloodPressure || '--'}</span>
        </div>
        <div className="bg-cyan-700 p-5 rounded-2xl shadow-lg shadow-cyan-200/50 dark:shadow-none flex flex-col items-center justify-center text-center cursor-pointer hover:bg-cyan-800 transition-all group" onClick={onShowHistory}>
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center text-white mb-3 group-hover:rotate-12 transition-transform">
                <span className="material-symbols-outlined">history</span>
            </div>
            <span className="text-[10px] font-black text-cyan-100 uppercase tracking-widest">السجل</span>
            <span className="text-lg font-black text-white">{historyCount} زيارة</span>
        </div>
    </div>
);

const HistoryPanel = ({ history, onClose }) => (
    <div className="absolute inset-0 bg-slate-900/10 backdrop-blur-md z-[100] animate-fade-in flex justify-end">
        <div className="w-full lg:w-[450px] bg-white dark:bg-slate-900 h-full shadow-[-20px_0_50px_rgba(0,0,0,0.1)] p-8 animate-slide-in-right overflow-y-auto custom-scrollbar border-l border-slate-100 dark:border-slate-800">
            <div className="flex justify-between items-center mb-8">
                <button onClick={onClose} className="w-10 h-10 flex items-center justify-center rounded-full bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500 hover:text-cyan-700 transition-all border border-slate-100 dark:border-slate-700">
                    <span className="material-symbols-outlined">close</span>
                </button>
                <h3 className="text-xl font-black text-slate-800 dark:text-white">السجل الطبي التاريخي</h3>
            </div>
            <div className="space-y-4">
                {history.length === 0 ? (
                    <div className="text-center py-20 opacity-30">
                        <span className="material-symbols-outlined text-6xl text-slate-400 dark:text-slate-600">folder_off</span>
                        <p className="mt-4 font-bold italic text-slate-500">لا يوجد سجلات سابقة لهذا المريض</p>
                    </div>
                ) : history.map((h, i) => (
                    <div key={i} className="bg-white dark:bg-slate-800/50 border-2 border-slate-50 dark:border-slate-800 p-6 rounded-2xl hover:border-cyan-200 dark:hover:border-rose-900 transition-all group shadow-sm hover:shadow-md">
                        <div className="flex justify-between items-center mb-4 flex-row-reverse">
                            <span className="px-3 py-1 bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 text-[10px] font-black rounded-full">{h.date}</span>
                            <span className="text-xs font-bold text-slate-400 dark:text-slate-500">د. {h.doctorName || 'المختص'}</span>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-300 font-bold leading-relaxed text-right mb-4">{h.doctorNotes || h.diagnosis}</p>
                        {h.prescriptions && (
                            <div className="flex flex-wrap gap-2 justify-end">
                                {h.prescriptions.map((p, j) => (
                                    <span key={j} className="text-[9px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-2 py-1 rounded-lg border border-slate-50 dark:border-slate-700"># {p.name}</span>
                                ))}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    </div>
);

const PrescriptionSection = ({ prescription, setPrescription, userProfile, onCheckInteractions, isChecking, interactionData, swappingIdx, setSwappingIdx }) => (
    <div className="bg-white dark:bg-slate-900 border-2 border-slate-50 dark:border-slate-800 rounded-2xl p-8 flex-1 flex flex-col shadow-sm relative overflow-hidden">
        {/* Interaction Alert Overlay */}
        {interactionData && interactionData.hasInteraction && (
            <div className="mb-6 animate-bounce-subtle">
                <div className={`p-6 rounded-3xl border-2 flex flex-col gap-3 text-right shadow-xl ${
                    interactionData.severity === 'high' ? 'bg-rose-50 dark:bg-rose-900/20 border-rose-200 dark:border-rose-900/50' : 
                    interactionData.severity === 'medium' ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-900/50' :
                    'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-900/50'
                }`}>
                    <div className="flex items-center justify-between flex-row-reverse">
                        <div className="flex items-center gap-3">
                            <span className={`material-symbols-outlined ${
                                interactionData.severity === 'high' ? 'text-rose-600' : 'text-amber-600'
                            }`}>warning</span>
                            <h5 className={`font-black ${
                                interactionData.severity === 'high' ? 'text-rose-700 dark:text-rose-400' : 'text-amber-700 dark:text-amber-400'
                            }`}>تنبيه تعارض دوائي ({interactionData.severity === 'high' ? 'خطير' : 'متوسط'})</h5>
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-widest opacity-40">AI Safety Guard</span>
                    </div>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300 leading-relaxed">{interactionData.explanation}</p>
                    
                    {interactionData.alternatives?.length > 0 && (
                        <div className="mt-2 space-y-2">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">البدائل المقترحة:</p>
                            {interactionData.alternatives.map((alt, i) => (
                                <div key={i} className="bg-white/50 dark:bg-slate-900/50 p-3 rounded-xl border border-white dark:border-slate-800 flex justify-between items-center flex-row-reverse">
                                    <div className="text-right">
                                        <p className="text-xs font-black text-emerald-600 dark:text-emerald-400">البديل: {alt.suggested}</p>
                                        <p className="text-[10px] font-bold text-slate-400">{alt.reason}</p>
                                    </div>
                                    <span className="text-[10px] font-bold line-through text-slate-400">{alt.original}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        )}

        <div className="flex justify-between items-center mb-8 flex-row-reverse">
            <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-cyan-50 dark:bg-cyan-950/60 rounded-xl flex items-center justify-center text-cyan-700 dark:text-cyan-400">
                    <span className="material-symbols-outlined">prescriptions</span>
                </div>
                <h4 className="font-black text-lg text-slate-800 dark:text-white">الروشتة الدوائية</h4>
            </div>
            <div className="flex gap-2">
                <button 
                    onClick={onCheckInteractions}
                    disabled={isChecking || prescription.length === 0}
                    className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl text-[10px] font-black hover:bg-cyan-700 hover:text-white transition-all disabled:opacity-50"
                >
                    {isChecking ? <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin"></span> : <span className="material-symbols-outlined text-sm">security</span>}
                    فحص التعارضات
                </button>
                <button 
                    onClick={() => setPrescription([...prescription, { name: '', dose: '', freq: '' }])}
                    className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center hover:bg-cyan-700 transition-all shadow-lg shadow-slate-200 active:scale-90 group"
                >
                    <span className="material-symbols-outlined group-hover:rotate-90 transition-transform">add</span>
                </button>
            </div>
        </div>

        <div className="space-y-4 flex-1 max-h-[420px] overflow-y-auto custom-scrollbar pl-2">
            {prescription.length === 0 ? (
                <div className="text-center py-20 opacity-20 italic font-bold flex flex-col items-center dark:text-slate-500">
                    <span className="material-symbols-outlined text-5xl mb-2">medication</span>
                    لا توجد أدوية مضافة
                </div>
            ) : prescription.map((med, idx) => (
                <div key={idx} className="bg-slate-50/80 dark:bg-slate-800/50 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 flex flex-col gap-4 group relative hover:bg-white dark:hover:bg-slate-800 hover:border-cyan-200 dark:hover:border-rose-900 transition-all hover:shadow-md">
                    <button 
                        onClick={() => setPrescription(prescription.filter((_, i) => i !== idx))}
                        className="absolute -right-2 -top-2 w-8 h-8 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-full text-slate-300 dark:text-slate-600 hover:text-cyan-700 hover:border-rose-600 flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 shadow-lg z-10"
                    >
                        <span className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                    <div className="flex items-center gap-3 flex-row-reverse">
                        <span className="w-2 h-2 bg-cyan-600 rounded-full"></span>
                        <div className="flex-1 relative group/input">
                            <input 
                                placeholder="اسم الدواء (تجاري أو علمي)"
                                className="w-full bg-transparent text-right font-black text-slate-800 dark:text-white outline-none focus:text-cyan-700 dark:focus:text-rose-400 transition-colors text-base"
                                value={med.name}
                                onChange={e => {
                                    const n = [...prescription]; n[idx].name = e.target.value; setPrescription(n);
                                }}
                            />
                            {med.name && (
                                <button 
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
                                    className={`absolute left-0 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-400 dark:text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-all flex items-center justify-center shadow-sm ${swappingIdx === idx ? 'animate-spin text-blue-600' : ''}`}
                                    title="تبديل ببديل تجاري مصري"
                                >
                                    <span className="material-symbols-outlined text-[18px]">sync</span>
                                </button>
                            )}
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="flex flex-col bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-50 dark:border-slate-800">
                            <span className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase mb-1 text-right">الجرعة</span>
                            <input 
                                className="w-full text-right bg-transparent font-bold text-xs outline-none text-slate-700 dark:text-slate-300"
                                placeholder="مثال: 500mg"
                                value={med.dose}
                                onChange={e => {
                                    const n = [...prescription]; n[idx].dose = e.target.value; setPrescription(n);
                                }}
                            />
                        </div>
                        <div className="flex flex-col bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-50 dark:border-slate-800">
                            <span className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase mb-1 text-right">التكرار</span>
                            <input 
                                className="w-full text-right bg-transparent font-bold text-xs outline-none text-slate-700 dark:text-slate-300"
                                placeholder="3 مرات يومياً"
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

        <div className="mt-8 pt-8 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between flex-row-reverse">
            <div className="text-right">
                <p className="text-[10px] font-black text-slate-300 dark:text-slate-600 uppercase tracking-widest mb-1">Doctor Authorization</p>
                <p className="font-black text-slate-800 dark:text-white text-base leading-none mb-1">د. {userProfile?.fullName}</p>
                <p className="text-[11px] font-bold text-cyan-700 dark:text-cyan-400 uppercase tracking-widest">{userProfile?.specialization || 'Consultant Specialist'}</p>
            </div>
            <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800/50 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-300 dark:text-slate-600 hover:border-cyan-200 hover:text-rose-200 transition-all group/sign cursor-pointer">
                <span className="material-symbols-outlined text-4xl group-hover/sign:scale-110 transition-transform">signature</span>
            </div>
        </div>
    </div>
);

const VitalsEntry = ({ vitalsForm, setVitalsForm }) => (
    <div className="bg-white dark:bg-slate-900 border-2 border-slate-50 dark:border-slate-800 rounded-2xl p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-8 flex-row-reverse">
            <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center text-blue-600 dark:text-blue-400">
                <span className="material-symbols-outlined">analytics</span>
            </div>
            <h4 className="font-black text-lg text-slate-800 dark:text-white">المؤشرات الحيوية</h4>
        </div>

        <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2 text-right">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest pr-2">ضغط الدم</label>
                <input 
                    placeholder="120/80"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 p-4 rounded-2xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-blue-500 transition-all font-bold text-center text-slate-800 dark:text-white"
                    value={vitalsForm.bp}
                    onChange={e => setVitalsForm({...vitalsForm, bp: e.target.value})}
                />
            </div>
            <div className="space-y-2 text-right">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest pr-2">السكري (mg/dL)</label>
                <input 
                    placeholder="90"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 p-4 rounded-2xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-blue-500 transition-all font-bold text-center text-slate-800 dark:text-white"
                    value={vitalsForm.sugar}
                    onChange={e => setVitalsForm({...vitalsForm, sugar: e.target.value})}
                />
            </div>
            <div className="space-y-2 text-right">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest pr-2">النبض (bpm)</label>
                <input 
                    placeholder="75"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 p-4 rounded-2xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-blue-500 transition-all font-bold text-center text-slate-800 dark:text-white"
                    value={vitalsForm.pulse}
                    onChange={e => setVitalsForm({...vitalsForm, pulse: e.target.value})}
                />
            </div>
            <div className="space-y-2 text-right">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest pr-2">الحرارة (C°)</label>
                <input 
                    placeholder="37"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 p-4 rounded-2xl outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-blue-500 transition-all font-bold text-center text-slate-800 dark:text-white"
                    value={vitalsForm.temp}
                    onChange={e => setVitalsForm({...vitalsForm, temp: e.target.value})}
                />
            </div>
        </div>
    </div>
);

const DiagnosisSection = ({ notes, setNotes }) => (
    <div className="relative">
        <div className="flex justify-between items-center mb-4 flex-row-reverse px-2">
            <label className="flex items-center gap-2">
                <span className="material-symbols-outlined text-cyan-700 dark:text-cyan-400 text-lg">edit_note</span>
                <span className="text-sm font-black text-slate-700 dark:text-slate-300">التشخيص الطبي</span>
            </label>
        </div>
        <textarea 
            rows="8"
            className="w-full bg-slate-50 dark:bg-slate-800 border-2 border-slate-50 dark:border-slate-700 p-6 rounded-2xl text-right font-bold text-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-600/20 focus:ring-4 focus:ring-rose-500/5 outline-none transition-all resize-none shadow-inner text-lg leading-relaxed"
            placeholder="ابدأ بكتابة الوصف التفصيلي للحالة والتشخيص النهائي هنا..."
            value={notes}
            onChange={e => setNotes(e.target.value)}
        ></textarea>
    </div>
);

const DetailRow = ({ icon, label, value, color = "text-slate-400" }) => (
    <div className="flex items-start gap-3 flex-row-reverse text-right bg-white/5 p-2 rounded-xl border border-white/5">
        <span className={`material-symbols-outlined text-[14px] mt-0.5 ${color}`}>{icon}</span>
        <div className="flex-1">
            <span className="text-[9px] font-black text-white/40 uppercase tracking-tighter block mb-0.5">{label}</span>
            <p className="text-[11px] font-medium text-slate-300 leading-normal">{value || 'غير محدد'}</p>
        </div>
    </div>
);

export default function DoctorSchedule() {
    const { currentUser, userProfile } = useAuth();
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedDate, setSelectedDate] = useState(new Date().toLocaleDateString('en-CA'));
    const [filterMode, setFilterMode] = useState('daily'); // 'daily' or 'all'
    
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

    const fileInputRef = useRef(null);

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
                const dateA = new Date(`${a.date} ${a.time.replace('PM', ' PM').replace('AM', ' AM')}`);
                const dateB = new Date(`${b.date} ${b.time.replace('PM', ' PM').replace('AM', ' AM')}`);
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
        } catch (err) { console.error(err); }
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
            } else {
                toast.error('تعذر توليد الملخص حالياً');
            }
        } catch (err) {
            console.error(err);
            toast.error('تعذر توليد الملخص حالياً');
        } finally {
            setLoadingBrief(false);
        }
    };

    const handleApplySoapTemplate = (tpl) => {
        setNotes(formatSoapToNotes(tpl));
        toast.success(`تم تطبيق قالب: ${tpl.labelAr}`);
    };

    // Real-time Refill Requests listener for this doctor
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
                title: status === 'approved' ? 'تمت الموافقة على تجديد الروشتة' : 'تم رفض طلب تجديد الروشتة',
                message: status === 'approved'
                    ? `وافق د. ${userProfile?.fullName} على إعادة صرف الروشتة. يمكنك طلب التوصيل الآن.`
                    : `يرجى حجز موعد متابعة مع د. ${userProfile?.fullName} قبل تجديد الدواء.`,
                date: new Date().toISOString(),
                isRead: false,
                type: 'refill_decision',
            });
            toast.success(status === 'approved' ? 'تمت الموافقة على التجديد' : 'تم رفض الطلب');
        } catch (err) {
            console.error(err);
            toast.error('تعذر تحديث طلب التجديد');
        }
    };

    const toggleVoiceDictation = () => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            toast.error('المتصفح لا يدعم الإملاء الصوتي (استخدم Chrome أو Edge)');
            return;
        }
        if (isDictating) {
            recognitionRef.current?.stop();
            setIsDictating(false);
            return;
        }
        const recognition = new SpeechRecognition();
        recognition.lang = document.documentElement.lang === 'en' ? 'en-US' : 'ar-EG';
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.onresult = (event) => {
            const transcript = Array.from(event.results)
                .slice(event.resultIndex)
                .map((r) => r[0].transcript)
                .join(' ');
            if (transcript) {
                setNotes((prev) => (prev ? `${prev}\n${transcript}` : transcript));
            }
        };
        recognition.onerror = () => setIsDictating(false);
        recognition.onend = () => setIsDictating(false);
        recognitionRef.current = recognition;
        recognition.start();
        setIsDictating(true);
        toast.success('بدأ الإملاء الصوتي... تحدث الآن');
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
            toast.error('يرجى إدخال ملاحظات طبية أو مؤشرات حيوية لتحليل الحالة', {
                style: { borderRadius: '1rem', background: '#0f172a', color: '#fff', fontWeight: 'bold' }
            });
            return;
        }

        setIsAnalyzing(true);
        setAiResult(null);
        try {
            // Include vitals in the analysis even if notes are empty
            const result = await analyzeClinicalData(notes || "تحليل المؤشرات الحيوية فقط", vitalsForm, history);
            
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
            } else {
                setAiResult({ _error: 'api_error' });
            }
        } catch (err) {
            console.error("AI Analysis Error:", err);
            setAiResult({ _error: 'unknown' });
        }
        setIsAnalyzing(false);
    };

    const handleShowDrugInfo = async (drugName, category = "عام") => {
        setIsLoadingDrugInfo(true);
        setDrugInfoModal({ isOpen: true, data: null, drugName });
        try {
            const info = await getDrugInfo(drugName, category);
            setDrugInfoModal({ isOpen: true, data: info, drugName });
        } catch (err) {
            console.error(err);
            toast.error("فشل في جلب معلومات الدواء");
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
        try {
            await update(ref(db, `appointments/${examModal.data.id}`), {
                status: 'completed',
                doctorNotes: notes,
                prescriptions: prescription.filter(p => p.name),
                vitals: vitalsForm
            });

            const newVitalEntry = {
                bp: vitalsForm.bp || '120/80',
                pulse: vitalsForm.pulse || '75',
                sugar: vitalsForm.sugar || '90',
                temp: vitalsForm.temp || '37',
                date: new Date().toISOString(),
                source: 'examination'
            };
            await push(ref(db, `healthMetrics/${examModal.data.patientId}`), newVitalEntry);

            await push(ref(db, 'invoices'), {
                patientId: examModal.data.patientId,
                patientName: examModal.data.patientName,
                doctorId: currentUser.uid,
                doctorName: userProfile.fullName,
                appointmentId: examModal.data.id,
                amount: 500,
                service: `كشف: ${examModal.data.type || 'عام'}`,
                date: new Date().toISOString().split('T')[0],
                status: 'pending'
            });

            await push(ref(db, 'notifications'), {
                userId: examModal.data.patientId,
                title: 'تقرير طبي جديد',
                message: `د. ${userProfile.fullName} قام بإنهاء كشفك وكتابة التقرير والوصفة الطبية.`,
                date: new Date().toISOString(),
                isRead: false,
                type: 'report'
            });

            setExamModal({ isOpen: false, data: null });
            setShowHistory(false);
            handleRefresh();
        } catch (err) { console.error(err); }
    };

    const filteredAppts = filterMode === 'all' 
        ? appointments 
        : appointments.filter(a => a.date === selectedDate);

    // Custom Calendar Logic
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

    return (
        <div className="space-y-8 pb-10 text-right">
            <div className="flex flex-col md:flex-row-reverse justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">جدول المواعيد والكشوفات</h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-1 font-medium">إدارة مواعيدك، فلترة الكشوفات، ومتابعة سجل الحالات.</p>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={handleRefresh} className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-cyan-700 dark:hover:text-rose-400 hover:border-cyan-200/70 dark:hover:border-rose-900 transition-all shadow-sm">
                        <span className="material-symbols-outlined">refresh</span>
                    </button>
                    
                    {/* Custom Premium Date Picker Trigger */}
                    <div className="relative">
                        <button 
                            onClick={() => setShowDatePicker(!showDatePicker)}
                            className="flex items-center gap-3 bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 px-6 py-3 rounded-2xl font-bold text-slate-700 dark:text-white hover:border-cyan-600 transition-all shadow-sm group"
                        >
                            <span className="material-symbols-outlined text-cyan-600 group-hover:rotate-12 transition-transform">calendar_month</span>
                            {filterMode === 'all' ? 'عرض الكل' : selectedDate}
                        </button>

                        {showDatePicker && (
                            <div className="absolute top-full right-0 mt-4 z-[50] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl animate-fade-in w-[320px]">
                                <div className="flex justify-between items-center mb-6">
                                    <div className="flex gap-1">
                                        <button onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))} className="w-8 h-8 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 transition-colors">
                                            <span className="material-symbols-outlined text-sm">chevron_left</span>
                                        </button>
                                        <button onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))} className="w-8 h-8 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 transition-colors">
                                            <span className="material-symbols-outlined text-sm">chevron_right</span>
                                        </button>
                                    </div>
                                    <h4 className="font-black text-slate-800 dark:text-white text-sm">
                                        {viewDate.toLocaleString('ar-EG', { month: 'long', year: 'numeric' })}
                                    </h4>
                                </div>
                                <div className="grid grid-cols-7 gap-1 mb-4">
                                    {['أحد', 'ثين', 'ثلا', 'ربع', 'خميس', 'جمعة', 'سبت'].map(d => (
                                        <div key={d} className="text-center text-[10px] font-black text-slate-300 uppercase py-1">{d}</div>
                                    ))}
                                    {generateCalendarDays().map((d, index) => {
                                        if (!d) return <div key={`empty-${index}`} className="h-9"></div>;
                                        const isSelected = selectedDate === d.dateStr && filterMode === 'daily';
                                        return (
                                            <button 
                                                key={d.dateStr}
                                                onClick={() => { setSelectedDate(d.dateStr); setFilterMode('daily'); setShowDatePicker(false); }}
                                                className={`h-9 rounded-xl text-xs font-black transition-all flex items-center justify-center ${
                                                    isSelected ? 'bg-cyan-700 text-white shadow-lg' : 'hover:bg-cyan-50 dark:hover:bg-rose-900/30 text-slate-600 dark:text-slate-400'
                                                }`}
                                            >
                                                {d.day}
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                                    <button 
                                        onClick={() => { setFilterMode('all'); setShowDatePicker(false); }}
                                        className="w-full py-3 bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white rounded-xl text-xs font-black hover:opacity-90 transition-all flex items-center justify-center gap-2"
                                    >
                                        <span className="material-symbols-outlined text-sm">list_alt</span> عرض كافة المواعيد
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
                        <span className="text-xs font-extrabold text-amber-800 dark:text-amber-300">
                            طلبات تجديد الروشتات بانتظار موافقتك ({refillRequests.length})
                        </span>
                        <span className="material-symbols-outlined text-amber-600" aria-hidden="true">autorenew</span>
                    </div>
                    <div className="space-y-2">
                        {refillRequests.map((req) => (
                            <div key={req.id} className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/60 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <p className="text-sm font-bold text-slate-900 dark:text-white">{req.patientName}</p>
                                    <p className="text-xs text-slate-500">
                                        {(req.medications || []).map((m) => m.name).join('، ') || 'روشتة سابقة'}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleRefillDecision(req, 'approved')}
                                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                                    >
                                        موافقة
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleRefillDecision(req, 'denied')}
                                        className="px-3.5 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 hover:bg-red-600 hover:text-white text-red-600 dark:text-red-400 text-xs font-bold transition-colors"
                                    >
                                        رفض
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-cyan-700 rounded-2xl p-8 text-white shadow-xl shadow-cyan-200/50 dark:shadow-none overflow-hidden relative">
                        <div className="absolute top-0 left-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -translate-x-1/2 -translate-y-1/2"></div>
                        <p className="text-cyan-100 font-bold mb-1 relative z-10">إجمالي الحالات المعروضة</p>
                        <h3 className="text-5xl font-black relative z-10">{filteredAppts.length}</h3>
                        <div className="mt-8 flex flex-wrap gap-2 relative z-10">
                            <span className="px-3 py-1.5 bg-white/20 backdrop-blur-md rounded-xl text-[10px] font-black uppercase tracking-tighter">مكتمل: {filteredAppts.filter(a => a.status === 'completed').length}</span>
                            <span className="px-3 py-1.5 bg-white/20 backdrop-blur-md rounded-xl text-[10px] font-black uppercase tracking-tighter">انتظار: {filteredAppts.filter(a => a.status !== 'completed').length}</span>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
                        <h4 className="font-black text-slate-800 dark:text-white flex items-center justify-end gap-2 mb-2">
                            حالة الفلترة
                            <span className="material-symbols-outlined text-cyan-600">filter_list</span>
                        </h4>
                        <div className="space-y-2">
                            <button onClick={() => setFilterMode('daily')} className={`w-full p-4 rounded-2xl flex items-center justify-between flex-row-reverse border-2 transition-all ${filterMode === 'daily' ? 'border-cyan-600 bg-cyan-50 dark:bg-rose-900/10' : 'border-slate-50 dark:border-slate-800'}`}>
                                <span className="font-bold text-sm">عرض حسب اليوم</span>
                                {filterMode === 'daily' && <span className="w-2 h-2 bg-cyan-600 rounded-full animate-pulse"></span>}
                            </button>
                            <button onClick={() => setFilterMode('all')} className={`w-full p-4 rounded-2xl flex items-center justify-between flex-row-reverse border-2 transition-all ${filterMode === 'all' ? 'border-cyan-600 bg-cyan-50 dark:bg-rose-900/10' : 'border-slate-50 dark:border-slate-800'}`}>
                                <span className="font-bold text-sm">عرض كافة السجلات</span>
                                {filterMode === 'all' && <span className="w-2 h-2 bg-cyan-600 rounded-full animate-pulse"></span>}
                            </button>
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-3 space-y-4">
                    {loading ? (
                        <div className="bg-white dark:bg-slate-900 rounded-2xl p-20 text-center border border-slate-100 dark:border-slate-800">
                            <div className="w-12 h-12 border-4 border-cyan-200/70 dark:border-cyan-800/30 border-t-cyan-700 rounded-full animate-spin mx-auto mb-4"></div>
                            <p className="font-bold text-slate-400 dark:text-slate-500">جاري مزامنة قاعدة البيانات...</p>
                        </div>
                    ) : filteredAppts.length === 0 ? (
                        <div className="bg-white dark:bg-slate-900 rounded-2xl p-20 text-center border-2 border-dashed border-slate-100 dark:border-slate-800">
                            <span className="material-symbols-outlined text-6xl text-slate-200 dark:text-slate-700 mb-4">event_available</span>
                            <p className="font-bold text-slate-400 dark:text-slate-500 text-lg">لا توجد سجلات مطابقة لمعايير البحث حالياً</p>
                            <button onClick={() => setFilterMode('all')} className="mt-6 text-cyan-700 font-black hover:underline">عرض كافة المواعيد السابقة</button>
                        </div>
                    ) : filteredAppts.map(appt => (
                        <div key={appt.id} className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 flex items-center justify-between group hover:border-cyan-200 dark:hover:border-rose-900 transition-all shadow-sm hover:shadow-md animate-fade-in">
                            <div className="flex items-center gap-6">
                                <div className={`w-16 h-16 rounded-xl flex items-center justify-center transition-all ${
                                    appt.status === 'completed' ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 shadow-inner' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500 group-hover:bg-cyan-700 group-hover:text-white'
                                }`}>
                                    <span className="material-symbols-outlined text-3xl">{appt.status === 'completed' ? 'check_circle' : 'person'}</span>
                                </div>
                                <div className="text-right">
                                    <div className="flex items-center gap-2 justify-end mb-1">
                                        <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">ID: #{appt.id.slice(-6)}</span>
                                        <h4 className="font-black text-slate-800 dark:text-white text-xl">{appt.patientName}</h4>
                                    </div>
                                    <div className="flex items-center justify-end gap-3 text-xs font-bold text-slate-400 dark:text-slate-500">
                                        <span className="flex items-center gap-1"><span dir="ltr">{appt.time}</span> <span className="material-symbols-outlined text-sm">schedule</span></span>
                                        <span className="flex items-center gap-1"><span>{appt.date}</span> <span className="material-symbols-outlined text-sm">calendar_month</span></span>
                                    </div>
                                </div>
                            </div>
                            
                            <div className="flex items-center gap-2 flex-wrap">
                                {(appt.visitMode === 'telehealth' || appt.roomId === 'telehealth') && appt.status !== 'completed' && (
                                    <button
                                        type="button"
                                        onClick={() => setVideoAppt(appt)}
                                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
                                    >
                                        <span className="material-symbols-outlined text-base" aria-hidden="true">videocam</span>
                                        <span>مكالمة فيديو</span>
                                    </button>
                                )}
                                {appt.status !== 'completed' ? (
                                    <button 
                                        onClick={() => handleOpenExam(appt)}
                                        className="bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white px-6 py-3.5 rounded-xl text-xs font-bold transition-all active:scale-95"
                                    >
                                        بدء الكشف الطبي
                                    </button>
                                ) : (
                                    <div className="flex flex-col items-end gap-1">
                                        <span className="text-emerald-600 dark:text-emerald-400 font-black text-[10px] px-3 py-1 bg-emerald-50 dark:bg-emerald-900/30 rounded-lg flex items-center gap-1 border border-emerald-100 dark:border-emerald-800/50">
                                            <span className="material-symbols-outlined text-xs">verified</span>
                                            مكتمل ومؤرشف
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
                                            className="text-[11px] font-bold text-cyan-700 dark:text-cyan-400 hover:underline flex items-center gap-1"
                                        >
                                            <span className="material-symbols-outlined text-sm" aria-hidden="true">qr_code_2</span>
                                            تحميل روشتة PDF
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
                onClose={() => { setExamModal({isOpen:false, data:null}); setShowHistory(false); }}
                title={`كشف طبي: ${examModal.data?.patientName}`}
                maxWidth="max-w-4xl"
                containerClass="lg:pr-[300px]"
            >
                <div className="flex flex-col gap-6 text-right">
                    {/* Critical Allergy & Chronic Conditions Banner */}
                    {(examModal.data?.intake?.allergies || examModal.data?.allergies || patientMeta?.allergies || examModal.data?.intake?.chronicConditions || patientMeta?.chronicConditions) && (
                        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                            <div className="flex items-start gap-3">
                                <span className="material-symbols-outlined text-red-600 dark:text-red-400 text-2xl shrink-0" aria-hidden="true">warning</span>
                                <div>
                                    <p className="text-xs font-extrabold text-red-700 dark:text-red-300 uppercase tracking-wide">
                                        تنبيه سريري — حساسية وأمراض مزمنة
                                    </p>
                                    <p className="text-sm font-bold text-red-900 dark:text-red-100 mt-0.5">
                                        الحساسية: {examModal.data?.intake?.allergies || examModal.data?.allergies || patientMeta?.allergies || 'غير مسجلة'}
                                        {(examModal.data?.intake?.chronicConditions || patientMeta?.chronicConditions) && (
                                            <> • الأمراض المزمنة: {examModal.data?.intake?.chronicConditions || patientMeta?.chronicConditions}</>
                                        )}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Pre-Visit Digital Intake Summary + AI Pre-Visit Brief */}
                    <div className="p-4 rounded-2xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200/70 dark:border-cyan-900/50 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-cyan-700 dark:text-cyan-400 text-xl" aria-hidden="true">summarize</span>
                                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">ملخص ما قبل الزيارة (Intake & AI Brief)</h4>
                            </div>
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
                                <span>توليد ملخص AI قبل الكشف</span>
                            </button>
                        </div>

                        {examModal.data?.intake && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
                                    <span className="text-slate-400 font-semibold block">الشكوى الرئيسية</span>
                                    <span className="font-bold text-slate-800 dark:text-slate-100">{examModal.data.intake.chiefComplaint || '-'}</span>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
                                    <span className="text-slate-400 font-semibold block">الأدوية الحالية</span>
                                    <span className="font-bold text-slate-800 dark:text-slate-100">{examModal.data.intake.currentMedications || 'لا يوجد'}</span>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
                                    <span className="text-slate-400 font-semibold block">شدة الأعراض</span>
                                    <span className="font-extrabold text-cyan-700 dark:text-cyan-400 tabular-nums">{examModal.data.intake.severity || '-'}/10</span>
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
                                        تنبيهات: {preVisitBrief.riskFlags.join(' — ')}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <VitalsStats vitals={vitals} historyCount={history.length} onShowHistory={() => setShowHistory(true)} />
                    {showHistory && <HistoryPanel history={history} onClose={() => setShowHistory(false)} />}

                    {/* SOAP Note Template Picker + Voice-to-SOAP Dictation */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">قوالب SOAP الجاهزة:</span>
                            {SOAP_TEMPLATES.map((tpl) => (
                                <button
                                    key={tpl.id}
                                    type="button"
                                    onClick={() => handleApplySoapTemplate(tpl)}
                                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-700 hover:text-white text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                                >
                                    + {tpl.labelAr}
                                </button>
                            ))}
                        </div>
                        <button
                            type="button"
                            onClick={toggleVoiceDictation}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                                isDictating
                                    ? 'bg-red-600 text-white animate-pulse'
                                    : 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 hover:bg-cyan-700 hover:text-white'
                            }`}
                        >
                            <span className="material-symbols-outlined text-base" aria-hidden="true">
                                {isDictating ? 'stop_circle' : 'mic'}
                            </span>
                            <span>{isDictating ? 'إيقاف الإملاء' : 'إملاء صوتي (Voice-to-SOAP)'}</span>
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <DiagnosisSection notes={notes} setNotes={setNotes} />
                        <VitalsEntry vitalsForm={vitalsForm} setVitalsForm={setVitalsForm} />
                    </div>

                    {/* Image Analysis (unchanged logic, refined UI) */}
                    <div className="bg-slate-50 dark:bg-slate-800/50 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl p-6 text-center group relative overflow-hidden">
                        <input type="file" ref={fileInputRef} accept="image/*" onChange={handleImageUpload} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
                        <div className="relative z-0">
                            {imagePreview ? (
                                <div className="text-right animate-fade-in">
                                    <div className="flex items-center justify-between mb-4 flex-row-reverse">
                                        <h5 className="font-black text-slate-800 dark:text-white flex items-center gap-2">تحليل الأشعة والنتائج المعملية (Vision AI)</h5>
                                        <button onClick={() => { setImageAnalysis(null); setImagePreview(null); }} className="text-xs font-bold text-rose-500">حذف</button>
                                    </div>
                                    <div className="mb-4 rounded-2xl overflow-hidden border-2 border-slate-100 dark:border-slate-800 h-48 relative">
                                        <img src={imagePreview} className="w-full h-full object-cover" />
                                        {isAnalyzingImage && <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-[10px] font-black">جاري التحليل...</div>}
                                    </div>
                                    {imageAnalysis && <p className="text-sm font-bold text-slate-600 dark:text-slate-400">{imageAnalysis.analysis}</p>}
                                </div>
                            ) : (
                                <div className="py-4">
                                    <span className="material-symbols-outlined text-4xl text-slate-300 mb-2">add_photo_alternate</span>
                                    <p className="text-sm font-black text-slate-400">ارفع صورة للأشعة أو التحاليل (اختياري)</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Gemini AI Engine (unchanged logic, refined UI) */}
                    <div className="bg-slate-900 dark:bg-slate-950 rounded-2xl p-8 text-white shadow-2xl relative overflow-hidden border border-cyan-600/10">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-600/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
                        <div className="flex justify-between items-center mb-8 flex-row-reverse relative z-10">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 bg-cyan-700/20 rounded-2xl flex items-center justify-center border border-cyan-600/20"><span className="material-symbols-outlined text-rose-400 animate-pulse">auto_awesome</span></div>
                                <div><h4 className="font-black text-lg">NMU Clinic Assistant</h4><p className="text-[10px] text-slate-500 uppercase tracking-widest">Medical Intelligence Suite</p></div>
                            </div>
                            <button 
                                onClick={handleAIAnalysis} 
                                disabled={isAnalyzing || cooldown > 0} 
                                className="bg-white text-slate-900 px-8 py-3 rounded-xl text-xs font-black hover:bg-cyan-600 hover:text-white transition-all disabled:opacity-50"
                            >
                                {isAnalyzing ? 'جاري التحليل...' : cooldown > 0 ? `متاح بعد ${cooldown}ث` : 'تحليل الحالة'}
                            </button>
                        </div>
                        {aiResult && aiResult._error === 'rate_limit' && (
                            <div className="bg-white/5 p-8 rounded-3xl border border-white/10 text-center animate-shake relative z-10">
                                <span className="material-symbols-outlined text-4xl text-cyan-600 mb-4">hourglass_empty</span>
                                <h4 className="font-black text-cyan-600 mb-2">عذراً، ضغط كبير على المساعد</h4>
                                <p className="text-sm font-bold text-slate-400">لقد تجاوزنا عدد الطلبات المسموح بها حالياً. يرجى الانتظار دقيقة واحدة.</p>
                            </div>
                        )}
                        {aiResult && !aiResult._error && (
                            <div className="space-y-6 animate-fade-in relative z-10 text-right">
                                <div className="bg-white/5 p-6 rounded-3xl border border-white/5"><p className="text-base font-bold leading-relaxed">{aiResult.summary}</p></div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="bg-emerald-500/5 border border-emerald-500/10 p-6 rounded-3xl">
                                        <div className="flex justify-between items-center mb-4 flex-row-reverse"><h5 className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">الأدوية المقترحة</h5><button onClick={applyAISuggestions} className="bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-[10px] font-black">تطبيق الكل</button></div>
                                        <div className="space-y-3">
                                            {aiResult.suggestions?.map((s, i) => (
                                                <div key={i} className="p-3 bg-white/5 rounded-2xl border border-white/5 flex flex-col gap-1 relative group/med">
                                                    <div className="flex justify-between items-center flex-row-reverse">
                                                        <div className="flex items-center gap-2 flex-row-reverse">
                                                            <span 
                                                                className="font-black text-sm text-white cursor-pointer hover:text-rose-400 transition-colors flex items-center gap-2"
                                                                onClick={() => handleShowDrugInfo(s.name, s.type || "عام")}
                                                            >
                                                                {s.name}
                                                                <span className="material-symbols-outlined text-[12px] opacity-0 group-hover/med:opacity-100 transition-opacity">info</span>
                                                            </span>
                                                            <button 
                                                                onClick={async () => {
                                                                    if (swappingIdx === `ai-${i}`) return;
                                                                    setSwappingIdx(`ai-${i}`);
                                                                    const res = await getDrugAlternative(s.name);
                                                                    if (res && res.alternatives && res.alternatives.length > 0) {
                                                                        const alt = res.alternatives[0];
                                                                        const newSug = [...aiResult.suggestions];
                                                                        newSug[i] = { ...newSug[i], name: alt.name, dose: alt.dose || newSug[i].dose };
                                                                        setAiResult({ ...aiResult, suggestions: newSug });
                                                                        toast.success(`تم استبدال الدواء بـ ${alt.name}`);
                                                                    } else {
                                                                        toast.error("لم يتم العثور على بديل مختلف حالياً");
                                                                    }
                                                                    setSwappingIdx(null);
                                                                }}
                                                                className={`w-6 h-6 rounded-md bg-white/10 text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/20 transition-all flex items-center justify-center ${swappingIdx === `ai-${i}` ? 'animate-spin text-emerald-400' : ''}`}
                                                                title="تبديل ببديل تجاري مصري"
                                                            >
                                                                <span className="material-symbols-outlined text-[14px]">sync</span>
                                                            </button>
                                                        </div>
                                                        {s.inStock ? <span className="text-[8px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded">متوفر</span> : <span className="text-[8px] bg-rose-500/20 text-rose-400 px-1.5 py-0.5 rounded">غير متوفر</span>}
                                                    </div>
                                                    <p className="text-[10px] text-slate-400 pr-2">{s.dose} - {s.freq}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="bg-cyan-600/5 border border-cyan-600/10 p-6 rounded-3xl">
                                        <h5 className="text-[10px] font-black text-rose-400 uppercase tracking-widest mb-4">تنبيهات AI</h5>
                                        <ul className="space-y-2">{aiResult.warnings?.map((w, i) => <li key={i} className="text-xs font-bold text-slate-400 leading-relaxed">• {w}</li>)}</ul>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <PrescriptionSection prescription={prescription} setPrescription={setPrescription} userProfile={userProfile} onCheckInteractions={handleInteractionCheck} isChecking={isCheckingInteractions} interactionData={interactionData} swappingIdx={swappingIdx} setSwappingIdx={setSwappingIdx} />
                    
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
                            className="sm:w-56 py-4 px-5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                        >
                            <span className="material-symbols-outlined text-lg" aria-hidden="true">qr_code_2</span>
                            <span>تحميل روشتة PDF (QR)</span>
                        </button>
                        <button onClick={handleFinishExam} className="flex-1 py-4 bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white rounded-2xl font-extrabold text-base transition-all shadow-lg">إنهاء الكشف وحفظ التقرير</button>
                    </div>
                </div>
            </Modal>

            {/* Drug Info Modal */}
            <Modal
                isOpen={drugInfoModal.isOpen}
                onClose={() => setDrugInfoModal({ isOpen: false, data: null, drugName: '' })}
                title={`تفاصيل الدواء: ${drugInfoModal.drugName}`}
                maxWidth="max-w-2xl"
            >
                {isLoadingDrugInfo ? (
                    <div className="py-20 text-center">
                        <div className="w-12 h-12 border-4 border-cyan-200/70 border-t-cyan-700 rounded-full animate-spin mx-auto mb-4"></div>
                        <p className="font-bold text-slate-400">جاري جلب تفاصيل الدواء من قاعدة البيانات...</p>
                    </div>
                ) : drugInfoModal.data ? (
                    <div className="space-y-8 text-right">
                        {/* 1. البيانات الأساسية */}
                        <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-6 border border-slate-100 dark:border-slate-700">
                            <h5 className="font-black text-slate-800 dark:text-white mb-4 flex items-center justify-end gap-2">
                                البيانات الأساسية
                                <span className="material-symbols-outlined text-blue-500">database</span>
                            </h5>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-50 dark:border-slate-800">
                                    <span className="text-[10px] font-black text-slate-400 uppercase block mb-1">الاسم العلمي</span>
                                    <p className="font-bold text-slate-700 dark:text-slate-300">{drugInfoModal.data.genericName || 'غير متوفر'}</p>
                                </div>
                                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-50 dark:border-slate-800">
                                    <span className="text-[10px] font-black text-slate-400 uppercase block mb-1">الاسم التجاري</span>
                                    <p className="font-bold text-slate-700 dark:text-slate-300">{drugInfoModal.data.brandName || 'غير متوفر'}</p>
                                </div>
                                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-50 dark:border-slate-800">
                                    <span className="text-[10px] font-black text-slate-400 uppercase block mb-1">الفئة الدوائية</span>
                                    <p className="font-bold text-slate-700 dark:text-slate-300">{drugInfoModal.data.drugClass || 'غير متوفر'}</p>
                                </div>
                            </div>
                        </div>

                        {/* 2. بيانات الاستخدام */}
                        <div className="bg-emerald-50/50 dark:bg-emerald-900/10 rounded-2xl p-6 border border-emerald-100 dark:border-emerald-900/30">
                            <h5 className="font-black text-emerald-800 dark:text-emerald-400 mb-4 flex items-center justify-end gap-2">
                                بيانات الاستخدام
                                <span className="material-symbols-outlined">medical_information</span>
                            </h5>
                            <div className="space-y-4">
                                <div className="p-4 bg-white/60 dark:bg-slate-900/60 rounded-2xl">
                                    <span className="text-[10px] font-black text-emerald-600 uppercase block mb-1">دواعي الاستعمال</span>
                                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300 leading-relaxed">{drugInfoModal.data.indications || 'غير متوفر'}</p>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="p-4 bg-white/60 dark:bg-slate-900/60 rounded-2xl">
                                        <span className="text-[10px] font-black text-emerald-600 uppercase block mb-1">الجرعة</span>
                                        <p className="text-sm font-bold text-slate-700 dark:text-slate-300">{drugInfoModal.data.dosage || 'غير متوفر'}</p>
                                    </div>
                                    <div className="p-4 bg-white/60 dark:bg-slate-900/60 rounded-2xl">
                                        <span className="text-[10px] font-black text-emerald-600 uppercase block mb-1">طريقة الإعطاء</span>
                                        <p className="text-sm font-bold text-slate-700 dark:text-slate-300">{drugInfoModal.data.route || 'غير متوفر'}</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 3. القيود والمخاطر */}
                        <div className="bg-cyan-50/50 dark:bg-rose-900/10 rounded-2xl p-6 border border-cyan-200/70 dark:border-cyan-800/30">
                            <h5 className="font-black text-rose-800 dark:text-cyan-400 mb-4 flex items-center justify-end gap-2">
                                القيود والمخاطر
                                <span className="material-symbols-outlined">warning</span>
                            </h5>
                            <div className="space-y-4">
                                <div className="p-4 bg-white/60 dark:bg-slate-900/60 rounded-2xl">
                                    <span className="text-[10px] font-black text-cyan-700 uppercase block mb-1">موانع الاستعمال</span>
                                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300 leading-relaxed">{drugInfoModal.data.contraindications || 'غير متوفر'}</p>
                                </div>
                                <div className="p-4 bg-white/60 dark:bg-slate-900/60 rounded-2xl">
                                    <span className="text-[10px] font-black text-cyan-700 uppercase block mb-1">الآثار الجانبية</span>
                                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300 leading-relaxed">{drugInfoModal.data.sideEffects || 'غير متوفر'}</p>
                                </div>
                                <div className="p-4 bg-white/60 dark:bg-slate-900/60 rounded-2xl">
                                    <span className="text-[10px] font-black text-cyan-700 uppercase block mb-1">التداخلات الدوائية</span>
                                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300 leading-relaxed">{drugInfoModal.data.interactions || 'غير متوفر'}</p>
                                </div>
                            </div>
                        </div>

                        <button 
                            onClick={() => setDrugInfoModal({ isOpen: false, data: null, drugName: '' })}
                            className="w-full py-4 bg-slate-900 dark:bg-slate-800 text-white rounded-2xl font-black hover:opacity-90 transition-all"
                        >
                            إغلاق التفاصيل
                        </button>
                    </div>
                ) : (
                    <div className="py-20 text-center opacity-50 font-bold">عذراً، لم نتمكن من العثور على معلومات لهذا الدواء.</div>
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