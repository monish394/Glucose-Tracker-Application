import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../app.js';
import prisma, { disconnectDatabase } from '../config/prisma.js';

const TEST_DOMAIN = 'readings-test.sweety.local';
let seq = 0;
const testEmail = (prefix) => `${prefix}.${Date.now()}.${++seq}@${TEST_DOMAIN}`;

const utcDateOffset = (daysOffset = 0) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysOffset);
  return d.toISOString().slice(0, 10);
};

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

describe('Glucose Reading CRUD, Validation, Security & Pagination', () => {
  beforeAll(async () => {
    await cleanupTestUsers();
  });

  afterAll(async () => {
    await cleanupTestUsers();
    await disconnectDatabase();
  });

  it('enforces all 5 validation rules (required, range 40-600, duplicate slot, max 4/day, future date)', async () => {
    const { token } = await createUserAndLogin({ name: 'Validation Patient' });
    const today = utcDateOffset(0);
    const tomorrow = utcDateOffset(1);

    // Missing value
    const missingVal = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, timeSlot: 'MORNING' });
    expect(missingVal.status).toBe(400);
    expect(missingVal.body.message).toBe('Please enter a glucose value.');

    // Invalid glucose values
    for (const badValue of [39, 601, 120.5, 'abc']) {
      const badRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: today, timeSlot: 'MORNING', value: badValue });
      expect(badRes.status).toBe(400);
      expect(badRes.body.message).toBe('Value must be between 40 and 600 mg/dl.');
    }

    // Future date
    const futureRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: tomorrow, timeSlot: 'MORNING', value: 110 });
    expect(futureRes.status).toBe(400);
    expect(futureRes.body.message).toBe('Date cannot be in the future.');

    // Duplicate time slot
    const firstLunch = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, timeSlot: 'AFTER_LUNCH', value: 145 });
    expect(firstLunch.status).toBe(201);

    const dupLunch = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, timeSlot: 'AFTER_LUNCH', value: 150 });
    expect(dupLunch.status).toBe(409);
    expect(dupLunch.body.message).toBe('You already have an After lunch reading for this date.');

    // Maximum four readings per day
    for (const [slot, val] of [
      ['MORNING', 40],
      ['AFTER_BREAKFAST', 135],
      ['AFTER_DINNER', 600],
    ]) {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: today, timeSlot: slot, value: val });
      expect(res.status).toBe(201);
    }

    const fifthReading = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, timeSlot: 'MORNING', value: 105 });
    expect(fifthReading.status).toBe(400);
    expect(fifthReading.body.message).toBe('You can add only 4 readings per day.');
  });

  it('supports create, get, update, and delete reading operations', async () => {
    const { user, token } = await createUserAndLogin({ name: 'CRUD Patient' });
    const day1 = utcDateOffset(-1);
    const day2 = utcDateOffset(-2);

    const createRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: day1, timeSlot: 'MORNING', value: 98 });
    expect(createRes.status).toBe(201);
    const created = createRes.body.data.reading;
    expect(created.userId).toBe(user.id);
    expect(created.value).toBe(98);

    const listRes = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.readings).toHaveLength(1);

    const getOneRes = await request(app)
      .get(`/api/readings/${created.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(getOneRes.status).toBe(200);
    expect(getOneRes.body.data.reading.id).toBe(created.id);

    const updateRes = await request(app)
      .put(`/api/readings/${created.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ date: day2, timeSlot: 'AFTER_BREAKFAST', value: 132 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.reading.value).toBe(132);
    expect(updateRes.body.data.reading.timeSlot).toBe('AFTER_BREAKFAST');
    expect(updateRes.body.data.reading.date.slice(0, 10)).toBe(day2);

    const deleteRes = await request(app)
      .delete(`/api/readings/${created.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteRes.status).toBe(200);

    const afterDeleteRes = await request(app)
      .get(`/api/readings/${created.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(afterDeleteRes.status).toBe(404);
  });

  it('prevents accessing or modifying another patient reading and restricts non-PATIENT roles', async () => {
    const patientA = await createUserAndLogin({ name: 'Patient A', role: 'PATIENT' });
    const patientB = await createUserAndLogin({ name: 'Patient B', role: 'PATIENT' });
    const doctor = await createUserAndLogin({ name: 'Doctor User', role: 'DOCTOR' });
    const admin = await createUserAndLogin({ name: 'Admin User', role: 'ADMIN' });
    const today = utcDateOffset(0);

    const createRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${patientA.token}`)
      .send({ date: today, timeSlot: 'MORNING', value: 102 });
    expect(createRes.status).toBe(201);
    const readingId = createRes.body.data.reading.id;

    // Unauthenticated
    const unauthRes = await request(app).get('/api/readings');
    expect(unauthRes.status).toBe(401);

    // DOCTOR & ADMIN denied
    for (const actor of [doctor, admin]) {
      const listRes = await request(app)
        .get('/api/readings')
        .set('Authorization', `Bearer ${actor.token}`);
      expect(listRes.status).toBe(403);

      const postRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${actor.token}`)
        .send({ date: today, timeSlot: 'AFTER_LUNCH', value: 120 });
      expect(postRes.status).toBe(403);
    }

    // Cross-patient isolation
    const bGet = await request(app)
      .get(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${patientB.token}`);
    expect(bGet.status).toBe(403);

    const bPut = await request(app)
      .put(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${patientB.token}`)
      .send({ value: 200 });
    expect(bPut.status).toBe(403);

    const bDelete = await request(app)
      .delete(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${patientB.token}`);
    expect(bDelete.status).toBe(403);
  });

  it('supports default pagination, custom page & limit, totalPages/totalRecords, and invalid query rejection', async () => {
    const patient1 = await createUserAndLogin({ name: 'Paged Patient 1' });
    const patient2 = await createUserAndLogin({ name: 'Paged Patient 2' });

    const fixtures = [
      { date: utcDateOffset(-2), timeSlot: 'MORNING', value: 90 },
      { date: utcDateOffset(-2), timeSlot: 'AFTER_LUNCH', value: 120 },
      { date: utcDateOffset(-1), timeSlot: 'MORNING', value: 95 },
      { date: utcDateOffset(0), timeSlot: 'MORNING', value: 100 },
      { date: utcDateOffset(0), timeSlot: 'AFTER_DINNER', value: 140 },
    ];

    for (const item of fixtures) {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${patient1.token}`)
        .send(item);
      expect(res.status).toBe(201);
    }

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${patient2.token}`)
      .send({ date: utcDateOffset(0), timeSlot: 'MORNING', value: 115 });

    // Default pagination
    const defaultRes = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${patient1.token}`);
    expect(defaultRes.status).toBe(200);
    expect(defaultRes.body.data.currentPage).toBe(1);
    expect(defaultRes.body.data.limit).toBe(20);
    expect(defaultRes.body.data.totalRecords).toBe(5);
    expect(defaultRes.body.data.totalPages).toBe(1);
    expect(defaultRes.body.data.readings).toHaveLength(5);

    // Custom page & limit
    const page2Res = await request(app)
      .get('/api/readings?page=2&limit=2')
      .set('Authorization', `Bearer ${patient1.token}`);
    expect(page2Res.status).toBe(200);
    expect(page2Res.body.data.currentPage).toBe(2);
    expect(page2Res.body.data.limit).toBe(2);
    expect(page2Res.body.data.totalRecords).toBe(5);
    expect(page2Res.body.data.totalPages).toBe(3);
    expect(page2Res.body.data.readings).toHaveLength(2);
    expect(page2Res.body.data.readings[0].value).toBe(95);
    expect(page2Res.body.data.readings[1].value).toBe(120);

    // Invalid page & limit
    for (const qs of ['page=0', 'page=-1', 'page=abc', 'limit=0', 'limit=101']) {
      const invalidPage = await request(app)
        .get(`/api/readings?${qs}`)
        .set('Authorization', `Bearer ${patient1.token}`);
      expect(invalidPage.status).toBe(400);
    }
  });
});
