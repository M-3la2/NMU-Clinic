import { db } from '../firebase';
import { ref, push } from "../services/supabaseDb";

/**
 * Records a structured clinical/operational audit event to Firebase Realtime Database.
 */
export async function logAuditEvent({ action, actorName, actorRole, target, details }) {
    try {
        await push(ref(db, 'auditLogs'), {
            action,
            actorName: actorName || 'System',
            actorRole: actorRole || 'unknown',
            target: target || '',
            details: details || '',
            timestamp: new Date().toISOString(),
        });
    } catch (err) {
        console.warn('Audit log write skipped:', err);
    }
}
