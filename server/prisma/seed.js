import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const SALT_ROUNDS = 12;

const toUtcDate = (dateStr) => new Date(`${dateStr}T00:00:00.000Z`);

const getDemoDates = () => {
  const now = new Date();
  const year = now.getUTCFullYear();
  const monthIndex = now.getUTCMonth();
  const todayDay = now.getUTCDate();

  const fmt = (d) => d.toISOString().slice(0, 10);
  const today = fmt(new Date(Date.UTC(year, monthIndex, todayDay)));

  // Earlier dates inside the current month for Month-to-date & Chart
  const dayInMonth = (offset) =>
    fmt(new Date(Date.UTC(year, monthIndex, Math.max(1, todayDay - offset))));

  // Previous calendar month dates for Previous Month report
  const prevYear = monthIndex === 0 ? year - 1 : year;
  const prevMonth = monthIndex === 0 ? 11 : monthIndex - 1;
  const prevEarly = fmt(new Date(Date.UTC(prevYear, prevMonth, 5)));
  const prevMid = fmt(new Date(Date.UTC(prevYear, prevMonth, 15)));
  const prevLate = fmt(new Date(Date.UTC(prevYear, prevMonth, 24)));

  return {
    today,
    mtdDates: [...new Set([dayInMonth(1), dayInMonth(3), dayInMonth(6)])].filter(
      (d) => d < today
    ),
    prevMonthDates: [prevEarly, prevMid, prevLate],
  };
};

async function upsertUser({ name, email, password, role }) {
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  return prisma.user.upsert({
    where: { email: email.trim().toLowerCase() },
    update: {
      name,
      password: hashedPassword,
      role,
    },
    create: {
      name,
      email: email.trim().toLowerCase(),
      password: hashedPassword,
      role,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });
}

async function upsertReading(userId, dateStr, timeSlot, value) {
  const date = toUtcDate(dateStr);
  return prisma.reading.upsert({
    where: {
      userId_date_timeSlot: {
        userId,
        date,
        timeSlot,
      },
    },
    update: { value },
    create: {
      userId,
      date,
      timeSlot,
      value,
    },
  });
}

async function main() {
  const accounts = [
    {
      key: 'SEED_ADMIN',
      name: process.env.SEED_ADMIN_NAME?.trim() || 'Sweety Admin',
      email: process.env.SEED_ADMIN_EMAIL,
      password: process.env.SEED_ADMIN_PASSWORD,
      role: 'ADMIN',
    },
    {
      key: 'SEED_DOCTOR',
      name: process.env.SEED_DOCTOR_NAME?.trim() || 'Dr. Sarah Jenkins',
      email: process.env.SEED_DOCTOR_EMAIL,
      password: process.env.SEED_DOCTOR_PASSWORD,
      role: 'DOCTOR',
    },
    {
      key: 'SEED_PATIENT1',
      name: process.env.SEED_PATIENT1_NAME?.trim() || 'Alex Rivera',
      email: process.env.SEED_PATIENT1_EMAIL,
      password: process.env.SEED_PATIENT1_PASSWORD,
      role: 'PATIENT',
    },
    {
      key: 'SEED_PATIENT2',
      name: process.env.SEED_PATIENT2_NAME?.trim() || 'Maya Lin',
      email: process.env.SEED_PATIENT2_EMAIL,
      password: process.env.SEED_PATIENT2_PASSWORD,
      role: 'PATIENT',
    },
  ];

  for (const acc of accounts) {
    if (!acc.email || !acc.password) {
      throw new Error(
        `${acc.key}_EMAIL and ${acc.key}_PASSWORD must be set in .env before seeding.`
      );
    }
  }

  const [admin, doctor, patient1, patient2] = await Promise.all(
    accounts.map((acc) => upsertUser(acc))
  );

  // Assign Patient 1 to Doctor (keep Patient 2 unassigned for RBAC verification)
  await prisma.doctorPatient.upsert({
    where: {
      doctorId_patientId: {
        doctorId: doctor.id,
        patientId: patient1.id,
      },
    },
    update: {},
    create: {
      doctorId: doctor.id,
      patientId: patient1.id,
    },
  });

  const { today, mtdDates, prevMonthDates } = getDemoDates();

  // Patient 1 sample readings across multiple dates and all four slots
  const patient1Schedule = [
    { date: today, slots: [['MORNING', 98], ['AFTER_BREAKFAST', 134], ['AFTER_LUNCH', 142], ['AFTER_DINNER', 128]] },
    ...mtdDates.map((d, idx) => ({
      date: d,
      slots: [
        ['MORNING', 92 + idx * 4],
        ['AFTER_BREAKFAST', 126 + idx * 5],
        ['AFTER_LUNCH', 138 + idx * 3],
        ['AFTER_DINNER', 122 + idx * 4],
      ],
    })),
    ...prevMonthDates.map((d, idx) => ({
      date: d,
      slots: [
        ['MORNING', 95 + idx * 3],
        ['AFTER_BREAKFAST', 130 + idx * 4],
        ['AFTER_LUNCH', 148 - idx * 2],
        ['AFTER_DINNER', 125 + idx * 5],
      ],
    })),
  ];

  // Patient 2 sample readings across multiple dates and all four slots
  const patient2Schedule = [
    { date: today, slots: [['MORNING', 112], ['AFTER_BREAKFAST', 165], ['AFTER_LUNCH', 178], ['AFTER_DINNER', 154]] },
    ...mtdDates.slice(0, 2).map((d, idx) => ({
      date: d,
      slots: [
        ['MORNING', 108 + idx * 3],
        ['AFTER_LUNCH', 172 - idx * 4],
        ['AFTER_DINNER', 149 + idx * 6],
      ],
    })),
    {
      date: prevMonthDates[1],
      slots: [
        ['MORNING', 105],
        ['AFTER_BREAKFAST', 158],
        ['AFTER_LUNCH', 169],
        ['AFTER_DINNER', 144],
      ],
    },
  ];

  const readingWrites = [];
  for (const entry of patient1Schedule) {
    for (const [slot, value] of entry.slots) {
      readingWrites.push(upsertReading(patient1.id, entry.date, slot, value));
    }
  }
  for (const entry of patient2Schedule) {
    for (const [slot, value] of entry.slots) {
      readingWrites.push(upsertReading(patient2.id, entry.date, slot, value));
    }
  }

  await Promise.all(readingWrites);

  console.log(`Seeded accounts:`);
  console.log(`  ADMIN:     ${admin.email}`);
  console.log(`  DOCTOR:    ${doctor.email}`);
  console.log(`  PATIENT 1: ${patient1.email} (assigned to ${doctor.email})`);
  console.log(`  PATIENT 2: ${patient2.email} (unassigned)`);
  console.log(`Seeded ${readingWrites.length} sample glucose readings across multiple dates & all 4 slots.`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
