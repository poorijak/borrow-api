import z, { string } from 'zod';

const MIN_TITLE_LENGTH = 3;
const MIN_DESCRIPTION_LENGTH = 3;

const baseSchema = z.object({
  title: z.string().min(MIN_TITLE_LENGTH, {
    message: `ชื่อต้องมีความยาวอย่างน้อย ${MIN_TITLE_LENGTH} อักษร`,
  }),
  description: z
    .string({ message: 'กรุณากรอกคำอธิบายเพิ่มเติมของอุปกรณ์' })
    .min(MIN_DESCRIPTION_LENGTH, {
      message: `คำอธิบายต้องมีความยาวอย่างน้อย ${MIN_DESCRIPTION_LENGTH} อักษร`,
    }),
  subCategoryId: z.string().min(1, { message: 'กรุณาเลือกหมวดหมู่ย่อย' }),
  totalStock: z.coerce
    .number({ message: 'สต๊อกทั้งหมดต้องเป็นตัวเลข' })
    .optional(),
  tagName: z
    .string({ message: 'กรุณากรอกเลขกำกับอุปกรณ์' })
    .min(1, { message: 'กรุณากรอกเลขกำกับอุปกรณ์' })
    .optional(),
});

export const equipmentSchema = baseSchema
  .extend({
    imageKey: z.string(),
    mainCategoryId: z.string().optional(),
    status: z.enum(['active', 'inactive']).optional(),
    eqiupmentId: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const isCreate = !data.eqiupmentId;

    if (isCreate) {
      if (!data.tagName || data.tagName.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['tagName'],
          message: 'กรุณากรอกเลขกำกับอุปกรณ์',
        });
      }

      if (!data.totalStock || data.totalStock <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['totalStock'],
          message: 'กรุณากรอกจำนวนอุปกรณ์ที่เพิ่มเข้ามา',
        });
      }
    }
  });

export const equipmentFormSchema = baseSchema
  .extend({
    eqiupmentId: z.string().optional(),
    imageFile: z.instanceof(File).optional(),
    imageKey: z.string().optional(),
    mainCategoryId: string().optional(),
    status: z.enum(['active', 'inactive']).optional(),
  })
  .superRefine((data, ctx) => {
    const isCreate = !data.eqiupmentId;

    if (isCreate) {
      if (!data.tagName || data.tagName.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['tagName'],
          message: 'กรุณากรอกเลขกำกับอุปกรณ์',
        });
      }

      if (!data.totalStock || data.totalStock <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['totalStock'],
          message: 'กรุณากรอกจำนวนอุปกรณ์ที่เพิ่มเข้ามา',
        });
      }
    }

    const imageFile = data.imageFile instanceof File;
    const imageKey =
      typeof data.imageKey === 'string' && data.imageKey.trim().length > 0;

    if (!imageFile && !imageKey) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['imageFile'],
        message: 'กรุณาเลือกรูปภาพหรือใช้รูปเดิม',
      });
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['imageKey'],
        message: 'กรุณาเลือกรูปภาพหรือใช้รูปเดิม',
      });
    }
  });

// front end form
export type EquipmentFormValue = z.infer<typeof equipmentFormSchema>;

// back end value / schema

export type EquipmentValue = z.infer<typeof equipmentSchema>;
export type EquipmentRequest = z.infer<typeof equipmentSchema>;

export const createEquipmentTagSchema = z.object({
  equipmentId: z.string().min(1, { message: 'กรุณาระบุรหัสอุปกรณ์' }),
  status: z
    .enum(['available', 'borrowed', 'maintenance', 'lost', 'retired'])
    .default('available')
    .optional(),
});

export type CreateEquipmentTagValue = z.infer<typeof createEquipmentTagSchema>;
export type CreateEquipmentTagRequest = CreateEquipmentTagValue;

export const updateEquipmentTagStatusSchema = z.object({
  status: z.enum(['available', 'borrowed', 'maintenance', 'lost', 'retired'], {
    message: 'สถานะไม่ถูกต้อง',
  }),
});

export type UpdateEquipmentTagStatusValue = z.infer<
  typeof updateEquipmentTagStatusSchema
>;
export type UpdateEquipmentTagStatusRequest = UpdateEquipmentTagStatusValue;

