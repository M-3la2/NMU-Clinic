const API_KEY = import.meta.env.VITE_GEMINI_API_KEY || "";
const PROXY_URL = import.meta.env.VITE_AI_PROXY_URL || "";
const MODEL = "gemini-flash-latest";
const URL = API_KEY
    ? `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`
    : "";

const callGemini = async (payload) => {
    if (PROXY_URL) {
        return fetch(PROXY_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ provider: "gemini", body: payload }),
        });
    }
    if (!API_KEY && !PROXY_URL) throw new Error("VITE_GEMINI_API_KEY or VITE_AI_PROXY_URL is required");
    return fetch(URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
};

// In-memory cache to save API calls and handle limits
const resultsCache = new Map();

// Helper to sanitize and parse JSON from AI response
const safeJsonParse = (text) => {
    try {
        // Find the first { and the last }
        const start = text.indexOf('{');
        const end = text.lastIndexOf('}');
        if (start === -1 || end === -1) return null;
        
        const jsonStr = text.substring(start, end + 1);
        return JSON.parse(jsonStr);
    } catch (err) {
        console.error("JSON Parse Error:", err, text);
        return null;
    }
};

export const analyzeClinicalData = async (notes, vitals, history) => {
    try {
        if (!API_KEY && !PROXY_URL) throw new Error("VITE_GEMINI_API_KEY is missing in .env");

        const cacheKey = `clinic_${notes}_${JSON.stringify(vitals)}_${JSON.stringify(history)}`;
        if (resultsCache.has(cacheKey)) return resultsCache.get(cacheKey);

        // Limit input size to prevent token overflow
        const truncatedNotes = notes.substring(0, 1000);
        const limitedHistory = history?.slice(0, 5) || [];

        const prompt = `System: أنت مساعد طبي ذكي محترف خاص بـ (عيادة PulseDesk).
User: حلل البيانات التالية وقدم تقريراً بصيغة JSON حصراً.
هام: تحقق من وجود أي تعارضات دوائية (Drug Interactions) بين الأدوية المقترحة وأي أدوية سابقة للمريض.

 بيانات المريض:
 - الملاحظات الحالية: ${truncatedNotes}
 - العلامات الحيوية: ${vitals ? JSON.stringify(vitals) : 'غير متوفرة'}
 - السجل السابق والأدوية الحالية: ${JSON.stringify(limitedHistory)}
 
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

        const res = await callGemini({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { 
                    temperature: 0.1,
                    maxOutputTokens: 4096, // Increased to avoid cutoff
                    response_mime_type: "application/json"
                }
            });

        const data = await res.json();

        if (res.status === 429) {
            console.warn("⚠️ Gemini Rate Limit reached (429). Please wait 1 minute.");
            return { _error: "rate_limit" };
        }

        if (!res.ok) {
            console.error("❌ Gemini API Error:", data.error?.message || res.statusText);
            return { _error: "api_error" };
        }

        const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        if (!text) throw new Error("Empty response from AI");

        try {
            // Remove markdown code blocks if present
            const cleanText = text.replace(/```json/g, "").replace(/```/g, "").trim();
            
            // Find first { and last }
            const start = cleanText.indexOf('{');
            const end = cleanText.lastIndexOf('}');
            
            if (start === -1) throw new Error("No JSON object found");
            
            const jsonStr = cleanText.substring(start, end + 1);
            const finalResult = JSON.parse(jsonStr);
            resultsCache.set(cacheKey, finalResult);
            return finalResult;
        } catch (parseErr) {
            console.error("❌ JSON Parse Error:", parseErr.message, "Text:", text);
            // Last resort: try to fix common JSON errors (like trailing commas)
            try {
                const fixed = text.replace(/,\s*([\]}])/g, '$1');
                return JSON.parse(fixed.substring(fixed.indexOf('{'), fixed.lastIndexOf('}') + 1));
            } catch {
                return { 
                    summary: "تم التحليل بنجاح ولكن هناك مشكلة في عرض النتائج. يرجى مراجعة الملاحظات يدوياً.", 
                    suggestions: [], 
                    warnings: ["حدث خطأ في معالجة البيانات"] 
                };
            }
        }

    } catch (err) {
        console.error("❌ Gemini Error:", err.message);
        return { _error: "unknown" };
    }
};

export const analyzeMedicalImage = async (base64Image, type = "lab_result") => {
    try {
        if (!API_KEY && !PROXY_URL) throw new Error("VITE_GEMINI_API_KEY is missing");

        const prompt = type === "xray" 
            ? "أنت خبير أشعة. حلل صورة الأشعة هذه وقدم تقريراً طبياً مفصلاً بالعربية يوضح الملاحظات والاشتباهات. أجب بـ JSON: {\"analysis\": \"...\", \"findings\": [\"...\"]}"
            : "أنت خبير تحاليل طبية. اقرأ نتائج المختبر من هذه الصورة وقدم ملخصاً للنتائج المرتفعة أو المنخفضة بالعربية. أجب بـ JSON: {\"analysis\": \"...\", \"findings\": [\"...\"]}";

        const res = await callGemini({
                contents: [{
                    parts: [
                        { text: prompt },
                        { inline_data: { mime_type: "image/jpeg", data: base64Image } }
                    ]
                }],
                generationConfig: { temperature: 0.2, response_mime_type: "application/json" }
            });

        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        return JSON.parse(text);
    } catch (err) {
        console.error("❌ Vision Error:", err);
        return { _error: true };
    }
};

export const checkDrugInteractions = async (prescriptions, history = []) => {
    try {
        if (!API_KEY && !PROXY_URL) throw new Error("VITE_GEMINI_API_KEY is missing");
        if (!prescriptions || prescriptions.length === 0) return null;

        const medsList = prescriptions.map(p => p.name).join(", ");
        const historyMeds = history.flatMap(h => h.prescriptions || []).map(p => p.name).join(", ");

        const prompt = `System: أنت خبير صيدلة إكلينيكية ومساعد ذكي في عيادة طبية.
User: تحقق من وجود أي تعارضات دوائية (Drug-Drug Interactions) أو تحذيرات طبية بين الأدوية التالية:
الأدوية الحالية الموصوفة: [${medsList}]
الأدوية السابقة في سجل المريض: [${historyMeds}]

المطلوب JSON حصراً بهذا الهيكل:
{
  "hasInteraction": Boolean,
  "severity": "low" | "medium" | "high",
  "explanation": "شرح مفصل للتعارض بالعربية",
  "alternatives": [
    {"original": "اسم الدواء المتعارض", "suggested": "البديل الآمن", "reason": "سبب الاقتراح"}
  ],
  "advice": "نصيحة إضافية للطبيب"
}
إذا لم يوجد تعارض، اجعل hasInteraction: false.`;

        const res = await callGemini({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.1, response_mime_type: "application/json" }
            });

        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        return JSON.parse(text);
    } catch (err) {
        console.error("❌ Interaction Check Error:", err);
        return { _error: true };
    }
};

export const smartSearch = async (query, data, role) => {
    try {
        if (!API_KEY && !PROXY_URL) throw new Error("VITE_GEMINI_API_KEY is missing");

        const prompt = `System: أنت مساعد ذكي خبير في تحليل البيانات الطبية والعملية لعيادة PulseDesk.
User: البيانات المتوفرة (JSON): ${JSON.stringify(data).substring(0, 5000)}
السؤال: "${query}"
المطلوب:
1. قم بتحليل البيانات والإجابة على السؤال بدقة وباللغة العربية.
2. إذا كان السؤال عن مريض معين، ابحث في السجلات.
3. إذا كان السؤال عن اتجاهات عامة (مثل مشاكل الرئة أو التنفس)، قم بجرد كافة المرضى وذكر من يعاني منها بناءً على الملاحظات.
4. اجعل الإجابة مختصرة ومهنية ومنسقة بنقاط إذا لزم الأمر.
أجب كنص عادي فقط (Plain Text) وليس JSON.`;

        const res = await callGemini({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.2 }
            });

        const resData = await res.json();
        return resData.candidates?.[0]?.content?.parts?.[0]?.text ?? "عذراً، لم أستطع إيجاد إجابة دقيقة في السجلات حالياً.";
    } catch (err) {
        console.error("❌ Smart Search Error:", err);
        return "حدث خطأ أثناء البحث الذكي. يرجى المحاولة مرة أخرى.";
    }
};

export const getDrugInfo = async (drugName, category) => {
    try {
        if (!API_KEY && !PROXY_URL) throw new Error("API Key missing");
        
        const cacheKey = `info_${drugName}_${category}`;
        if (resultsCache.has(cacheKey)) return resultsCache.get(cacheKey);
        
        const prompt = `System: أنت صيدلي إكلينيكي خبير. قدم ملفاً طبياً شاملاً ودقيقاً لدواء "${drugName}" (${category}).
        المطلوب JSON حصراً بهذا الهيكل (بالعربية):
        {
          "genericName": "الاسم العلمي (Generic Name)",
          "brandName": "الاسم التجاري (Brand Name)",
          "drugClass": "الفئة الدوائية (Drug Class)",
          "indications": "دواعي الاستعمال (Indications)",
          "dosage": "الجرعة المقترحة والتركيز (Dosage)",
          "route": "طريقة الإعطاء (Route of Administration)",
          "contraindications": "موانع الاستعمال (Contraindications)",
          "sideEffects": "الآثار الجانبية (Side Effects)",
          "interactions": "التداخلات الدوائية (Drug-Drug Interactions)",
          "pregnancy": "فئة الحمل والرضاعة",
          "pharmacology": "آلية العمل (Pharmacology)"
        }
        هام: لا تترك أي حقل "غير متوفر". ابحث في قواعد البيانات الطبية الموثوقة.`;

        const res = await callGemini({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { 
                    temperature: 0.1,
                    response_mime_type: "application/json"
                }
            });

        const data = await res.json();

        if (res.status === 429) {
            console.warn("⚠️ Gemini Rate Limit reached (429).");
            return { _error: "rate_limit" };
        }

        if (!res.ok) return { _error: "api_error" };

        const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        const parsed = safeJsonParse(text);
        if (parsed) resultsCache.set(cacheKey, parsed);
        return parsed;
    } catch (err) {
        console.error(err);
        return null;
    }
};

export const getSymptomRecommendations = async (symptoms) => {
    try {
        if (!API_KEY && !PROXY_URL) throw new Error("API Key missing");
        
        const cacheKey = `symptom_${symptoms}`;
        if (resultsCache.has(cacheKey)) return resultsCache.get(cacheKey);
        
        const prompt = `System: أنت صيدلي إكلينيكي ذكي ومساعد طبي في عيادة PulseDesk. المريض يشرح أعراضه، والمطلوب منك تقديم ترشيحات لأدوية (بدون وصفة طبية عادة أو أدوية أساسية) مع شرح بسيط لكل دواء.
        
        الأعراض المشروحة: "${symptoms}"
        
        المطلوب JSON حصراً بهذا الهيكل (بالعربية):
        {
          "analysis": "تحليل بسيط للأعراض",
          "recommendations": [
            {
              "name": "اسم الدواء",
              "reason": "لماذا هذا الدواء مفيد لهذه الحالة",
              "type": "أساسي أو مكمل غذائي أو مسكن"
            }
          ],
          "advice": "نصيحة طبية عامة (مثلاً متى يجب زيارة الطبيب فوراً)"
        }
        هام: أضف إخلاء مسؤولية بأن هذه مجرد ترشيحات ويجب استشارة الطبيب.`;

        const res = await callGemini({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { 
                    temperature: 0.2,
                    response_mime_type: "application/json"
                }
            });

        const data = await res.json();

        if (res.status === 429) {
            console.warn("⚠️ Gemini Rate Limit reached (429).");
            return { _error: "rate_limit" };
        }

        if (!res.ok) return { _error: "api_error" };

        const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        const parsed = safeJsonParse(text);
        if (parsed) resultsCache.set(cacheKey, parsed);
        return parsed;
    } catch (err) {
        console.error(err);
        return null;
    }
};

export const getDrugAlternative = async (drugName) => {
    try {
        if (!API_KEY && !PROXY_URL) throw new Error("API Key missing");

        const cacheKey = `alt_${drugName}`;
        if (resultsCache.has(cacheKey)) return resultsCache.get(cacheKey);
        
        const prompt = `System: أنت صيدلي إكلينيكي خبير في السوق المصري.
        User: اقترح بدائل تجارية (Commercial Alternatives) مشهورة في الصيدليات المصرية للدواء التالي: "${drugName}".
        
        المطلوب JSON حصراً بهذا الهيكل (بالعربية):
        {
          "alternatives": [
            {
              "name": "اسم الدواء التجاري البديل",
              "dose": "الجرعة المقاربة",
              "reason": "لماذا يعتبر بديلاً جيداً"
            }
          ]
        }
        هام جداً: يجب أن يكون اسم الدواء البديل مختلفاً تماماً عن اسم الدواء الأصلي "${drugName}". 
        اختر بدائل مصرية مشهورة ومتوفرة (مثلاً إذا كان الأصلي مستورد، اقترح البديل المحلي المشهور).`;

        const res = await callGemini({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { 
                    temperature: 0.3,
                    response_mime_type: "application/json"
                }
            });

        const data = await res.json();

        if (res.status === 429) {
            console.warn("⚠️ Gemini Rate Limit reached (429).");
            return { _error: "rate_limit" };
        }

        if (!res.ok) return { _error: "api_error" };

        const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        const parsed = safeJsonParse(text);
        if (parsed) resultsCache.set(cacheKey, parsed);
        return parsed;
    } catch (err) {
        console.error(err);
        return null;
    }
};

export const generatePreVisitBrief = async (patientName, vitals, history = [], intake = null) => {
    try {
        if (!API_KEY && !PROXY_URL) throw new Error("API Key missing");
        const cacheKey = `brief_${patientName}_${history.length}_${JSON.stringify(intake || {})}`;
        if (resultsCache.has(cacheKey)) return resultsCache.get(cacheKey);

        const recent = history.slice(0, 3).map(h => ({
            date: h.date,
            doctor: h.doctorName,
            notes: h.doctorNotes || h.diagnosis,
            meds: (h.prescriptions || []).map(p => p.name)
        }));

        const prompt = `System: أنت مساعد سريري ذكي في عيادة PulseDesk.
User: أعدّ ملخصاً سريعاً قبل دخول المريض "${patientName}" للطبيب بصيغة JSON حصراً.
العلامات الحيوية الأخيرة: ${JSON.stringify(vitals || {})}
استمارة ما قبل الزيارة: ${JSON.stringify(intake || {})}
آخر 3 زيارات: ${JSON.stringify(recent)}

المطلوب JSON بهذا الهيكل:
{
  "summary": "ملخص مكثف من جملتين عن الحالة الحالية والتاريخ",
  "keyPoints": ["نقطة سريرية 1", "نقطة سريرية 2", "نقطة سريرية 3"],
  "riskFlags": ["أي حساسية أو مؤشر خطورة يستدعي الانتباه الفوري"]
}`;

        const res = await callGemini({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.15, response_mime_type: "application/json" }
            });
        if (res.status === 429) return { _error: "rate_limit" };
        if (!res.ok) return { _error: "api_error" };
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        const parsed = safeJsonParse(text);
        if (parsed) resultsCache.set(cacheKey, parsed);
        return parsed;
    } catch (err) {
        console.error(err);
        return { _error: "unknown" };
    }
};

export const analyzePatientPharmacy = getSymptomRecommendations;

export const GeminiService = {
    analyzeClinicalData,
    analyzeMedicalImage,
    checkDrugInteractions,
    getDrugInfo,
    getSymptomRecommendations,
    analyzePatientPharmacy,
    getDrugAlternative,
    generatePreVisitBrief
};
