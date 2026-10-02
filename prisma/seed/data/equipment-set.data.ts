import { ActiveStatus } from '@prisma/client';

export interface EquipmentSetSeedData {
  title: string;
  description: string;
  mainImage: string;
  status: ActiveStatus;
  items: {
    equipmentTitle: string;
    quantity: number;
  }[];
}

export const equipmentSets: EquipmentSetSeedData[] = [
  {
    title: 'เซ็ตถ่ายภาพ Portrait มืออาชีพ (Canon EOS R5)',
    description:
      'ชุดอุปกรณ์ถ่ายภาพบุคคลระดับโปร ความละเอียด 45MP พร้อมเลนส์ฟิกซ์ F1.2 โบเก้ละมุน ไฟสตูดิโอ และแบตเตอรี่สำรอง',
    mainImage: 'CMM_image/Set-Bundler/SET_PHOTO_1.webp',
    status: ActiveStatus.active,
    items: [
      { equipmentTitle: 'CANON EOS R5', quantity: 1 },
      { equipmentTitle: 'CANON RF 50MM F1.2L USM', quantity: 1 },
      { equipmentTitle: 'GODOX 180W VIDEO LIGHT', quantity: 1 },
      { equipmentTitle: 'LP-E6N Battery', quantity: 2 },
    ],
  },
  {
    title: 'เซ็ตภาพยนตร์และมิวสิควิดีโอ Cinema (Lumix S1H)',
    description:
      'ชุดกล้อง Cinema Full-frame บันทึก 6K พร้อมเลนส์ซูมระยะมาตรฐาน ไมโครโฟนช็อตกัน และการ์ดบันทึกภาพความเร็วสูง',
    mainImage: 'CMM_image/Set-Bundler/SET_PHOTO_2.webp',
    status: ActiveStatus.active,
    items: [
      { equipmentTitle: 'LUMIX S1H', quantity: 1 },
      { equipmentTitle: 'PANASONIC LUMIX S PRO 24-70MM F2.8', quantity: 1 },
      { equipmentTitle: 'Shotgun Microphone', quantity: 1 },
      { equipmentTitle: 'SD Card 64GB', quantity: 2 },
    ],
  },
  {
    title: 'เซ็ต Content Creator & สัมภาษณ์นอกสถานที่ (Canon EOS R6)',
    description:
      'ชุดถ่ายทำวิดีโอสัมภาษณ์และคอนเทนต์นอกสถานที่ เคลื่อนที่เร็ว พร้อมไมค์ไร้สายคู่ เลนส์มุมกว้าง และกระเป๋ากล้องพกพา',
    mainImage: 'CMM_image/Set-Bundler/SET_PHOTO_1.webp',
    status: ActiveStatus.active,
    items: [
      { equipmentTitle: 'CANON EOS R6', quantity: 1 },
      { equipmentTitle: 'CANON RF 15-35MM F2.8L IS USM', quantity: 1 },
      { equipmentTitle: 'RODE Wireless GO II (Blink 500)', quantity: 1 },
      { equipmentTitle: 'PGYTECH Camera Backpack', quantity: 1 },
    ],
  },
  {
    title: 'เซ็ตสตูดิโอและอีเวนต์ทั่วไป (Canon EOS 6D)',
    description:
      'ชุดกล้อง Full-frame DSLR สำหรับงานถ่ายภาพนิ่ง งานพิธีการ พร้อมเลนส์ซูมอเนกประสงค์ แผงไฟ LED และซอฟต์บ็อกซ์',
    mainImage: 'CMM_image/Set-Bundler/SET_PHOTO_2.webp',
    status: ActiveStatus.active,
    items: [
      { equipmentTitle: 'CANON EOS 6D', quantity: 1 },
      { equipmentTitle: 'CANON EF 24-70MM F2.8L II USM', quantity: 1 },
      { equipmentTitle: '240W LED VIDEO PANEL', quantity: 1 },
      { equipmentTitle: 'GODOX SOFTBOX WITH GRID', quantity: 1 },
    ],
  },
];
