import { UserRole } from '@prisma/client';

export interface TestUserData {
  name: string;
  email: string;
  role: UserRole;
  profileImage?: string;
  profile: {
    fullName: string;
    studentId?: string;
    phone: string;
    educationLevel?: string;
    email: string;
  };
}

export const testUsers: TestUserData[] = [
  {
    email: 'student@test.com',
    name: 'นักศึกษา ทดสอบ',
    role: UserRole.student,
    profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=student',
    profile: {
      fullName: 'นายสมชาย นักศึกษา',
      studentId: '65010001',
      phone: '0812345678',
      educationLevel: 'ปริญญาตรี (ชั้นปีที่ 3)',
      email: 'student@test.com',
    },
  },
  {
    email: 'instructor@test.com',
    name: 'อาจารย์ ทดสอบ',
    role: UserRole.instructor,
    profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=instructor',
    profile: {
      fullName: 'ดร.สมศักดิ์ รักสอน',
      phone: '0898765432',
      email: 'instructor@test.com',
    },
  },
  {
    email: 'staff@test.com',
    name: 'เจ้าหน้าที่ ทดสอบ',
    role: UserRole.moderater,
    profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=staff',
    profile: {
      fullName: 'นางสาวสมหญิง ดูแลอุปกรณ์',
      phone: '0823456789',
      email: 'staff@test.com',
    },
  },
  {
    email: 'admin@test.com',
    name: 'ผู้ดูแลระบบ ทดสอบ',
    role: UserRole.administrater,
    profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=admin',
    profile: {
      fullName: 'นายแอดมิน สูงสุด',
      phone: '0834567890',
      email: 'admin@test.com',
    },
  },
];
