import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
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
  assert.equal(loginRes.status, 200);

  return {
    user,
    token: loginRes.body.data.token,
  };
};

describe('Glucose Reading CRUD, Validation, Security & Pagination', () => {
  before(async () => {
    await cleanupTestUsers();
  });

  after(async () => {
    await cleanupTestUsers();
    await disconnectDatabase();
  });

  it('validates all 5 reading rules with exact error messages', async () => {
    const { token } = await createUserAndLogin({ name: 'Validation Patient' });
    const today = utcDateOffset(0);
    const tomorrow = utcDateOffset(1);

    // 1. Value is required
    const missingVal = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, timeSlot: 'MORNING' });
    assert.equal(missingVal.status, 400);
    assert.equal(missingVal.body.message, 'Please enter a glucose value.');

    // 2. Value must be a whole number between 40 and 600
    for (const badValue of [39, 601, 120.5, 'abc']) {
      const badRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: today, timeSlot: 'MORNING', value: badValue });
      assert.equal(badRes.status, 400);
      assert.equal(badRes.body.message, 'Value must be between 40 and 600 mg/dl.');
    }

    // 5. Date cannot be in the future
    const futureRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: tomorrow, timeSlot: 'MORNING', value: 110 });
    assert.equal(futureRes.status, 400);
    assert.equal(futureRes.body.message, 'Date cannot be in the future.');

    // 3. Only one reading per slot per day
    const firstLunch = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, timeSlot: 'AFTER_LUNCH', value: 145 });
    assert.equal(firstLunch.status, 201);

    const dupLunch = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, timeSlot: 'AFTER_LUNCH', value: 150 });
    assert.equal(dupLunch.status, 409);
    assert.equal(
      dupLunch.body.message,
      'You already have an After lunch reading for this date.'
    );

    // 4. Maximum four readings per day (fill remaining 3 slots, then try 5th)
    for (const [slot, val] of [
      ['MORNING', 40],
      ['AFTER_BREAKFAST', 135],
      ['AFTER_DINNER', 600],
    ]) {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: today, timeSlot: slot, value: val });
      assert.equal(res.status, 201);
    }

    const fifthReading = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, timeSlot: 'MORNING', value: 105 });
    assert.equal(fifthReading.status, 400);
    assert.equal(fifthReading.body.message, 'You can add only 4 readings per day.');
  });

  it('supports full CRUD operations for the owning patient', async () => {
    const { user, token } = await createUserAndLogin({ name: 'CRUD Patient' });
    const day1 = utcDateOffset(-1);
    const day2 = utcDateOffset(-2);

    // Create
    const createRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: day1, timeSlot: 'MORNING', value: 98 });
    assert.equal(createRes.status, 201);
    const created = createRes.body.data.reading;
    assert.equal(created.userId, user.id);
    assert.equal(created.timeSlot, 'MORNING');
    assert.equal(created.value, 98);
    assert.equal(created.date.slice(0, 10), day1);

    // Read by ID
    const getOneRes = await request(app)
      .get(`/api/readings/${created.id}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(getOneRes.status, 200);
    assert.equal(getOneRes.body.data.reading.id, created.id);

    // Update
    const updateRes = await request(app)
      .put(`/api/readings/${created.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ date: day2, timeSlot: 'AFTER_BREAKFAST', value: 132 });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.reading.value, 132);
    assert.equal(updateRes.body.data.reading.timeSlot, 'AFTER_BREAKFAST');
    assert.equal(updateRes.body.data.reading.date.slice(0, 10), day2);

    // Delete
    const deleteRes = await request(app)
      .delete(`/api/readings/${created.id}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(deleteRes.status, 200);

    // Verify deleted
    const afterDeleteRes = await request(app)
      .get(`/api/readings/${created.id}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(afterDeleteRes.status, 404);
  });

  it('blocks unauthenticated, DOCTOR, ADMIN, and cross-patient reading access', async () => {
    const patientA = await createUserAndLogin({ name: 'Patient A', role: 'PATIENT' });
    const patientB = await createUserAndLogin({ name: 'Patient B', role: 'PATIENT' });
    const doctor = await createUserAndLogin({ name: 'Doctor User', role: 'DOCTOR' });
    const admin = await createUserAndLogin({ name: 'Admin User', role: 'ADMIN' });
    const today = utcDateOffset(0);

    const createRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${patientA.token}`)
      .send({ date: today, timeSlot: 'MORNING', value: 102 });
    assert.equal(createRes.status, 201);
    const readingId = createRes.body.data.reading.id;

    // Unauthenticated -> 401
    const unauthRes = await request(app).get('/api/readings');
    assert.equal(unauthRes.status, 401);

    // DOCTOR & ADMIN cannot access patient reading CRUD -> 403
    for (const actor of [doctor, admin]) {
      const listRes = await request(app)
        .get('/api/readings')
        .set('Authorization', `Bearer ${actor.token}`);
      assert.equal(listRes.status, 403);

      const postRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${actor.token}`)
        .send({ date: today, timeSlot: 'AFTER_LUNCH', value: 120 });
      assert.equal(postRes.status, 403);
    }

    // Patient B cannot read, update, or delete Patient A's reading by ID -> 403
    const bGet = await request(app)
      .get(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${patientB.token}`);
    assert.equal(bGet.status, 403);

    const bPut = await request(app)
      .put(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${patientB.token}`)
      .send({ value: 200 });
    assert.equal(bPut.status, 403);

    const bDelete = await request(app)
      .delete(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${patientB.token}`);
    assert.equal(bDelete.status, 403);
  });

  it('paginates, filters by patient, sorts desc by date & createdAt, and validates pagination inputs', async () => {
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
      assert.equal(res.status, 201);
    }

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${patient2.token}`)
      .send({ date: utcDateOffset(0), timeSlot: 'MORNING', value: 115 });

    // Default pagination (page=1, limit=20)
    const defaultRes = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${patient1.token}`);
    assert.equal(defaultRes.status, 200);
    assert.equal(defaultRes.body.data.currentPage, 1);
    assert.equal(defaultRes.body.data.limit, 20);
    assert.equal(defaultRes.body.data.totalRecords, 5);
    assert.equal(defaultRes.body.data.totalPages, 1);
    assert.equal(defaultRes.body.data.readings.length, 5);

    // Verify sorting: date desc, createdAt desc
    assert.equal(defaultRes.body.data.readings[0].date.slice(0, 10), utcDateOffset(0));
    assert.equal(defaultRes.body.data.readings[0].timeSlot, 'AFTER_DINNER');
    assert.equal(defaultRes.body.data.readings[4].date.slice(0, 10), utcDateOffset(-2));
    assert.equal(defaultRes.body.data.readings[4].timeSlot, 'MORNING');

    // Explicit page=2&limit=2
    const page2Res = await request(app)
      .get('/api/readings?page=2&limit=2')
      .set('Authorization', `Bearer ${patient1.token}`);
    assert.equal(page2Res.status, 200);
    assert.equal(page2Res.body.data.currentPage, 2);
    assert.equal(page2Res.body.data.limit, 2);
    assert.equal(page2Res.body.data.totalRecords, 5);
    assert.equal(page2Res.body.data.totalPages, 3);
    assert.equal(page2Res.body.data.readings.length, 2);
    assert.equal(page2Res.body.data.readings[0].value, 95);
    assert.equal(page2Res.body.data.readings[1].value, 120);

    // Invalid pagination inputs -> 400
    for (const qs of ['page=0', 'page=-1', 'page=abc', 'limit=0', 'limit=101']) {
      const invalidPage = await request(app)
        .get(`/api/readings?${qs}`)
        .set('Authorization', `Bearer ${patient1.token}`);
      assert.equal(invalidPage.status, 400);
    }
  });
});
