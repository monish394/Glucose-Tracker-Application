import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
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
  assert.equal(loginRes.status, 200);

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
  before(async () => {
    await cleanupTestUsers();
  });

  after(async () => {
    await cleanupTestUsers();
    await disconnectDatabase();
  });

  it('calculates daily report MAX, MIN, AVG (over total readings, 1 decimal), COUNT, and slot readings', async () => {
    const { user, token } = await createUserAndLogin({ name: 'Daily Report Patient' });

    await seedReading(user.id, '2026-10-15', 'AFTER_DINNER', 160);
    await seedReading(user.id, '2026-10-15', 'MORNING', 100);
    await seedReading(user.id, '2026-10-15', 'AFTER_LUNCH', 140);
    await seedReading(user.id, '2026-10-15', 'AFTER_BREAKFAST', 120);
    // Different day must not leak
    await seedReading(user.id, '2026-10-14', 'MORNING', 300);

    const res = await request(app)
      .get('/api/reports/daily?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    const { report } = res.body.data;
    assert.equal(report.period, 'daily');
    assert.equal(report.date, '2026-10-15');
    assert.equal(report.totalReadings, 4);
    assert.equal(report.highest, 160);
    assert.equal(report.lowest, 100);
    assert.equal(report.average, 130);
    assert.equal(report.readings.length, 4);
    assert.deepEqual(
      report.readings.map((r) => r.timeSlot),
      ['MORNING', 'AFTER_BREAKFAST', 'AFTER_LUNCH', 'AFTER_DINNER']
    );

    // Check 1-decimal rounding: (100 + 100 + 101) / 3 = 100.333... -> 100.3
    await seedReading(user.id, '2026-10-16', 'MORNING', 100);
    await seedReading(user.id, '2026-10-16', 'AFTER_BREAKFAST', 100);
    await seedReading(user.id, '2026-10-16', 'AFTER_LUNCH', 101);

    const roundedRes = await request(app)
      .get('/api/reports/daily?date=2026-10-16')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(roundedRes.status, 200);
    assert.equal(roundedRes.body.data.report.average, 100.3);
  });

  it('calculates month-to-date report over total readings from 1st of month through selected date', async () => {
    const { user, token } = await createUserAndLogin({ name: 'MTD Report Patient' });

    // Outside MTD window (must be excluded)
    await seedReading(user.id, '2026-09-30', 'MORNING', 50);
    await seedReading(user.id, '2026-10-20', 'MORNING', 450);

    // Inside MTD window: 2026-10-01 .. 2026-10-15
    // 3 readings on Oct 1 + 1 reading on Oct 15 = 4 readings across 2 days -> avg = (100+120+140+160)/4 = 130
    await seedReading(user.id, '2026-10-01', 'MORNING', 100);
    await seedReading(user.id, '2026-10-01', 'AFTER_BREAKFAST', 120);
    await seedReading(user.id, '2026-10-01', 'AFTER_LUNCH', 140);
    await seedReading(user.id, '2026-10-15', 'AFTER_DINNER', 160);

    const res = await request(app)
      .get('/api/reports/month-to-date?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    const { report } = res.body.data;
    assert.equal(report.period, 'month-to-date');
    assert.equal(report.startDate, '2026-10-01');
    assert.equal(report.endDate, '2026-10-15');
    assert.equal(report.totalReadings, 4);
    assert.equal(report.highest, 160);
    assert.equal(report.lowest, 100);
    assert.equal(report.average, 130);
  });

  it('calculates previous calendar month report including month boundaries, leap years, and year rollovers', async () => {
    const { user, token } = await createUserAndLogin({ name: 'Monthly Report Patient' });

    // Previous month for 2026-10-15 is 2026-09-01 .. 2026-09-30
    await seedReading(user.id, '2026-08-31', 'MORNING', 50); // excluded
    await seedReading(user.id, '2026-09-01', 'MORNING', 90);
    await seedReading(user.id, '2026-09-30', 'AFTER_DINNER', 150);
    await seedReading(user.id, '2026-10-01', 'MORNING', 250); // excluded

    const sepRes = await request(app)
      .get('/api/reports/monthly?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(sepRes.status, 200);
    assert.equal(sepRes.body.data.report.startDate, '2026-09-01');
    assert.equal(sepRes.body.data.report.endDate, '2026-09-30');
    assert.equal(sepRes.body.data.report.totalReadings, 2);
    assert.equal(sepRes.body.data.report.highest, 150);
    assert.equal(sepRes.body.data.report.lowest, 90);
    assert.equal(sepRes.body.data.report.average, 120);

    // Leap year check: 2024-03-10 -> previous month is 2024-02-01 .. 2024-02-29
    await seedReading(user.id, '2024-02-29', 'MORNING', 112);
    const leapRes = await request(app)
      .get('/api/reports/monthly?date=2024-03-10')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(leapRes.status, 200);
    assert.equal(leapRes.body.data.report.startDate, '2024-02-01');
    assert.equal(leapRes.body.data.report.endDate, '2024-02-29');
    assert.equal(leapRes.body.data.report.totalReadings, 1);
    assert.equal(leapRes.body.data.report.highest, 112);

    // Year rollover check: 2026-01-05 -> previous month is 2025-12-01 .. 2025-12-31
    await seedReading(user.id, '2025-12-31', 'AFTER_LUNCH', 142);
    const janRes = await request(app)
      .get('/api/reports/monthly?date=2026-01-05')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(janRes.status, 200);
    assert.equal(janRes.body.data.report.startDate, '2025-12-01');
    assert.equal(janRes.body.data.report.endDate, '2025-12-31');
    assert.equal(janRes.body.data.report.totalReadings, 1);
    assert.equal(janRes.body.data.report.highest, 142);
  });

  it('returns null stats, zero count, and friendly message for empty reports and validates invalid dates', async () => {
    const { token } = await createUserAndLogin({ name: 'Empty Report Patient' });

    for (const endpoint of [
      '/api/reports/daily?date=2020-05-15',
      '/api/reports/month-to-date?date=2020-05-15',
      '/api/reports/monthly?date=2020-05-15',
    ]) {
      const res = await request(app).get(endpoint).set('Authorization', `Bearer ${token}`);
      assert.equal(res.status, 200);
      const { report } = res.body.data;
      assert.equal(report.totalReadings, 0);
      assert.equal(report.highest, null);
      assert.equal(report.lowest, null);
      assert.equal(report.average, null);
      assert.equal(typeof report.message, 'string');
      assert.ok(report.message.length > 0);
    }

    // Invalid calendar date (2026 is not a leap year) -> 400
    const badDateRes = await request(app)
      .get('/api/reports/daily?date=2026-02-29')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(badDateRes.status, 400);
  });

  it('allows DOCTOR to access assigned patient reports only, blocks unassigned patients, and blocks PATIENT from doctor routes', async () => {
    const admin = await createUserAndLogin({ name: 'Admin Assigner', role: 'ADMIN' });
    const doctor = await createUserAndLogin({ name: 'Doctor Viewer', role: 'DOCTOR' });
    const assignedPatient = await createUserAndLogin({ name: 'Assigned Patient', role: 'PATIENT' });
    const unassignedPatient = await createUserAndLogin({ name: 'Unassigned Patient', role: 'PATIENT' });

    await seedReading(assignedPatient.user.id, '2026-09-20', 'MORNING', 110);
    await seedReading(assignedPatient.user.id, '2026-10-05', 'MORNING', 100);
    await seedReading(assignedPatient.user.id, '2026-10-15', 'AFTER_LUNCH', 150);

    // Admin assigns assignedPatient to doctor
    const assignRes = await request(app)
      .post('/api/admin/doctor-assignments')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ doctorId: doctor.user.id, patientId: assignedPatient.user.id });
    assert.equal(assignRes.status, 201);

    // Doctor sees only assignedPatient in GET /api/doctor/patients
    const listRes = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${doctor.token}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.patients.length, 1);
    assert.equal(listRes.body.data.patients[0].id, assignedPatient.user.id);

    // Doctor accesses daily, MTD, and monthly reports for assignedPatient
    const docDaily = await request(app)
      .get(`/api/doctor/patients/${assignedPatient.user.id}/reports/daily?date=2026-10-15`)
      .set('Authorization', `Bearer ${doctor.token}`);
    assert.equal(docDaily.status, 200);
    assert.equal(docDaily.body.data.report.totalReadings, 1);
    assert.equal(docDaily.body.data.report.average, 150);

    const docMtd = await request(app)
      .get(`/api/doctor/patients/${assignedPatient.user.id}/reports/month-to-date?date=2026-10-15`)
      .set('Authorization', `Bearer ${doctor.token}`);
    assert.equal(docMtd.status, 200);
    assert.equal(docMtd.body.data.report.totalReadings, 2);
    assert.equal(docMtd.body.data.report.average, 125);

    const docMonthly = await request(app)
      .get(`/api/doctor/patients/${assignedPatient.user.id}/reports/monthly?date=2026-10-15`)
      .set('Authorization', `Bearer ${doctor.token}`);
    assert.equal(docMonthly.status, 200);
    assert.equal(docMonthly.body.data.report.totalReadings, 1);
    assert.equal(docMonthly.body.data.report.highest, 110);

    // Doctor cannot access unassigned patient reports -> 403
    for (const reportType of ['daily', 'month-to-date', 'monthly']) {
      const denied = await request(app)
        .get(`/api/doctor/patients/${unassignedPatient.user.id}/reports/${reportType}?date=2026-10-15`)
        .set('Authorization', `Bearer ${doctor.token}`);
      assert.equal(denied.status, 403);
    }

    // Doctor cannot modify patient readings -> 403
    const docModifyReading = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${doctor.token}`)
      .send({ date: '2026-10-15', timeSlot: 'MORNING', value: 120 });
    assert.equal(docModifyReading.status, 403);

    // Patient cannot access doctor endpoints -> 403
    const patDoctorPatients = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${assignedPatient.token}`);
    assert.equal(patDoctorPatients.status, 403);

    const patDoctorReport = await request(app)
      .get(`/api/doctor/patients/${assignedPatient.user.id}/reports/daily?date=2026-10-15`)
      .set('Authorization', `Bearer ${assignedPatient.token}`);
    assert.equal(patDoctorReport.status, 403);

    // Doctor cannot access patient-only /api/reports/* -> 403
    const docOnPatientRoute = await request(app)
      .get('/api/reports/daily?date=2026-10-15')
      .set('Authorization', `Bearer ${doctor.token}`);
    assert.equal(docOnPatientRoute.status, 403);
  });
});
