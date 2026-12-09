import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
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

describe('Authentication, RBAC & Admin Assignment API', () => {
  beforeAll(async () => {
    await cleanupTestUsers();
  });

  afterAll(async () => {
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
        role: 'ADMIN',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(email);
    expect(res.body.data.user.role).toBe('PATIENT');
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('rejects duplicate email registration with 409', async () => {
    const email = testEmail('duplicate');

    const first = await request(app).post('/api/auth/register').send({
      name: 'First User',
      email,
      password: 'Password123!',
    });
    expect(first.status).toBe(201);

    const second = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: email.toUpperCase(),
      password: 'Password123!',
    });
    expect(second.status).toBe(409);
    expect(second.body.success).toBe(false);
  });

  it('logs in with valid credentials, returns JWT token, and retrieves /api/auth/me', async () => {
    const email = testEmail('login-ok');
    const password = 'Password123!';

    await request(app).post('/api/auth/register').send({
      name: 'Bob Patient',
      email,
      password,
    });

    const loginRes = await request(app).post('/api/auth/login').send({ email, password });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.user.email).toBe(email);
    expect(loginRes.body.data.user.password).toBeUndefined();
    expect(loginRes.headers['set-cookie']).toBeUndefined();

    const token = loginRes.body.data.token;
    expect(typeof token).toBe('string');
    expect(token.length).toBeGreaterThan(20);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe(email);
    expect(meRes.body.data.user.role).toBe('PATIENT');
    expect(meRes.body.data.user.password).toBeUndefined();
  });

  it('rejects login with invalid credentials with 401', async () => {
    const email = testEmail('bad-pass');
    await request(app).post('/api/auth/register').send({
      name: 'Charlie Patient',
      email,
      password: 'CorrectPassword123!',
    });

    const wrongPassRes = await request(app).post('/api/auth/login').send({
      email,
      password: 'WrongPassword!',
    });
    expect(wrongPassRes.status).toBe(401);
    expect(wrongPassRes.body.success).toBe(false);

    const unknownEmailRes = await request(app).post('/api/auth/login').send({
      email: testEmail('unknown'),
      password: 'CorrectPassword123!',
    });
    expect(unknownEmailRes.status).toBe(401);
  });

  it('rejects unauthorized access when token is missing or invalid (401)', async () => {
    const missingRes = await request(app).get('/api/auth/me');
    expect(missingRes.status).toBe(401);
    expect(missingRes.body.success).toBe(false);

    const invalidRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(invalidRes.status).toBe(401);
    expect(invalidRes.body.success).toBe(false);
  });

  it('enforces ADMIN-only doctor creation/assignments and blocks unauthorized assignment attempts', async () => {
    const password = 'Password123!';
    const hashedPassword = await bcrypt.hash(password, 10);

    const [admin, doctor, patient] = await Promise.all([
      prisma.user.create({
        data: { name: 'Admin User', email: testEmail('admin'), password: hashedPassword, role: 'ADMIN' },
      }),
      prisma.user.create({
        data: { name: 'Doctor User', email: testEmail('doctor'), password: hashedPassword, role: 'DOCTOR' },
      }),
      prisma.user.create({
        data: { name: 'Patient One', email: testEmail('patient1'), password: hashedPassword, role: 'PATIENT' },
      }),
    ]);

    const adminLogin = await request(app).post('/api/auth/login').send({ email: admin.email, password });
    const doctorLogin = await request(app).post('/api/auth/login').send({ email: doctor.email, password });
    const patientLogin = await request(app).post('/api/auth/login').send({ email: patient.email, password });

    const adminToken = adminLogin.body.data.token;
    const doctorToken = doctorLogin.body.data.token;
    const patientToken = patientLogin.body.data.token;

    // Unauthenticated assignment attempt -> 401
    const unauthAssign = await request(app)
      .post('/api/admin/doctor-assignments')
      .send({ doctorId: doctor.id, patientId: patient.id });
    expect(unauthAssign.status).toBe(401);

    // PATIENT and DOCTOR cannot create assignments -> 403
    for (const nonAdminToken of [patientToken, doctorToken]) {
      const forbiddenAssign = await request(app)
        .post('/api/admin/doctor-assignments')
        .set('Authorization', `Bearer ${nonAdminToken}`)
        .send({ doctorId: doctor.id, patientId: patient.id });
      expect(forbiddenAssign.status).toBe(403);
    }

    // ADMIN creates doctor account -> 201
    const adminCreateDoctor = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Dr. Created', email: testEmail('created-doc'), password });
    expect(adminCreateDoctor.status).toBe(201);
    expect(adminCreateDoctor.body.data.user.role).toBe('DOCTOR');

    // ADMIN assigns doctor to patient -> 201
    const adminAssign = await request(app)
      .post('/api/admin/doctor-assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ doctorId: doctor.id, patientId: patient.id });
    expect(adminAssign.status).toBe(201);
    const assignmentId = adminAssign.body.data.assignment.id;

    // Non-ADMIN cannot remove assignment -> 403
    const doctorDeleteRes = await request(app)
      .delete(`/api/admin/doctor-assignments/${assignmentId}`)
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(doctorDeleteRes.status).toBe(403);

    // ADMIN removes assignment -> 200
    const adminDeleteRes = await request(app)
      .delete(`/api/admin/doctor-assignments/${assignmentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDeleteRes.status).toBe(200);
  });
});
