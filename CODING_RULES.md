# 📜 Coding Standards & API Development Guide (Borrow-Api)

เอกสารนี้รวบรวมกฎการเขียนโค้ด (Coding Rules), โครงสร้างสถาปัตยกรรม (Architecture), และลำดับขั้นตอนการสร้าง API ใหม่สำหรับโปรเจกต์ **Borrow-Api**

---

## 🏗️ Architecture & Tech Stack Overview

- **Framework**: [NestJS 11](https://nestjs.com/) (Node.js TypeScript, Modular Architecture)
- **Database & ORM**: PostgreSQL 16 + [Prisma ORM 7](https://www.prisma.io/) (with `@prisma/adapter-pg`)
- **Authentication**: JWT ผ่าน HTTP-only Cookie (`accessToken`) + Passport JWT Strategy
- **Authorization**: Role-based Access Control (RBAC) ผ่าน `@Roles()` และ `RoleGuard`
- **Validation**:
  - **HTTP Body / Forms**: ใช้ **Zod** (`z.object({...})`) ร่วมกับ `ZodValidationPipe`
  - **Query Parameters**: ใช้ **class-validator** + **class-transformer** (DTO Classes)
- **External Services**:
  - **Cloudflare R2**: จัดเก็บรูปภาพ จัดการผ่าน `R2Service` (แปลงเป็น `.webp` ด้วย `sharp`)
  - **Email**: ส่งอีเมลผ่าน [Resend](https://resend.com/) + React Email Template
  - **PDF**: เรนเดอร์เอกสาร PDF ผ่าน `@react-pdf/renderer`

---

## 📂 Project Structure & Key Files

```text
Borrow-Api/
├── prisma/
│   ├── schema.prisma              # Database Schema & Models
│   ├── prisma.service.ts          # Global Prisma Client Service
│   └── prisma.module.ts           # Global Prisma Module
├── src/
│   ├── admin/
│   │   └── role.enum.ts           # Enum Role ผู้ใช้งาน (administrater, moderater, student, instructor)
│   ├── common/
│   │   ├── cloudflare/r2.service.ts # จัดการ Upload/Delete รูปภาพไปยัง Cloudflare R2
│   │   ├── decorators/
│   │   │   └── role.decorator.ts  # @Roles(...) decorator
│   │   ├── guards/
│   │   │   ├── getUser.ts         # @GetUser() ดึงข้อมูล user จาก request
│   │   │   ├── jwt-auth.guard.ts  # Guard ตรวจสอบ JWT Access Token
│   │   │   └── role.guard.ts      # Guard ตรวจสอบสิทธิ์ Role
│   │   └── pipe/
│   │       └── zod-validator.ts   # ZodValidationPipe สำหรับ validate Body
│   ├── schemas/                   # Zod Schemas ทั้งหมด
│   │   ├── <feature>.schema.ts    # Schema ของแต่ละโมดูล
│   │   └── index.ts               # Re-export รวมทุก schema
│   ├── types/                     # TypeScript Types / Interfaces
│   │   ├── <feature>.ts           # Type แยกตามโมดูล
│   │   └── index.ts               # Re-export รวมทุก type
│   ├── <feature-module>/          # โฟลเดอร์ของแต่ละฟีเจอร์ เช่น equipment, category, checkout
│   │   ├── dto/                   # DTO สำรองสำหรับ Query / Params
│   │   ├── <feature>.controller.ts # Routing, Guard, Request/Response
│   │   ├── <feature>.service.ts    # Business Logic & Database queries
│   │   └── <feature>.module.ts     # Dependency Injection & Module config
│   ├── app.module.ts              # Root Module รวบรวมทุก Feature Module
│   └── main.ts                    # Entrypoint กำหนด CORS, CookieParser, ValidationPipe
```

---

## 🧭 ลำดับขั้นตอนการสร้าง API ใหม่ (Step-by-Step API Development Workflow)

เมื่อต้องการสร้าง Feature หรือ API Endpoint ใหม่ ให้ปฏิบัติตามลำดับขั้นตอนดังต่อไปนี้:

```mermaid
graph TD
    A[Step 1: Database & Prisma Schema] --> B[Step 2: Zod Schema & Types]
    B --> C[Step 3: Service & Business Logic]
    C --> D[Step 4: Controller & Endpoints]
    D --> E[Step 5: Module & Registration]
    E --> F[Step 6: Testing & Verification]
```

### ขั้นตอนที่ 1: ตรวจสอบและแก้ไข Database Schema (`prisma/schema.prisma`)
หากฟีเจอร์ใหม่ต้องการ Model, Table หรือ Relation เพิ่มเติม:
1. เปิดไฟล์ `prisma/schema.prisma`
2. สร้างหรือแก้ไข `model` / `enum` ตามต้องการ
3. รันคำสั่ง Generate Client และสร้าง Migration:
   ```bash
   npx prisma generate
   npx prisma migrate dev --name <ชื่อ_migration>
   ```
4. **ไฟล์ที่ต้องอ่าน/อ้างอิง:**
   - [prisma/schema.prisma](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/prisma/schema.prisma)
   - [prisma/prisma.service.ts](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/prisma/prisma.service.ts)

---

### ขั้นตอนที่ 2: สร้าง Validation Schema และ Types (`src/schemas/` และ `src/types/`)
โปรเจกต์นี้มีกฎแยกประเภทการ Validate:

1. **สำหรับ Request Body (POST / PATCH / PUT):**
   - ใช้ **Zod Schema**
   - สร้างไฟล์ใน `src/schemas/<feature>.schema.ts`
   - กำหนดข้อความแจ้งเตือนภาษาไทยใน Zod rules
   - Export type ผ่าน `z.infer<typeof ...>`
   - นำไป re-export ใน `src/schemas/index.ts`
   ```typescript
   // src/schemas/item.schema.ts
   import { z } from 'zod';

   export const createItemSchema = z.object({
     title: z.string().min(3, { message: 'ชื่อต้องมีความยาวอย่างน้อย 3 ตัวอักษร' }),
     quantity: z.coerce.number().min(1, { message: 'จำนวนต้องมากกว่า 0' }),
   });

   export type CreateItemValue = z.infer<typeof createItemSchema>;
   ```

2. **สำหรับ Query Parameters (Filtering, Sorting, Pagination):**
   - ใช้ **class-validator** + **class-transformer** DTO
   - สร้างไฟล์ไว้ที่ `src/<feature>/dto/<feature>Dto.ts`
   ```typescript
   // src/item/dto/ItemDto.ts
   import { Type } from 'class-transformer';
   import { IsInt, IsOptional, IsString } from 'class-validator';

   export class GetItemsQueryDto {
     @IsOptional()
     @Type(() => Number)
     @IsInt()
     page: number = 1;

     @IsOptional()
     @Type(() => Number)
     @IsInt()
     limit: number = 10;

     @IsOptional()
     @IsString()
     search?: string;
   }
   ```

3. **ไฟล์ที่ต้องอ่าน/อ้างอิง:**
   - [src/schemas/equipment.schema.ts](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/src/schemas/equipment.schema.ts) (ตัวอย่าง Zod Schema)
   - [src/schemas/index.ts](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/src/schemas/index.ts)
   - [src/equipment/dto/EquipmentDto.ts](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/src/equipment/dto/EquipmentDto.ts) (ตัวอย่าง Query DTO)
   - [src/types/index.ts](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/src/types/index.ts)

---

### ขั้นตอนที่ 3: พัฒนา Service Layer (`src/<feature>/<feature>.service.ts`)
Service เป็นที่เก็บ Business Logic ทั้งหมด:
1. Inject `PrismaService` เข้ามาใน Constructor (สามารถ Inject ได้ทันทีเพราะ PrismaModule เป็น `@Global()`)
2. หากต้องทำหลายคำสั่งที่สัมพันธ์กัน ให้ใช้ Transaction:
   ```typescript
   await this.prisma.$transaction(async (tx) => {
     // ใช้ tx แทน this.prisma
   });
   ```
3. หากมีข้อผิดพลาด ให้โยน NestJS Built-in Exceptions เช่น:
   - `BadRequestException('ข้อความแจ้งเตือน')`
   - `NotFoundException('ไม่พบข้อมูล')`
   - `ForbiddenException('คุณไม่มีสิทธิ์')`
   - `ConflictException('ข้อมูลนี้มีอยู่แล้ว')`
4. **ไฟล์ที่ต้องอ่าน/อ้างอิง:**
   - [src/equipment/equipment.service.ts](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/src/equipment/equipment.service.ts) (CRUD ทั่วไป & Pagination)
   - [src/checkout/checkout.service.ts](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/src/checkout/checkout.service.ts) (ตัวอย่างการใช้ Transaction & Mail)

---

### ขั้นตอนที่ 4: พัฒนา Controller Layer (`src/<feature>/<feature>.controller.ts`)
Controller ทำหน้าที่รับ HTTP Request, ตรวจสอบสิทธิ์ (Auth/Role), Validate ข้อมูล และส่งต่อไปยัง Service:
1. ประกาศ Decorator `@Controller('<route_name>')`
2. **การป้องกัน Route (Authentication & Roles):**
   ```typescript
   @Controller('items')
   @UseGuards(AuthGuard('jwt'), RoleGuard) // หรือใช้ JwtAuthGuard
   @Roles(Role.ADMIN) // บังคับระดับ Class (ถ้าต้องการ)
   export class ItemController { ... }
   ```
   *หมายเหตุ: Enum Role อยู่ที่ `src/admin/role.enum.ts` (`ADMIN`, `MODERATOR`, `STUDENT`, `INSTRUCTOR`)*
3. **การดึง User ปัจจุบัน:**
   - ใช้ `@GetUser() user: AuthUser` (มาจาก `src/common/guards/getUser.ts`)
   - ได้ข้อมูล `{ userId: string, role: Role, email: string }`
4. **การ Validate Body:**
   - ใส่ `@Body(new ZodValidationPipe(createItemSchema)) body: CreateItemValue`
5. **ไฟล์ที่ต้องอ่าน/อ้างอิง:**
   - [src/equipment/equipment.controller.ts](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/src/equipment/equipment.controller.ts)
   - [src/common/guards/role.guard.ts](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/src/common/guards/role.guard.ts)
   - [src/common/guards/getUser.ts](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/src/common/guards/getUser.ts)
   - [src/admin/role.enum.ts](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/src/admin/role.enum.ts)

---

### ขั้นตอนที่ 5: ประกาศ Module และลงทะเบียนใน `app.module.ts`
1. สร้างไฟล์ `src/<feature>/<feature>.module.ts`:
   ```typescript
   import { Module } from '@nestjs/common';
   import { ItemController } from './item.controller';
   import { ItemService } from './item.service';

   @Module({
     controllers: [ItemController],
     providers: [ItemService],
     exports: [ItemService], // ถ้าโมดูลอื่นต้องเรียกใช้
   })
   export class ItemModule {}
   ```
2. นำไปเพิ่มใน `imports: [...]` ของ [src/app.module.ts](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/src/app.module.ts)
3. **ไฟล์ที่ต้องอ่าน/อ้างอิง:**
   - [src/app.module.ts](file:///Users/sommoi/Documents/Developed/SommiDEV/Nodejs/Nestjs/borrow-cmm-folder/Borrow-Api/src/app.module.ts)

---

### ขั้นตอนที่ 6: การทดสอบ (Testing & Verification)
1. **ตรวจสอบ Linting:**
   ```bash
   npm run lint
   ```
2. **ทดสอบเรียก Endpoint:**
   - ตรวจสอบว่ามี Cookie `accessToken` แนบมากับ Request (เนื่องจากระบบดึง JWT จาก cookie `req.cookies.accessToken`)
   - ทดสอบกรณี Success (200 / 201)
   - ทดสอบกรณี Validation Error (400)
   - ทดสอบกรณี Unauthorized / Forbidden (401 / 403)

---

## 🔄 กฎและ Business Flow การอนุมัติและการตัดสิทธิ์ (Approval & Auto-Reject Flow)

เพื่อให้ระบบมีความยืดหยุ่นในการจัดสรรทรัพยากรที่มีจำกัด (เช่น ห้องแล็บ หรืออุปกรณ์) Flow การอนุมัติและการจัดการคำขอที่ชนกันถูกกำหนดมาตรฐานไว้ดังนี้:

### 1. กฎการจองห้องปฏิบัติการ (Laboratory Booking Conflict & Auto-Reject)
* **การยื่นคำขอพร้อมกัน:** ผู้ใช้หลายคนสามารถยื่นขอจองห้องเดียวกัน ในวันและช่วงเวลา (`TimeSlot`) เดียวกันได้ โดยคำขอจะอยู่ในสถานะ `pending_teacher` หรือ `pending_staff`
* **การตรวจห้องว่าง (`availableLabs`):** จะนับว่าห้อง "ไม่ว่าง/ติดจอง" เฉพาะเมื่อมีรายการที่สถานะเป็น **`approved`** หรือ **`used`** แล้วเท่านั้น
* **การปลดล็อคใน Database:** ตาราง `LabBooking` จะใช้ `@@index([laboratoryId, slot, bookingDate])` แทน `@@unique` เพื่อเปิดให้คำขอซ้อนกันเข้ามาในระบบได้
* **Auto-Reject เมื่อ Staff อนุมัติ:** 
  เมื่อเจ้าหน้าที่ (Admin/Staff) กดยืนยันอนุมัติคำขอใดคำขอหนึ่ง (`status: 'approved'`):
  1. ระบบต้องค้นหารายการจองอื่นใน `LabBooking` ที่มี **(ห้องเดียวกัน + วันเดียวกัน + Slot เดียวกัน)** ที่ยังค้างสถานะ `pending_teacher` หรือ `pending_staff`
  2. ทำการ **Auto-Reject** คำขอที่ชนกันเหล่านั้นทันที พร้อมระบุ `rejectReason: 'ห้องปฏิบัติการถูกอนุมัติให้กับคำขออื่นในช่วงเวลาเดียวกันแล้ว'`
  3. อัปเดตสถานะของ `BorrowRequest` ของคำขอที่ถูก Reject นั้นด้วย
  4. กระบวนการทั้งหมดต้องทำงานอยู่ภายใต้ `this.prisma.$transaction` เสมอ เพื่อป้องกัน Race Condition

### 2. กฎการยืมอุปกรณ์ (Equipment Borrowing Flow & Date-based Auto-Reject)
* **ไม่มีการกันสต็อกล่วงหน้า (No `reservedQty` on Checkout):** จะไม่มีการล็อคหรือตัดสต็อกล่วงหน้าตั้งแต่ตอนที่ผู้ใช้กด Checkout เพื่อเปิดโอกาสให้คำขอที่มีความจำเป็นสามารถยื่นเข้ามาพร้อมกันได้
* **ผู้ใช้ต้องระบุวันที่ต้องการใช้งานตั้งแต่ขั้นตอนเลือกอุปกรณ์:** 
  - คล้ายกับ Flow การจองห้องแล็บ โดยผู้ใช้จะต้องระบุวันที่ต้องการยืมและวันที่ต้องการคืน (`borrowDate` - `returnDate`) ตั้งแต่ขั้นตอนเลือกอุปกรณ์ลงตะกร้า
* **การเช็คความพร้อมของอุปกรณ์ (Availability & Date Overlap via EquipmentTag):**
  - การตรวจสอบว่าอุปกรณ์ว่างหรือไม่ ต้องพิจารณาจาก **`EquipmentTag` (รายชิ้นของจริง) ที่ว่างจริง** ในช่วงวันที่ต้องการยืมและคืน (`borrowDate` - `returnDate` / `bookingDate` - `returnDate`)
  - Tag จะถือว่า **"ว่าง (Available)"** ก็ต่อเมื่อ:
    1. สถานะของ Tag เป็น `status: 'available'` (ไม่ชำรุด, ไม่ส่งซ่อม, ไม่สูญหาย)
    2. **ไม่ติดจอง** ในตาราง `EquipmentBooking` ที่สถานะเป็น `'approved'` หรือ `'picked_up'` ในช่วงวันที่ทับซ้อนกัน (`bookingDate <= queryReturnDate` และ `returnDate >= queryBookingDate`)
  - **`availableQty`** = จำนวน Tag ของอุปกรณ์นั้นที่ว่างจริงตามเงื่อนไขข้างต้น และ **`isAvailable = availableQty > 0`**
* **การจองและการเลือก Tag อัตโนมัติ (Auto-Assign Tag):**
  - ตอนผู้ใช้สร้างคำขอยืม ระบบจะทำการเลือก Tag ที่ว่างจริงในช่วงวันเวลาดังกล่าว แล้วนำมาผูกกับ `EquipmentBooking` อัตโนมัติ โดยที่ผู้ใช้ไม่ต้องเลือก Tag เอง
* **Auto-Reject เมื่อ Staff อนุมัติคำขอที่ทับซ้อนกัน:**
  - เมื่อเจ้าหน้าที่ (Admin/Staff) กดยืนยันอนุมัติคำขอยืมอุปกรณ์ใดคำขอหนึ่ง (`status: 'approved'`):
    1. ระบบจะคำนวณจำนวนสต็อกคงเหลือของอุปกรณ์ชิ้นนั้น ในช่วงวันที่ที่ได้รับอนุมัติ
    2. **กรณีของมีจำกัด (เช่น มีสต็อก 1 ชิ้น) หรือสต็อกคงเหลือไม่พอ:** ระบบจะทำการ **Auto-Reject** คำขออื่นๆ ที่ขอยืมอุปกรณ์ชิ้นเดียวกันในช่วงวันเวลาที่ทับซ้อนกันทันที พร้อมระบุ `rejectReason: 'อุปกรณ์ชิ้นนี้ถูกอนุมัติให้กับคำขออื่นในช่วงวันเวลาเดียวกันแล้ว'`
    3. เปิดทางให้ Admin สามารถพิจารณาเปลี่ยนอุปกรณ์ทดแทน (Swap Equipment) หรือ Reject คำขอนั้นได้อย่างชัดเจน
* **Database Transaction:** ทุกขั้นตอนการอนุมัติและการสั่ง Auto-Reject ต้องทำงานร่วมกันภายใต้ `this.prisma.$transaction` เสมอ

### 3. กฎการยกเลิกคำขอ (No User Self-Cancellation Policy)
* **ไม่มีการยกเลิกเองโดยผู้ใช้ (No Self-Cancellation):** เมื่อผู้ใช้กดยื่นคำขอ (Checkout) เข้ามาในระบบแล้ว **ผู้ใช้ทั่วไปจะไม่สามารถกดยกเลิกคำขอได้ด้วยตัวเอง**
* **การยุติคำขอทำได้ผ่าน 3 กรณีเท่านั้น:**
  1. **อาจารย์หรือเจ้าหน้าที่ปฏิเสธ (`rejected`):** หากผู้ใช้ไม่ต้องการใช้งานแล้ว ต้องติดต่ออาจารย์หรือเจ้าหน้าที่ (Admin/Staff) เพื่อให้กดปฏิเสธคำขอให้
  2. **คำขอหมดอายุอัตโนมัติ (`expired`):** เมื่อถึงหรือเลยวันที่ต้องการใช้งาน (`bookingDate` / `borrowDate`) แล้วยังไม่มีการอนุมัติ ระบบจะปรับสถานะเป็น `expired` อัตโนมัติ
  3. **ไม่มารับของ/เข้าใช้งานตามนัด (`no_show`):** กรณีได้รับอนุมัติแล้วแต่ไม่มารับของภายในเวลาที่กำหนด ระบบจะตัดสิทธิ์เป็น `no_show` และคืนทรัพยากรกลับสู่ระบบ
* **ผลต่อสถานะ:** ใน `EquipmentStatus` และ `LabStatus` จะไม่มีการเปิดให้ผู้ใช้เปลี่ยนเป็น `canceled` ได้เอง

---

## 🎯 กฎสำคัญในการ Coding (Coding Rules & Best Practices)

1. **ห้ามเขียน Database Query ใน Controller เด็ดขาด**
   - Controller ต้องทำหน้าที่เพียงรับ Request, ถอด Param/Body/Query, เรียกใช้ Service และส่ง Response กลับเท่านั้น
2. **ใช้ Path Alias `@/...`**
   - เรียกใช้โฟลเดอร์ `src/` ด้วย alias `@/` เช่น `@/types`, `@/schemas`, `@/template` เสมอ
3. **ข้อความแจ้งเตือน Error ต้องชัดเจนและเป็นภาษาไทย**
   - ใน Zod Schema และ NestJS Exception ควรระบุข้อความภาษาไทยที่สื่อความหมายชัดเจน เช่น `'กรุณากรอกชื่ออุปกรณ์'`, `'ไม่พบผู้ใช้งานนี้'`
4. **ความปลอดภัยของ Role และ Guard**
   - ตรวจสอบให้แน่ใจว่า Route ที่มีการแก้ไขข้อมูล (POST, PATCH, DELETE) ได้รับการป้องกันด้วย `@UseGuards(AuthGuard('jwt'), RoleGuard)` และระบุ `@Roles(...)` เสมอ
5. **การจัดการไฟล์และรูปภาพ**
   - อัปโหลดรูปภาพผ่าน `R2Service.uploadProcessedImage()` เท่านั้น โดยระบบจะบีบอัดและแปลงเป็น `.webp` ให้อัตโนมัติ และคืนค่า `imageKey` กลับมาเพื่อบันทึกลง Database
6. **การใช้งาน Transaction**
   - เมื่อมีการเปลี่ยนแปลงข้อมูลในตารางมากกว่า 1 ตารางที่ต้องสำเร็จพร้อมกัน (เช่น checkout, approval, status updates) ต้องใช้ `this.prisma.$transaction` เสมอ เพื่อป้องกันข้อมูลไม่สอดคล้องกัน (Inconsistency)
7. **คำสั่ง cURL สำหรับทดสอบ API**
   - เมื่อขอคำสั่ง `curl` สำหรับทดสอบ Endpoint **ไม่ต้องแนบ Auth** (`Authorization: Bearer ...` หรือ Cookie) ให้แสดงเฉพาะ Method, URL, Content-Type (ถ้ามี) และ Request Body เท่านั้น ยกเว้นผู้ใช้จะขอให้ใส่ Auth เป็นพิเศษ
   - เมื่อคำสั่ง `curl` ต้องระบุ ID ต่างๆ (เช่น `id`, `categoryId`, `subCategoryId`, `equipmentId`, `userId` ฯลฯ) **ให้ทำการค้นหา/ดึง ID จริงที่มีอยู่ในฐานข้อมูล (Database) มาใส่ในคำสั่ง curl เสมอ** เพื่อให้พร้อมทดสอบได้ทันทีโดยไม่ต้องใส่ placeholder ทิ้งไว้
8. **การทำ API Documentation (Swagger / OpenAPI)**
   - ทุกครั้งที่พัฒนาหรือแก้ไข API Endpoint เสร็จสิ้น ต้องจัดทำ Documentation กำกับเสมอ:
   - **Entity (Response Doc):** ต้องสร้างหรืออัปเดตไฟล์ Entity ที่เกี่ยวข้องเสมอ โดยใส่ `@ApiProperty` และ `@ApiPropertyOptional` กำกับให้ครบทุกฟิลด์ แล้วนำไปผูกที่ Controller ด้วย `@ApiResponse({ status: ..., type: ...Entity })`
   - **Request Body Doc:**
     - **กรณีใช้ DTO (Class-based):** ให้ใส่ `@ApiProperty` / `@ApiPropertyOptional` ภายในไฟล์ DTO ให้ครบถ้วน และที่ Controller ให้เรียก Type จาก Class DTO นั้นโดยตรง (Swagger จะดึง Schema เข้ามาแสดงผลอัตโนมัติ)
     - **กรณีใช้ Zod:** ให้กำหนด `@ApiBody({ schema: { type: 'object', ... } })` กำกับไว้ที่ Controller ของ Endpoint นั้นโดยตรง เพื่อให้ API Doc แสดง Schema และตัวอย่าง Body ได้อย่างถูกต้อง


