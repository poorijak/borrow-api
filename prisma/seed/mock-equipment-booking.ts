import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env') });

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const isClean = process.argv.includes('--clean');

  const MOCK_REQUEST_ID = 'mock-test-request-001';
  const MOCK_DETAIL_ID = 'mock-test-detail-001';

  if (isClean) {
    console.log('🧹 Cleaning up mock bookings...');
    await prisma.equipmentBooking.deleteMany({
      where: { detailId: MOCK_DETAIL_ID },
    });
    await prisma.equipmentDetail.deleteMany({
      where: { id: MOCK_DETAIL_ID },
    });
    await prisma.borrowRequest.deleteMany({
      where: { id: MOCK_REQUEST_ID },
    });
    console.log('✅ Mock data cleaned up successfully!');
    return;
  }

  console.log('🌱 Creating Mock Equipment Booking...');

  // 1. ค้นหา CANON EOS R5 (จะจองให้หมด 100%) และ CANON EOS R8 (จองบางส่วน)
  const r5 = await prisma.equipment.findFirst({
    where: { title: 'CANON EOS R5' },
    include: { equipmentTags: true },
  });

  const r8 = await prisma.equipment.findFirst({
    where: { title: 'CANON EOS R8' },
    include: { equipmentTags: true },
  });

  if (!r5 || !r8) {
    console.error('❌ Equipments not found');
    return;
  }

  // 2. เคลียร์ Mock เก่าออกก่อน
  await prisma.equipmentBooking.deleteMany({
    where: { detailId: MOCK_DETAIL_ID },
  });
  await prisma.equipmentDetail.deleteMany({
    where: { id: MOCK_DETAIL_ID },
  });
  await prisma.borrowRequest.deleteMany({
    where: { id: MOCK_REQUEST_ID },
  });

  // 3. กำหนดช่วงวัน
  const bookingDate = new Date('2026-10-01T00:00:00.000Z');
  const returnDate = new Date('2026-10-05T00:00:00.000Z');

  // รายการ Booking ที่จะสร้าง:
  // - จอง CANON EOS R5 ทั้งหมดทุก Tag (10 ตัว) -> ทำให้ availableQty = 0 (ของหมด!)
  const r5Bookings = r5.equipmentTags.map((tag) => ({
    equipmentId: r5.id,
    equipmentTagId: tag.id,
    bookingDate,
    returnDate,
    status: 'approved' as const,
    expiresAt: new Date('2026-10-01T12:00:00.000Z'),
  }));

  // - จอง CANON EOS R8 จำนวน 3 ตัวแรก (เหลือ 7 ตัว)
  const r8Bookings = r8.equipmentTags.slice(0, 3).map((tag) => ({
    equipmentId: r8.id,
    equipmentTagId: tag.id,
    bookingDate,
    returnDate,
    status: 'approved' as const,
    expiresAt: new Date('2026-10-01T12:00:00.000Z'),
  }));

  await prisma.borrowRequest.create({
    data: {
      id: MOCK_REQUEST_ID,
      requestCode: 'CMM-1000001',
      userId: 'mock-user-student-01',
      fullName: 'นักศึกษา ทดสอบระบบ',
      studentId: '64010099',
      phone: '0899999999',
      email: 'mock.student@test.local',
      educationLevel: 'ปริญญาตรี',
      idCardImage: 'mock_id_card.webp',
      status: 'approved',
      equipmentDetail: {
        create: {
          id: MOCK_DETAIL_ID,
          subjectId: 'CMM101',
          teacherId: 'mock-teacher-01',
          purpose: 'ทดสอบระบบการจองอุปกรณ์ (Mock Data)',
          status: 'approved',
          equipmentBookings: {
            create: [...r5Bookings, ...r8Bookings],
          },
        },
      },
    },
  });

  console.log(
    `✅ สร้าง Mock Booking สำเร็จทั้งหมด ${r5Bookings.length + r8Bookings.length} รายการ!`,
  );
  console.log(
    `   🔴 ${r5.title}: จอง ${r5Bookings.length}/${r5.equipmentTags.length} ตัว (คงเหลือ: 0 -> ของหมด!)`,
  );
  console.log(
    `   🟡 ${r8.title}: จอง ${r8Bookings.length}/${r8.equipmentTags.length} ตัว (คงเหลือ: ${r8.equipmentTags.length - r8Bookings.length})`,
  );
  console.log(`   - ช่วงวันที่จอง: 2026-10-01 ถึง 2026-10-05`);
  console.log(`   - สถานะ: approved`);
}

main()
  .catch((e) => {
    console.error('❌ Error creating mock booking:', e);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
