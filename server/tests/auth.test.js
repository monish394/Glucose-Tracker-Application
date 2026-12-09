import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../app.js';
import prisma, { disconnectDatabase } from '../config/prisma.js';

const TEST_DOMAIN = 'auth-test.sweety.local';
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

describe('Authentication, RBAC, Admin Doctor Provisioning & Doctor Clinical Access (Bearer JWT)', () => {
  before(async () => {
    await cleanupTestUsers();
  });

  after(async () => {
    await cleanupTestUsers();
    await disconnectDatabase();
  });

  it('registers a new user with PATIENT role regardless of supplied role, hides password hash, and sets no cookie', async () => {
    const email = testEmail('patient-reg');

    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice Patient',
        email,
        password: 'Password123!',
        role: 'ADMIN',
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, email);
    assert.equal(res.body.data.user.role, 'PATIENT');
    assert.equal(res.body.data.user.password, undefined);
    assert.equal(res.headers['set-cookie'], undefined);
  });

  it('rejects duplicate email registration with 409', async () => {
    const email = testEmail('duplicate');

    const first = await request(app).post('/api/auth/register').send({
      name: 'First User',
      email,
      password: 'Password123!',
    });
    assert.equal(first.status, 201);

    const second = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: email.toUpperCase(),
      password: 'Password123!',
    });
    assert.equal(second.status, 409);
    assert.equal(second.body.success, false);
  });

  it('logs in with valid credentials, returns JWT token (no cookie), and retrieves /api/auth/me', async () => {
    const email = testEmail('login-ok');
    const password = 'Password123!';

    await request(app).post('/api/auth/register').send({
      name: 'Bob Patient',
      email,
      password,
    });

    const loginRes = await request(app).post('/api/auth/login').send({ email, password });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.success, true);
    assert.equal(loginRes.body.data.user.email, email);
    assert.equal(loginRes.body.data.user.password, undefined);
    assert.equal(loginRes.headers['set-cookie'], undefined);

    const token = loginRes.body.data.token;
    assert.equal(typeof token, 'string');
    assert.ok(token.length > 20);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, email);
    assert.equal(meRes.body.data.user.role, 'PATIENT');
    assert.equal(meRes.body.data.user.password, undefined);
  });

  it('rejects login with invalid password with 401', async () => {
    const email = testEmail('bad-pass');
    await request(app).post('/api/auth/register').send({
      name: 'Charlie Patient',
      email,
      password: 'CorrectPassword123!',
    });

    const res = await request(app).post('/api/auth/login').send({
      email,
      password: 'WrongPassword!',
    });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('rejects /api/auth/me when Bearer token is missing (401)', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('rejects /api/auth/me when Bearer token is invalid (401)', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('enforces ADMIN-only doctor creation/assignments and DOCTOR read-only access to assigned patient readings', async () => {
    const password = 'Password123!';
    const hashedPassword = await bcrypt.hash(password, 10);

    const [admin, doctor, assignedPatient, unassignedPatient] = await Promise.all([
      prisma.user.create({
        data: { name: 'Admin User', email: testEmail('admin'), password: hashedPassword, role: 'ADMIN' },
      }),
      prisma.user.create({
        data: { name: 'Doctor User', email: testEmail('doctor'), password: hashedPassword, role: 'DOCTOR' },
      }),
      prisma.user.create({
        data: { name: 'Patient One', email: testEmail('patient1'), password: hashedPassword, role: 'PATIENT' },
      }),
      prisma.user.create({
        data: { name: 'Patient Two', email: testEmail('patient2'), password: hashedPassword, role: 'PATIENT' },
      }),
    ]);

    const today = new Date().toISOString().slice(0, 10);

    const adminLogin = await request(app).post('/api/auth/login').send({ email: admin.email, password });
    const doctorLogin = await request(app).post('/api/auth/login').send({ email: doctor.email, password });
    const patientLogin = await request(app).post('/api/auth/login').send({ email: assignedPatient.email, password });

    const adminToken = adminLogin.body.data.token;
    const doctorToken = doctorLogin.body.data.token;
    const patientToken = patientLogin.body.data.token;

    // Patient logs a reading
    const createReadingRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ date: today, timeSlot: 'MORNING', value: 108 });
    assert.equal(createReadingRes.status, 201);

    // Unauthenticated admin assignment attempt -> 401
    const unauthAssign = await request(app)
      .post('/api/admin/doctor-assignments')
      .send({ doctorId: doctor.id, patientId: assignedPatient.id });
    assert.equal(unauthAssign.status, 401);

    // PATIENT and DOCTOR cannot access ADMIN routes -> 403
    for (const nonAdminToken of [patientToken, doctorToken]) {
      const assignForbidden = await request(app)
        .post('/api/admin/doctor-assignments')
        .set('Authorization', `Bearer ${nonAdminToken}`)
        .send({ doctorId: doctor.id, patientId: assignedPatient.id });
      assert.equal(assignForbidden.status, 403);

      const createDocForbidden = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${nonAdminToken}`)
        .send({ name: 'Blocked', email: testEmail('blocked'), password });
      assert.equal(createDocForbidden.status, 403);
    }

    // PATIENT cannot access doctor routes -> 403
    const patientDoctorRoute = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(patientDoctorRoute.status, 403);

    // ADMIN can create DOCTOR accounts only -> 400 if role=PATIENT, 201 for DOCTOR
    const adminRejectPatient = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Not Allowed',
        email: testEmail('rej-pat'),
        password,
        role: 'PATIENT',
      });
    assert.equal(adminRejectPatient.status, 400);

    const adminCreateDoctor = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Created',
        email: testEmail('created-doc'),
        password,
      });
    assert.equal(adminCreateDoctor.status, 201);
    assert.equal(adminCreateDoctor.body.data.user.role, 'DOCTOR');
    assert.equal(adminCreateDoctor.body.data.user.password, undefined);

    // ADMIN assigns patient to doctor -> 201
    const adminAssign = await request(app)
      .post('/api/admin/doctor-assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ doctorId: doctor.id, patientId: assignedPatient.id });
    assert.equal(adminAssign.status, 201);
    const assignmentId = adminAssign.body.data.assignment.id;

    // DOCTOR can view assigned patient profile AND readings -> 200
    const doctorAssignedRes = await request(app)
      .get(`/api/doctor/patients/${assignedPatient.id}`)
      .set('Authorization', `Bearer ${doctorToken}`);
    assert.equal(doctorAssignedRes.status, 200);
    assert.equal(doctorAssignedRes.body.data.patient.id, assignedPatient.id);

    const doctorAssignedReadings = await request(app)
      .get(`/api/doctor/patients/${assignedPatient.id}/readings`)
      .set('Authorization', `Bearer ${doctorToken}`);
    assert.equal(doctorAssignedReadings.status, 200);
    assert.equal(doctorAssignedReadings.body.data.readings.length, 1);
    assert.equal(doctorAssignedReadings.body.data.readings[0].value, 108);

    // DOCTOR cannot access unassigned patient profile or readings -> 403
    const doctorUnassignedRes = await request(app)
      .get(`/api/doctor/patients/${unassignedPatient.id}`)
      .set('Authorization', `Bearer ${doctorToken}`);
    assert.equal(doctorUnassignedRes.status, 403);

    const doctorUnassignedReadings = await request(app)
      .get(`/api/doctor/patients/${unassignedPatient.id}/readings`)
      .set('Authorization', `Bearer ${doctorToken}`);
    assert.equal(doctorUnassignedReadings.status, 403);

    // ADMIN can remove assignment -> 200
    const adminDeleteRes = await request(app)
      .delete(`/api/admin/doctor-assignments/${assignmentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminDeleteRes.status, 200);

    // Logout acknowledgement -> 200
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(logoutRes.status, 200);
  });
});
