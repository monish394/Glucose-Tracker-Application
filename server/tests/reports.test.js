import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../app.js';
import prisma, { disconnectDatabase } from '../config/prisma.js';

const TEST_DOMAIN = 'reports-test.sweety.local';
let seq = 0;
const testEmail = (prefix) => `${prefix}.${Date.now()}.${++seq}@${TEST_DOMAIN}`;

const cleanupTestUsers = async () => {
  await prisma.user.deleteMany({
    where: {
      email: {
        endsWith: `@${TEST_DOMAIN}`,
      },
    },
  });
};

const createUserAndLogin = async ({ name, role = 'PATIENT' }) => {
  const email = testEmail(role.toLowerCase());
  const password = 'Password123!';
  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: { name, email, password: hashedPassword, role },
  });

  const loginRes = await request(app).post('/api/auth/login').send({ email, password });
  expect(loginRes.status).toBe(200);

  return {
    user,
    token: loginRes.body.data.token,
  };
};

const seedReading = async (userId, dateStr, timeSlot, value) => {
  return prisma.reading.create({
    data: {
      userId,
      date: new Date(`${dateStr}T00:00:00.000Z`),
      timeSlot,
      value,
    },
  });
};

describe('Glucose Reports & Doctor Report Access', () => {
  beforeAll(async () => {
    await cleanupTestUsers();
  });

  afterAll(async () => {
    await cleanupTestUsers();
    await disconnectDatabase();
  });

  it('calculates daily report MAX, MIN, AVG rounded to one decimal, COUNT, and time slots', async () => {
    const { user, token } = await createUserAndLogin({ name: 'Daily Report Patient' });

    await seedReading(user.id, '2026-10-15', 'AFTER_DINNER', 160);
    await seedReading(user.id, '2026-10-15', 'MORNING', 100);
    await seedReading(user.id, '2026-10-15', 'AFTER_LUNCH', 140);
    await seedReading(user.id, '2026-10-15', 'AFTER_BREAKFAST', 120);
    await seedReading(user.id, '2026-10-14', 'MORNING', 300);

    const res = await request(app)
      .get('/api/reports/daily?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    const { report } = res.body.data;
    expect(report.period).toBe('daily');
    expect(report.date).toBe('2026-10-15');
    expect(report.totalReadings).toBe(4);
    expect(report.highest).toBe(160);
    expect(report.lowest).toBe(100);
    expect(report.average).toBe(130);
    expect(report.readings.map((r) => r.timeSlot)).toEqual([
      'MORNING',
      'AFTER_BREAKFAST',
      'AFTER_LUNCH',
      'AFTER_DINNER',
    ]);

    // Rounding to 1 decimal place: (100 + 100 + 101) / 3 = 100.3
    await seedReading(user.id, '2026-10-16', 'MORNING', 100);
    await seedReading(user.id, '2026-10-16', 'AFTER_BREAKFAST', 100);
    await seedReading(user.id, '2026-10-16', 'AFTER_LUNCH', 101);

    const roundedRes = await request(app)
      .get('/api/reports/daily?date=2026-10-16')
      .set('Authorization', `Bearer ${token}`);
    expect(roundedRes.status).toBe(200);
    expect(roundedRes.body.data.report.average).toBe(100.3);
  });

  it('calculates month-to-date report over total readings from 1st of month through selected date', async () => {
    const { user, token } = await createUserAndLogin({ name: 'MTD Report Patient' });

    await seedReading(user.id, '2026-09-30', 'MORNING', 50);
    await seedReading(user.id, '2026-10-20', 'MORNING', 450);

    await seedReading(user.id, '2026-10-01', 'MORNING', 100);
    await seedReading(user.id, '2026-10-01', 'AFTER_BREAKFAST', 120);
    await seedReading(user.id, '2026-10-01', 'AFTER_LUNCH', 140);
    await seedReading(user.id, '2026-10-15', 'AFTER_DINNER', 160);

    const res = await request(app)
      .get('/api/reports/month-to-date?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    const { report } = res.body.data;
    expect(report.period).toBe('month-to-date');
    expect(report.startDate).toBe('2026-10-01');
    expect(report.endDate).toBe('2026-10-15');
    expect(report.totalReadings).toBe(4);
    expect(report.highest).toBe(160);
    expect(report.lowest).toBe(100);
    expect(report.average).toBe(130);
  });

  it('calculates previous calendar month report including month boundaries, leap years, and year rollovers', async () => {
    const { user, token } = await createUserAndLogin({ name: 'Monthly Report Patient' });

    await seedReading(user.id, '2026-08-31', 'MORNING', 50);
    await seedReading(user.id, '2026-09-01', 'MORNING', 90);
    await seedReading(user.id, '2026-09-30', 'AFTER_DINNER', 150);
    await seedReading(user.id, '2026-10-01', 'MORNING', 250);

    const sepRes = await request(app)
      .get('/api/reports/monthly?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(sepRes.status).toBe(200);
    expect(sepRes.body.data.report.startDate).toBe('2026-09-01');
    expect(sepRes.body.data.report.endDate).toBe('2026-09-30');
    expect(sepRes.body.data.report.totalReadings).toBe(2);
    expect(sepRes.body.data.report.highest).toBe(150);
    expect(sepRes.body.data.report.lowest).toBe(90);
    expect(sepRes.body.data.report.average).toBe(120);

    await seedReading(user.id, '2024-02-29', 'MORNING', 112);
    const leapRes = await request(app)
      .get('/api/reports/monthly?date=2024-03-10')
      .set('Authorization', `Bearer ${token}`);
    expect(leapRes.status).toBe(200);
    expect(leapRes.body.data.report.startDate).toBe('2024-02-01');
    expect(leapRes.body.data.report.endDate).toBe('2024-02-29');
    expect(leapRes.body.data.report.totalReadings).toBe(1);

    await seedReading(user.id, '2025-12-31', 'AFTER_LUNCH', 142);
    const janRes = await request(app)
      .get('/api/reports/monthly?date=2026-01-05')
      .set('Authorization', `Bearer ${token}`);
    expect(janRes.status).toBe(200);
    expect(janRes.body.data.report.startDate).toBe('2025-12-01');
    expect(janRes.body.data.report.endDate).toBe('2025-12-31');
    expect(janRes.body.data.report.totalReadings).toBe(1);
  });

  it('returns empty report metrics with friendly message and rejects invalid dates', async () => {
    const { token } = await createUserAndLogin({ name: 'Empty Report Patient' });

    for (const endpoint of [
      '/api/reports/daily?date=2020-05-15',
      '/api/reports/month-to-date?date=2020-05-15',
      '/api/reports/monthly?date=2020-05-15',
    ]) {
      const res = await request(app).get(endpoint).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      const { report } = res.body.data;
      expect(report.totalReadings).toBe(0);
      expect(report.highest).toBeNull();
      expect(report.lowest).toBeNull();
      expect(report.average).toBeNull();
      expect(typeof report.message).toBe('string');
      expect(report.message.length).toBeGreaterThan(0);
    }

    const badDateRes = await request(app)
      .get('/api/reports/daily?date=2026-02-29')
      .set('Authorization', `Bearer ${token}`);
    expect(badDateRes.status).toBe(400);
  });

  it('enforces doctor assigned-only access, denies unassigned patients, prevents doctor reading edits, and blocks patient doctor access', async () => {
    const admin = await createUserAndLogin({ name: 'Admin Assigner', role: 'ADMIN' });
    const doctor = await createUserAndLogin({ name: 'Doctor Viewer', role: 'DOCTOR' });
    const assignedPatient = await createUserAndLogin({ name: 'Assigned Patient', role: 'PATIENT' });
    const unassignedPatient = await createUserAndLogin({ name: 'Unassigned Patient', role: 'PATIENT' });

    const reading = await seedReading(assignedPatient.user.id, '2026-10-15', 'AFTER_LUNCH', 150);
    await seedReading(assignedPatient.user.id, '2026-10-05', 'MORNING', 100);
    await seedReading(assignedPatient.user.id, '2026-09-20', 'MORNING', 110);

    const assignRes = await request(app)
      .post('/api/admin/doctor-assignments')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ doctorId: doctor.user.id, patientId: assignedPatient.user.id });
    expect(assignRes.status).toBe(201);

    // Doctor sees only assignedPatient
    const listRes = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${doctor.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.patients).toHaveLength(1);
    expect(listRes.body.data.patients[0].id).toBe(assignedPatient.user.id);

    // Doctor accesses assigned patient reports
    const docDaily = await request(app)
      .get(`/api/doctor/patients/${assignedPatient.user.id}/reports/daily?date=2026-10-15`)
      .set('Authorization', `Bearer ${doctor.token}`);
    expect(docDaily.status).toBe(200);
    expect(docDaily.body.data.report.average).toBe(150);

    const docMtd = await request(app)
      .get(`/api/doctor/patients/${assignedPatient.user.id}/reports/month-to-date?date=2026-10-15`)
      .set('Authorization', `Bearer ${doctor.token}`);
    expect(docMtd.status).toBe(200);
    expect(docMtd.body.data.report.average).toBe(125);

    const docMonthly = await request(app)
      .get(`/api/doctor/patients/${assignedPatient.user.id}/reports/monthly?date=2026-10-15`)
      .set('Authorization', `Bearer ${doctor.token}`);
    expect(docMonthly.status).toBe(200);
    expect(docMonthly.body.data.report.highest).toBe(110);

    // Doctor denied unassigned patient
    for (const reportType of ['daily', 'month-to-date', 'monthly']) {
      const denied = await request(app)
        .get(`/api/doctor/patients/${unassignedPatient.user.id}/reports/${reportType}?date=2026-10-15`)
        .set('Authorization', `Bearer ${doctor.token}`);
      expect(denied.status).toBe(403);
    }

    // Doctor cannot create, update, or delete patient readings
    const docCreate = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${doctor.token}`)
      .send({ date: '2026-10-15', timeSlot: 'MORNING', value: 120 });
    expect(docCreate.status).toBe(403);

    const docUpdate = await request(app)
      .put(`/api/readings/${reading.id}`)
      .set('Authorization', `Bearer ${doctor.token}`)
      .send({ value: 130 });
    expect(docUpdate.status).toBe(403);

    const docDelete = await request(app)
      .delete(`/api/readings/${reading.id}`)
      .set('Authorization', `Bearer ${doctor.token}`);
    expect(docDelete.status).toBe(403);

    // Patient cannot access doctor endpoints
    const patDoctorPatients = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${assignedPatient.token}`);
    expect(patDoctorPatients.status).toBe(403);

    const patDoctorReport = await request(app)
      .get(`/api/doctor/patients/${assignedPatient.user.id}/reports/daily?date=2026-10-15`)
      .set('Authorization', `Bearer ${assignedPatient.token}`);
    expect(patDoctorReport.status).toBe(403);
  });
});
