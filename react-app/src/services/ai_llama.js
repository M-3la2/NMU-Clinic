const API_KEY = import.meta.env.VITE_GROQ_API_KEY || "";
const PROXY_URL = import.meta.env.VITE_AI_PROXY_URL || "";
const MODEL = "llama-3.3-70b-versatile";
const URL = "https://api.groq.com/openai/v1/chat/completions";

// In-memory cache to save API calls and handle limits
const resultsCache = new Map();

// Helper to sanitize and parse JSON from AI response
const safeJsonParse = (text) => {
    try {
        // Remove potential markdown blocks
        const cleanText = text.replace(/```json/g, "").replace(/```/g, "").trim();
        const start = cleanText.indexOf('{');
        const end = cleanText.lastIndexOf('}');
        if (start === -1 || end === -1) return null;
        const jsonStr = cleanText.substring(start, end + 1);
        return JSON.parse(jsonStr);
    } catch (err) {
        console.error("JSON Parse Error:", err, text);
        return null;
    }
};

const groqFetch = async (prompt, isJson = true) => {
    const payload = {
        model: MODEL,
        messages: [
            { role: "system", content: "أنت مساعد طبي ذكي محترف في عيادة NMU Clinic. رد دائماً بصيغة JSON حصراً وتجنب أي مقدمات. قدم معلومات طبية تفصيلية ودقيقة." },
            { role: "user", content: prompt }
        ],
        temperature: 0.1,
        max_tokens: 4096,
        response_format: isJson ? { type: "json_object" } : undefined
    };

    const res = PROXY_URL
        ? await fetch(PROXY_URL, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ provider: "llama", body: payload }),
          })
        : (() => {
              if (!API_KEY) throw new Error("VITE_GROQ_API_KEY or VITE_AI_PROXY_URL is missing");
              return fetch(URL, {
                  method: "POST",
                  headers: {
                      "Content-Type": "application/json",
                      "Authorization": `Bearer ${API_KEY}`
                  },
                  body: JSON.stringify(payload)
              });
          })();

    if (res.status === 429) return { _error: "rate_limit" };
    if (!res.ok) return { _error: "api_error" };

    const data = await res.json();
    return data.choices[0].message.content;
};

export const analyzeClinicalData = async (notes, vitals, history) => {
    const cacheKey = `llama_v2_clinic_${notes}_${JSON.stringify(vitals)}_${JSON.stringify(history)}`;
    if (resultsCache.has(cacheKey)) return resultsCache.get(cacheKey);

    const prompt = `System: أنت مساعد طبي ذكي محترف خاص بـ (عيادة NMU Clinic).
    User: حلل البيانات التالية وقدم تقريراً بصيغة JSON حصراً.
    هام: تحقق من وجود أي تعارضات دوائية (Drug Interactions) بين الأدوية المقترحة وأي أدوية سابقة للمريض.

    بيانات المريض:
    - الملاحظات الحالية: ${notes}
    - العلامات الحيوية: ${vitals ? JSON.stringify(vitals) : 'غير متوفرة'}
    - السجل السابق والأدوية الحالية: ${JSON.stringify(history)}
    
    المطلوب JSON بهذا الهيكل الدقيق:
    {
      "summary": "ملخص الحالة بالعربية",
      "suggestions": [
        {
          "name": "اسم الدواء",
          "dose": "الجرعة المقترحة",
          "freq": "التكرار",
          "indications": "دواعي الاستعمال والجرعة التفصيلية (مليجرام)",
          "interactions": "التفاعلات مع أدوية المريض السابقة",
          "sideEffects": "الآثار الجانبية (مثل آلام العضلات، الكبد)",
          "warnings": "تحذيرات هامة (مثل مرضى الكبد)",
          "pregnancy": "مدى الأمان للحوامل (فئة الدواء)",
          "pharmacology": "آلية العمل والتخلص من الدواء",
          "administration": "طريقة الإعطاء (مع الأكل، الوقت)"
        }
      ],
      "warnings": ["تحذير عام 1", "تحذير عام 2"]
    }`;

    const text = await groqFetch(prompt);
    if (text._error) return text;
    
    const parsed = safeJsonParse(text);
    if (parsed) resultsCache.set(cacheKey, parsed);
    return parsed;
};

export const checkDrugInteractions = async (prescriptions, history = []) => {
    const medsList = prescriptions.map(p => p.name).join(", ");
    const historyMeds = history.map(h => h.prescriptions?.map(p => p.name).join(", ")).join(", ");
    
    const prompt = `تحقق من التفاعلات الدوائية بين الأدوية الجديدة: [${medsList}] والأدوية في تاريخ المريض: [${historyMeds}]. 
    أجب بـ JSON فقط: 
    {
      "hasInteraction": boolean, 
      "severity": "low|medium|high", 
      "explanation": "شرح مفصل بالعربية للتعارض وكيفية تجنبه",
      "alternatives": [{"original": "اسم الدواء المتعارض", "suggested": "البديل الآمن", "reason": "لماذا هذا البديل"}]
    }`;
    const text = await groqFetch(prompt);
    if (text._error) return text;
    return safeJsonParse(text);
};

export const smartSearch = async (query, data, role) => {
    const prompt = `البيانات: ${JSON.stringify(data).substring(0, 3000)}. السؤال: "${query}". أجب كنص عربي مختصر.`;
    const text = await groqFetch(prompt, false);
    return text || "عذراً، لا توجد إجابة.";
};

export const getDrugInfo = async (drugName, category) => {
    const prompt = `قدم تقرير طبي مفصل عن دواء "${drugName}" من فئة "${category}". 
    أجب بـ JSON فقط: 
    {
      "indications": "دواعي الاستعمال المفصلة", 
      "interactions": "التفاعلات الدوائية الشائعة",
      "sideEffects": "الآثار الجانبية والأعراض", 
      "warnings": "تحذيرات وموانع الاستعمال",
      "pregnancy": "الأمان أثناء الحمل والرضاعة",
      "pharmacology": "آلية العمل الحيوية",
      "administration": "طريقة الاستخدام المثالية"
    }`;
    const text = await groqFetch(prompt);
    if (text._error) return text;
    return safeJsonParse(text);
};

export const getSymptomRecommendations = async (symptoms) => {
    const prompt = `المريض يعاني من: "${symptoms}". قم بتحليل الحالة واقتراح أدوية مناسبة.
    أجب بـ JSON فقط: 
    {
      "analysis": "تحليل للأعراض المحتملة", 
      "recommendations": [
        {
          "name": "اسم الدواء", 
          "type": "فئة الدواء",
          "reason": "لماذا تم اختيار هذا الدواء لهذه الأعراض"
        }
      ],
      "advice": "نصائح طبية عامة للمريض"
    }`;
    const text = await groqFetch(prompt);
    if (text._error) return text;
    return safeJsonParse(text);
};

export const getDrugAlternative = async (drugName) => {
    const cacheKey = `llama_v2_alt_${drugName}`;
    if (resultsCache.has(cacheKey)) return resultsCache.get(cacheKey);

    const prompt = `اقترح بدائل تجارية مصرية لـ "${drugName}". أجب بـ JSON: {"alternatives": [{"name": "...", "reason": "..."}]}`;
    const text = await groqFetch(prompt);
    if (text._error) return text;
    
    const parsed = safeJsonParse(text);
    if (parsed) resultsCache.set(cacheKey, parsed);
    return parsed;
};

// Placeholder for vision features (Llama 3.3 Text Only)
export const analyzeMedicalImage = async () => {
    return { analysis: "عذراً، هذا الموديل (Llama) لا يدعم تحليل الصور حالياً. يرجى استخدام Gemini لهذه المهمة.", findings: [] };
};

export const generatePreVisitBrief = async (patientName, vitals, history = [], intake = null) => {
    const recent = history.slice(0, 3).map(h => ({
        date: h.date,
        notes: h.doctorNotes || h.diagnosis,
        meds: (h.prescriptions || []).map(p => p.name)
    }));
    const prompt = `أعد ملخصاً سريرياً سريعاً قبل الكشف للمريض "${patientName}".
العلامات الحيوية: ${JSON.stringify(vitals || {})}
استمارة ما قبل الزيارة: ${JSON.stringify(intake || {})}
آخر 3 زيارات: ${JSON.stringify(recent)}
أجب بـ JSON فقط: {"summary":"...","keyPoints":["..."],"riskFlags":["..."]}`;
    const text = await groqFetch(prompt);
    if (text._error) return text;
    return safeJsonParse(text);
};
