import z from 'zod';
import { equipmentFormSchema } from './equipment.schema';

const MIN_TITLE_LENGTH = 3;
const MIN_DESCRIPTION_LENGTH = 3;

export const equipmentSetItemSchema = z.object({
  equipmentId: z.string().min(1, { message: 'กรุณาเลือกอุปกรณ์ที่ต้องการ' }),
  quantity: z.coerce
    .number({ message: 'จำนวนต้องเป็นตัวเลข' })
    .int({ message: 'จำนวนต้องเป็นจำนวนเต็ม' })
    .min(1, { message: 'จำนวนต้องมีอย่างน้อย 1 ชิ้น' })
    .default(1),
});

const baseSchema = z.object({
  title: z.string().min(MIN_TITLE_LENGTH, {
    message: `ชื่อต้องมีความยาวอย่างน้อย ${MIN_TITLE_LENGTH} อักษร`,
  }),
  description: z
    .string({ message: 'กรุณากรอกคำอธิบายเพิ่มเติมของอุปกรณ์' })
    .min(MIN_DESCRIPTION_LENGTH, {
      message: `คำอธิบายต้องมีความยาวอย่างน้อย ${MIN_DESCRIPTION_LENGTH} อักษร`,
    }),
  equipmentSetItem: z
    .array(equipmentSetItemSchema)
    .refine(
      (items) => {
        const ids = items.map((item) => item.equipmentId);
        return new Set(ids).size === ids.length;
      },
      { message: 'มีอุปกรณ์ซ้ำกันในเซ็ต กรุณาตรวจสอบอีกครั้ง' },
    )
    .optional(),
});

export const equipmentSetSchema = baseSchema
  .extend({
    equipmentSetId: z.string().optional(),
    imageKey: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const isCreated = !data.equipmentSetId;

    if (isCreated) {
      if (!data.equipmentSetItem || data.equipmentSetItem.length <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['equipmentSetItem'],
          message: 'กรุณาเลือกอุปกรณ์ในชุดอุปกรณ์',
        });
      }
    }
  });

export const equipmentSetFormSchema = baseSchema
  .extend({
    imageFile: z.instanceof(File).optional(),
    imageKey: z.string().optional(),
    equipmentSetId: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const isCreated = !data.equipmentSetId;

    if (isCreated) {
      if (!data.equipmentSetItem || data.equipmentSetItem.length <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['equipmentSetItem'],
          message: 'กรุณาเลือกอุปกรณ์ในชุดอุปกรณ์',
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

export const addEquipmentInSetSchema = z.object({
  equipmentSetId: z.string().min(1, { message: 'ไม่พบรหัสชุดอุปกรณ์' }),
  equipmentSetItem: z.array(equipmentSetItemSchema).refine(
    (items) => {
      const ids = items.map((item) => item.equipmentId);
      return new Set(ids).size === ids.length;
    },
    { message: 'มีอุปกรณ์ซ้ำกันในเซ็ต กรุณาตรวจสอบอีกครั้ง' },
  ),
});

export type EquipmentSetVale = z.infer<typeof equipmentSetSchema>;
export type EquipmentSetFormValue = z.infer<typeof equipmentFormSchema>;
export type EquipmentSetItemValue = z.infer<typeof equipmentSetItemSchema>;
export type AddEquipmentInSetValue = z.infer<typeof addEquipmentInSetSchema>;
