const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates doctor account creation payload (name, email, password).
 * Only DOCTOR accounts may be provisioned via this endpoint; patients use /api/auth/register.
 */
export const validateAdminCreateUser = (body = {}) => {
  const errors = [];

  if (typeof body.name !== 'string' || body.name.trim().length < 2) {
    errors.push({ field: 'name', message: 'Name must be at least 2 characters long' });
  }

  if (typeof body.email !== 'string' || !EMAIL_REGEX.test(body.email.trim())) {
    errors.push({ field: 'email', message: 'Please provide a valid email address' });
  }

  if (typeof body.password !== 'string' || body.password.length < 6) {
    errors.push({ field: 'password', message: 'Password must be at least 6 characters long' });
  }

  if (body.role !== undefined && body.role !== 'DOCTOR') {
    errors.push({
      field: 'role',
      message: 'Only DOCTOR accounts can be created here. Patients must register via sign-up.',
    });
  }

  return errors;
};

/**
 * Validates doctor-patient assignment payload.
 */
export const validateDoctorAssignment = (body = {}) => {
  const errors = [];

  if (typeof body.doctorId !== 'string' || !UUID_REGEX.test(body.doctorId.trim())) {
    errors.push({ field: 'doctorId', message: 'Valid doctorId UUID is required' });
  }

  if (typeof body.patientId !== 'string' || !UUID_REGEX.test(body.patientId.trim())) {
    errors.push({ field: 'patientId', message: 'Valid patientId UUID is required' });
  }

  if (
    typeof body.doctorId === 'string' &&
    typeof body.patientId === 'string' &&
    body.doctorId.trim() === body.patientId.trim()
  ) {
    errors.push({ field: 'patientId', message: 'Doctor and patient must be different users' });
  }

  return errors;
};
