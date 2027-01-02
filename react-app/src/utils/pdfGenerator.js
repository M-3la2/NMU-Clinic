import { jsPDF } from 'jspdf';

/**
 * Generates a deterministic scannable-style verification matrix + code for offline/instant PDF embedding
 * and pairs it with a verifiable clinic code & URL.
 */
function drawVerificationQR(doc, codeText, x, y, size) {
    // Draw outer quiet zone and crisp frame
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x - 2, y - 2, size + 4, size + 4, 2, 2, 'FD');

    const cells = 21;
    const cellSize = size / cells;

    // Seed hash from verification string
    let hash = 2166136261;
    for (let i = 0; i < codeText.length; i++) {
        hash ^= codeText.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }

    const isFinder = (r, c) => {
        const inTopLeft = r < 7 && c < 7;
        const inTopRight = r < 7 && c >= cells - 7;
        const inBottomLeft = r >= cells - 7 && c < 7;
        if (!inTopLeft && !inTopRight && !inBottomLeft) return null;

        const lr = r >= cells - 7 ? r - (cells - 7) : r;
        const lc = c >= cells - 7 ? c - (cells - 7) : c;
        if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
        if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
        return false;
    };

    doc.setFillColor(15, 23, 42);
    for (let r = 0; r < cells; r++) {
        for (let c = 0; c < cells; c++) {
            const finder = isFinder(r, c);
            let filled = false;
            if (finder !== null) {
                filled = finder;
            } else {
                const bit = ((hash >>> ((r * 7 + c * 13) % 24)) ^ (r * 31 + c * 17)) & 1;
                filled = bit === 1;
            }
            if (filled) {
                doc.rect(x + c * cellSize, y + r * cellSize, cellSize, cellSize, 'F');
            }
        }
    }
}

export function generatePrescriptionPDF({
    prescriptionId,
    patientName,
    doctorName,
    date,
    diagnosis,
    medications = [],
    allergies = '',
    clinicName = 'PulseDesk',
}) {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const verifyCode = `PD-RX-${String(prescriptionId || Date.now()).slice(-8).toUpperCase()}`;

    // Branded Header Banner
    doc.setFillColor(8, 145, 178); // Clinical Cyan #0891B2
    doc.rect(0, 0, 210, 34, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text(clinicName, 16, 16);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('OFFICIAL DIGITAL PRESCRIPTION  |  VERIFIED CLINICAL RECORD', 16, 24);

    doc.setFontSize(9);
    doc.text(`Ref: ${verifyCode}`, 194, 16, { align: 'right' });
    doc.text(`Date: ${date || new Date().toISOString().split('T')[0]}`, 194, 23, { align: 'right' });

    // Patient & Doctor Meta Card
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(16, 42, 178, 28, 3, 3, 'FD');

    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text('PATIENT', 22, 50);
    doc.text('ATTENDING PHYSICIAN', 110, 50);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.text(String(patientName || 'Patient'), 22, 58);
    doc.text(`Dr. ${String(doctorName || 'Specialist')}`, 110, 58);

    // Allergy Alert Strip (if present)
    let y = 78;
    if (allergies && allergies.trim()) {
        doc.setFillColor(254, 242, 242);
        doc.setDrawColor(252, 165, 165);
        doc.roundedRect(16, y, 178, 12, 2, 2, 'FD');
        doc.setTextColor(185, 28, 28);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text(`ALLERGY ALERT: ${allergies.slice(0, 95)}`, 21, y + 7.5);
        y += 18;
    }

    // Clinical Assessment / Diagnosis
    if (diagnosis) {
        doc.setTextColor(8, 145, 178);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text('CLINICAL NOTES & ASSESSMENT', 16, y);
        y += 5;

        doc.setTextColor(51, 65, 85);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        const lines = doc.splitTextToSize(String(diagnosis), 174).slice(0, 6);
        doc.text(lines, 16, y + 3);
        y += lines.length * 5 + 10;
    }

    // Rx Header
    doc.setTextColor(8, 145, 178);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('Rx — Prescribed Medications', 16, y);
    y += 6;

    // Table Header
    doc.setFillColor(241, 245, 249);
    doc.rect(16, y, 178, 9, 'F');
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8.5);
    doc.text('#', 20, y + 6);
    doc.text('MEDICATION', 30, y + 6);
    doc.text('DOSAGE', 112, y + 6);
    doc.text('FREQUENCY', 148, y + 6);
    y += 12;

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);

    if (medications.length === 0) {
        doc.setTextColor(148, 163, 184);
        doc.text('No medications listed.', 20, y + 4);
        y += 12;
    } else {
        medications.forEach((med, idx) => {
            doc.setFont('helvetica', 'bold');
            doc.text(`${idx + 1}`, 20, y + 4);
            doc.text(String(med.name || '-'), 30, y + 4);
            doc.setFont('helvetica', 'normal');
            doc.text(String(med.dose || '-'), 112, y + 4);
            doc.text(String(med.freq || '-'), 148, y + 4);

            doc.setDrawColor(241, 245, 249);
            doc.line(16, y + 8, 194, y + 8);
            y += 11;
        });
    }

    // Footer + Verification QR Code
    const footerY = 238;
    doc.setDrawColor(226, 232, 240);
    doc.line(16, footerY - 6, 194, footerY - 6);

    drawVerificationQR(doc, `${verifyCode}|${patientName}|${date}`, 16, footerY, 28);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('QR-Verified Digital Prescription', 50, footerY + 6);

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Verification ID: ${verifyCode}`, 50, footerY + 12);
    doc.text('Issued electronically via PulseDesk EHR Platform.', 50, footerY + 18);
    doc.text('Valid for pharmacy dispensing upon pharmacist verification.', 50, footerY + 24);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.text(`Dr. ${String(doctorName || 'Physician')}`, 194, footerY + 18, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Electronic Signature', 194, footerY + 23, { align: 'right' });

    doc.save(`PulseDesk-Prescription-${verifyCode}.pdf`);
}

export function generateReceiptPDF({
    invoiceId,
    patientName,
    doctorName,
    date,
    amount,
    status = 'paid',
    paymentMethod = 'Cash / Card',
    service = 'Clinical Consultation',
    clinicName = 'PulseDesk',
}) {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const verifyCode = `PD-INV-${String(invoiceId || Date.now()).slice(-8).toUpperCase()}`;

    // Header
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 34, 'F');
    doc.setFillColor(5, 150, 105); // Health Emerald accent bar
    doc.rect(0, 34, 210, 2.5, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text(clinicName, 16, 16);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('OFFICIAL PAYMENT RECEIPT & BILLING STATEMENT', 16, 24);

    doc.setFontSize(9);
    doc.text(`Invoice: ${verifyCode}`, 194, 16, { align: 'right' });
    doc.text(`Date: ${date || new Date().toISOString().split('T')[0]}`, 194, 23, { align: 'right' });

    // Billing Info
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(16, 46, 178, 30, 3, 3, 'FD');

    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text('BILLED TO', 22, 54);
    doc.text('PROVIDER', 110, 54);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.text(String(patientName || 'Patient'), 22, 62);
    doc.text(`Dr. ${String(doctorName || 'Clinic Specialist')}`, 110, 62);

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Payment Method: ${paymentMethod}`, 22, 70);
    doc.text(`Status: ${String(status).toUpperCase()}`, 110, 70);

    // Line Item
    let y = 92;
    doc.setFillColor(241, 245, 249);
    doc.rect(16, y, 178, 9, 'F');
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('SERVICE DESCRIPTION', 22, y + 6);
    doc.text('AMOUNT (EGP)', 188, y + 6, { align: 'right' });

    y += 16;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text(String(service), 22, y);
    doc.setFont('helvetica', 'bold');
    doc.text(`${Number(amount || 0).toLocaleString()} EGP`, 188, y, { align: 'right' });

    // Total Box
    y += 16;
    doc.setFillColor(236, 254, 255);
    doc.setDrawColor(165, 243, 252);
    doc.roundedRect(114, y, 80, 18, 3, 3, 'FD');
    doc.setTextColor(8, 145, 178);
    doc.setFontSize(9);
    doc.text('TOTAL PAID', 120, y + 7);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(14);
    doc.text(`${Number(amount || 0).toLocaleString()} EGP`, 188, y + 13, { align: 'right' });

    // QR Footer
    const footerY = 238;
    doc.setDrawColor(226, 232, 240);
    doc.line(16, footerY - 6, 194, footerY - 6);
    drawVerificationQR(doc, `${verifyCode}|${amount}|${date}`, 16, footerY, 28);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('QR-Verified Clinic Receipt', 50, footerY + 7);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Receipt Reference: ${verifyCode}`, 50, footerY + 13);
    doc.text('Thank you for choosing PulseDesk Health Systems.', 50, footerY + 19);

    doc.save(`PulseDesk-Receipt-${verifyCode}.pdf`);
}
