import * as gemini from './gemini';
import * as llama from './ai_llama';
import { db } from '../firebase';
import { ref, onValue, set } from 'firebase/database';

let activeProvider = 'gemini';

// Initialize and listen for global settings
const settingsRef = ref(db, 'settings/ai_config');
onValue(settingsRef, (snapshot) => {
    if (snapshot.exists()) {
        activeProvider = snapshot.val().provider || 'gemini';
        console.log(`🤖 AI Provider switched to: ${activeProvider}`);
    }
});

export const getActiveProvider = () => activeProvider;

export const setAIProvider = async (provider) => {
    try {
        await set(settingsRef, { provider, updatedAt: Date.now() });
        return true;
    } catch (err) {
        console.error("Error setting AI provider:", err);
        return false;
    }
};

const getService = () => (activeProvider === 'llama' ? llama : gemini);

export const analyzeClinicalData = (...args) => getService().analyzeClinicalData(...args);
export const analyzeMedicalImage = (...args) => getService().analyzeMedicalImage(...args);
export const checkDrugInteractions = (...args) => getService().checkDrugInteractions(...args);
export const smartSearch = (...args) => getService().smartSearch(...args);
export const getDrugInfo = (...args) => getService().getDrugInfo(...args);
export const getSymptomRecommendations = (...args) => getService().getSymptomRecommendations(...args);
export const getDrugAlternative = (...args) => getService().getDrugAlternative(...args);
export const generatePreVisitBrief = (...args) => getService().generatePreVisitBrief(...args);
