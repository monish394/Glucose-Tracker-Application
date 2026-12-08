const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Validates admin doctor-patient assignment payload.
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
