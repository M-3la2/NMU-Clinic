/**
 * Opens a pre-filled WhatsApp appointment reminder in a new tab (Egypt/MENA friendly phone normalization).
 */
export function openWhatsAppReminder({ phone, patientName, doctorName, date, time, roomName, language = 'ar' }) {
    const digits = String(phone || '').replace(/\D/g, '');
    let normalized = digits;
    if (normalized.startsWith('01') && normalized.length === 11) {
        normalized = '2' + normalized; // Egypt +20
    } else if (normalized.startsWith('00')) {
        normalized = normalized.slice(2);
    }

    const text =
        language === 'ar'
            ? `مرحباً ${patientName || ''}، تذكير بموعدك في عيادة NMU Clinic مع د. ${doctorName || ''} يوم ${date || ''} الساعة ${time || ''}${roomName ? ` (${roomName})` : ''}. نتمنى لك دوام الصحة!`
            : `Hello ${patientName || ''}, this is a reminder for your NMU Clinic appointment with Dr. ${doctorName || ''} on ${date || ''} at ${time || ''}${roomName ? ` (${roomName})` : ''}. We look forward to seeing you!`;

    const base = normalized ? `https://wa.me/${normalized}` : 'https://wa.me/';
    window.open(`${base}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
}
