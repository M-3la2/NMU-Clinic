// Clinic rooms, standard time slots, conflict detection, and specialty SOAP templates

export const CLINIC_ROOMS = [
    { id: 'room-1', nameAr: 'عيادة 1 — الفحص العام', nameEn: 'Room 1 — General Exam' },
    { id: 'room-2', nameAr: 'عيادة 2 — الباطنة والقلب', nameEn: 'Room 2 — Internal & Cardio' },
    { id: 'room-3', nameAr: 'عيادة 3 — الأطفال والأسرة', nameEn: 'Room 3 — Pediatrics & Family' },
    { id: 'room-4', nameAr: 'عيادة 4 — الإجراءات والتشخيص', nameEn: 'Room 4 — Diagnostics & Procedures' },
];

export const TIME_SLOTS = [
    '09:00', '09:30', '10:00', '10:30',
    '11:00', '11:30', '12:00', '12:30',
    '13:00', '13:30', '14:00', '14:30',
    '15:00', '15:30', '16:00', '16:30',
    '17:00', '17:30', '18:00', '18:30',
];

/**
 * Checks whether a doctor or room already has an active (non-cancelled) booking at date + time.
 */
export function findSlotConflict(appointments, { doctorId, date, time, roomId, ignoreAppointmentId }) {
    if (!date || !time) return null;
    for (const appt of appointments || []) {
        if (appt.id === ignoreAppointmentId) continue;
        if (appt.status === 'cancelled') continue;
        if (appt.date !== date || appt.time !== time) continue;

        if (doctorId && appt.doctorId === doctorId) {
            return { type: 'doctor', appointment: appt };
        }
        if (roomId && appt.roomId && appt.roomId === roomId) {
            return { type: 'room', appointment: appt };
        }
    }
    return null;
}

export function getBookedTimesForDoctor(appointments, doctorId, date) {
    if (!doctorId || !date) return new Set();
    const booked = new Set();
    for (const appt of appointments || []) {
        if (appt.status === 'cancelled') continue;
        if (appt.doctorId === doctorId && appt.date === date && appt.time) {
            booked.add(appt.time);
        }
    }
    return booked;
}

export const SOAP_TEMPLATES = [
    {
        id: 'general',
        labelAr: 'كشف عام (SOAP)',
        labelEn: 'General Consultation',
        subjective: 'الشكوى الرئيسية: ...\nمدة الأعراض: ...\nأعراض مصاحبة: ...',
        objective: 'الحالة العامة: مستقر وواعٍ\nفحص الصدر والقلب: طبيعي\nفحص البطن: لين بدون ألم',
        assessment: 'التشخيص المبدئي: ...',
        plan: '1. العلاج الدوائي الموضح بالروشتة\n2. راحة وسوائل دافئة\n3. متابعة بعد أسبوع أو عند زيادة الأعراض',
    },
    {
        id: 'cardiology',
        labelAr: 'قلب وأوعية دموية',
        labelEn: 'Cardiology Follow-up',
        subjective: 'شكوى ألم بالصدر / خفقان / ضيق تنفس: ...\nالالتزام بأدوية الضغط: منتظم',
        objective: 'S1/S2 منتظمة بدون لغط، لا يوجد تورم بالطرفين السفليين، تخطيط القلب (ECG): ...',
        assessment: 'ارتفاع ضغط الدم / متابعة قلبية مستقرة',
        plan: '1. الاستمرار على العلاج الموصوف مع قياس الضغط يومياً\n2. تقليل الملح والدهون\n3. تحاليل دهون ووظائف كلى قبل الزيارة القادمة',
    },
    {
        id: 'pediatrics',
        labelAr: 'طب الأطفال',
        labelEn: 'Pediatrics Visit',
        subjective: 'الشكوى من الوالدين: حرارة / كحة / رشح منذ ... أيام\nالشهية والنشاط: ...',
        objective: 'الحلق والأذن: ...\nالصدر: تنفس واضح بدون صفير\nالوزن والنمو: مناسب للعمر',
        assessment: 'عدوى فيروسية علوية / التهاب ...',
        plan: '1. خافض حرارة عند اللزوم حسب الوزن\n2. سوائل متكررة ومحلول ملحي للأنف\n3. مراجعة فورية إذا استمرت الحرارة أكثر من 72 ساعة',
    },
    {
        id: 'chronic',
        labelAr: 'متابعة السكر والأمراض المزمنة',
        labelEn: 'Diabetes & Chronic Care',
        subjective: 'قراءات السكر الصائم والفاطر بالمنزل: ...\nأعراض هبوط أو ارتفاع سكر: لا يوجد',
        objective: 'فحص القدمين: سليم، لا توجد تقرحات\nالعلامات الحيوية مسجلة أعلاه',
        assessment: 'داء السكري من النوع الثاني — التحكم السكري: ...',
        plan: '1. تعديل الجرعات حسب الروشتة\n2. طلب تحليل HbA1c ووظائف كلى\n3. متابعة بعد شهر',
    },
];

export function formatSoapToNotes(soap) {
    return [
        `[S - الشكوى والتاريخ]: ${soap.subjective || '-'}`,
        `[O - الفحص السريري]: ${soap.objective || '-'}`,
        `[A - التقييم والتشخيص]: ${soap.assessment || '-'}`,
        `[P - الخطة العلاجية]: ${soap.plan || '-'}`,
    ].join('\n');
}
