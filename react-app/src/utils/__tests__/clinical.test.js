import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    CLINIC_ROOMS,
    TIME_SLOTS,
    SOAP_TEMPLATES,
    findSlotConflict,
    getBookedTimesForDoctor,
    formatSoapToNotes,
} from '../clinicalTemplates';
import { openWhatsAppReminder } from '../whatsapp';

describe('Clinical Scheduling & Slot-Conflict Engine', () => {
    const sampleAppointments = [
        {
            id: 'appt-1',
            doctorId: 'doc-1',
            roomId: 'room-1',
            date: '2026-12-26',
            time: '10:00',
            status: 'pending',
        },
        {
            id: 'appt-2',
            doctorId: 'doc-1',
            roomId: 'room-2',
            date: '2026-12-26',
            time: '11:00',
            status: 'cancelled',
        },
    ];

    it('detects doctor double-booking at the same date and time', () => {
        const conflict = findSlotConflict(sampleAppointments, {
            doctorId: 'doc-1',
            roomId: 'room-3',
            date: '2026-12-26',
            time: '10:00',
        });
        expect(conflict).not.toBeNull();
        expect(conflict.type).toBe('doctor');
        expect(conflict.appointment.id).toBe('appt-1');
    });

    it('detects room double-booking even for a different doctor', () => {
        const conflict = findSlotConflict(sampleAppointments, {
            doctorId: 'doc-2',
            roomId: 'room-1',
            date: '2026-12-26',
            time: '10:00',
        });
        expect(conflict).not.toBeNull();
        expect(conflict.type).toBe('room');
    });

    it('ignores cancelled appointments when checking conflicts', () => {
        const conflict = findSlotConflict(sampleAppointments, {
            doctorId: 'doc-1',
            roomId: 'room-2',
            date: '2026-12-26',
            time: '11:00',
        });
        expect(conflict).toBeNull();
    });

    it('ignores its own appointment ID when editing an existing booking', () => {
        const conflict = findSlotConflict(sampleAppointments, {
            doctorId: 'doc-1',
            roomId: 'room-1',
            date: '2026-12-26',
            time: '10:00',
            ignoreAppointmentId: 'appt-1',
        });
        expect(conflict).toBeNull();
    });

    it('returns booked times excluding cancelled bookings', () => {
        const booked = getBookedTimesForDoctor(sampleAppointments, 'doc-1', '2026-12-26');
        expect(booked.has('10:00')).toBe(true);
        expect(booked.has('11:00')).toBe(false);
    });

    it('exposes valid clinic rooms and 30-minute time slots', () => {
        expect(CLINIC_ROOMS.length).toBeGreaterThanOrEqual(4);
        expect(TIME_SLOTS).toContain('09:00');
        expect(TIME_SLOTS).toContain('18:30');
    });
});

describe('SOAP Note Templates', () => {
    it('formats all 4 SOAP sections cleanly', () => {
        const tpl = SOAP_TEMPLATES[0];
        const formatted = formatSoapToNotes(tpl);
        expect(formatted).toContain('[S -');
        expect(formatted).toContain('[O -');
        expect(formatted).toContain('[A -');
        expect(formatted).toContain('[P -');
    });
});

describe('WhatsApp Appointment Reminder Helper', () => {
    beforeEach(() => {
        globalThis.window = { open: vi.fn() };
    });

    it('normalizes Egyptian 11-digit mobile numbers to +20 format', () => {
        openWhatsAppReminder({
            phone: '01012345678',
            patientName: 'Ahmed',
            doctorName: 'Sara',
            date: '2026-12-26',
            time: '10:00',
            language: 'en',
        });
        expect(globalThis.window.open).toHaveBeenCalledTimes(1);
        const [url] = globalThis.window.open.mock.calls[0];
        expect(url.startsWith('https://wa.me/201012345678?text=')).toBe(true);
        expect(decodeURIComponent(url)).toContain('Ahmed');
        expect(decodeURIComponent(url)).toContain('Dr. Sara');
    });

    it('formats Arabic reminder text when language is ar', () => {
        openWhatsAppReminder({
            phone: '00201122334455',
            patientName: 'محمد',
            doctorName: 'أحمد',
            date: '2026-12-26',
            time: '14:00',
            language: 'ar',
        });
        const [url] = globalThis.window.open.mock.calls[0];
        expect(url.startsWith('https://wa.me/201122334455?text=')).toBe(true);
        expect(decodeURIComponent(url)).toContain('تذكير بموعدك');
    });
});
