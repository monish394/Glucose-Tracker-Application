import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../app.js';
import prisma, { disconnectDatabase } from '../config/prisma.js';
import env from '../config/env.js';

const TEST_DOMAIN = 'auth-test.sweety.local';
const testEmail = (prefix) => `${prefix}.${Date.now()}@${TEST_DOMAIN}`;

const cleanupTestUsers = async () => {
  await prisma.user.deleteMany({
    where: {
      email: {
        endsWith: `@${TEST_DOMAIN}`,
      },
    },
  });
};

describe('Authentication, RBAC & Doctor Assignment API', () => {
  before(async () => {
    await cleanupTestUsers();
  });

  after(async () => {
    await cleanupTestUsers();
    await disconnectDatabase();
  });

  it('registers a new user with PATIENT role regardless of supplied role and hides password hash', async () => {
    const email = testEmail('patient-reg');

    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice Patient',
        email,
        password: 'Password123!',
        role: 'ADMIN', // Attempted privilege escalation must be ignored
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, email);
    assert.equal(res.body.data.user.role, 'PATIENT');
    assert.equal(res.body.data.user.password, undefined);

    const setCookie = res.headers['set-cookie']?.join(';') || '';
    assert.match(setCookie, new RegExp(`${env.cookieName}=`));
    assert.match(setCookie, /HttpOnly/i);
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

  it('logs in with valid credentials, sets HttpOnly cookie, and retrieves /api/auth/me', async () => {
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

    const cookies = loginRes.headers['set-cookie'];
    assert.ok(Array.isArray(cookies) && cookies.length > 0);
    assert.match(cookies.join(';'), /HttpOnly/i);

    const meRes = await request(app).get('/api/auth/me').set('Cookie', cookies);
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

  it('rejects /api/auth/me when token is missing (401)', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('rejects /api/auth/me when token is invalid (401)', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`${env.cookieName}=invalid.jwt.token`]);

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('enforces PATIENT role restrictions, ADMIN-only assignments, and doctor-patient isolation', async () => {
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

    const adminLogin = await request(app).post('/api/auth/login').send({ email: admin.email, password });
    const doctorLogin = await request(app).post('/api/auth/login').send({ email: doctor.email, password });
    const patientLogin = await request(app).post('/api/auth/login').send({ email: assignedPatient.email, password });

    const adminCookies = adminLogin.headers['set-cookie'];
    const doctorCookies = doctorLogin.headers['set-cookie'];
    const patientCookies = patientLogin.headers['set-cookie'];

    // Unauthenticated admin assignment attempt -> 401
    const unauthAssign = await request(app)
      .post('/api/admin/doctor-assignments')
      .send({ doctorId: doctor.id, patientId: assignedPatient.id });
    assert.equal(unauthAssign.status, 401);

    // PATIENT attempting admin assignment -> 403
    const patientAssign = await request(app)
      .post('/api/admin/doctor-assignments')
      .set('Cookie', patientCookies)
      .send({ doctorId: doctor.id, patientId: assignedPatient.id });
    assert.equal(patientAssign.status, 403);

    // DOCTOR attempting admin assignment -> 403
    const doctorAssign = await request(app)
      .post('/api/admin/doctor-assignments')
      .set('Cookie', doctorCookies)
      .send({ doctorId: doctor.id, patientId: assignedPatient.id });
    assert.equal(doctorAssign.status, 403);

    // PATIENT attempting doctor route -> 403
    const patientDoctorRoute = await request(app)
      .get('/api/doctor/patients')
      .set('Cookie', patientCookies);
    assert.equal(patientDoctorRoute.status, 403);

    // ADMIN successfully assigns patient to doctor -> 201
    const adminAssign = await request(app)
      .post('/api/admin/doctor-assignments')
      .set('Cookie', adminCookies)
      .send({ doctorId: doctor.id, patientId: assignedPatient.id });
    assert.equal(adminAssign.status, 201);
    const assignmentId = adminAssign.body.data.assignment.id;

    // DOCTOR can view assigned patient -> 200
    const doctorAssignedRes = await request(app)
      .get(`/api/doctor/patients/${assignedPatient.id}`)
      .set('Cookie', doctorCookies);
    assert.equal(doctorAssignedRes.status, 200);
    assert.equal(doctorAssignedRes.body.data.patient.id, assignedPatient.id);

    // DOCTOR cannot access unassigned patient -> 403
    const doctorUnassignedRes = await request(app)
      .get(`/api/doctor/patients/${unassignedPatient.id}`)
      .set('Cookie', doctorCookies);
    assert.equal(doctorUnassignedRes.status, 403);

    // Non-ADMIN cannot remove assignment -> 403
    const doctorDeleteRes = await request(app)
      .delete(`/api/admin/doctor-assignments/${assignmentId}`)
      .set('Cookie', doctorCookies);
    assert.equal(doctorDeleteRes.status, 403);

    // ADMIN can remove assignment -> 200
    const adminDeleteRes = await request(app)
      .delete(`/api/admin/doctor-assignments/${assignmentId}`)
      .set('Cookie', adminCookies);
    assert.equal(adminDeleteRes.status, 200);

    // Logout clears cookie -> 200
    const logoutRes = await request(app).post('/api/auth/logout').set('Cookie', patientCookies);
    assert.equal(logoutRes.status, 200);
  });
});
