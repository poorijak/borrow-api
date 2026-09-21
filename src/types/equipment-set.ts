import { ActiveStatus } from './status';

export interface EquipmentInSetItem {
  id: string;
  title: string;
  mainImage: string;
  description: string | null;
  status: ActiveStatus;
  subCategory: {
    id: string;
    title: string;
  };
  mainCategory: {
    id: string;
    title: string;
  };
}

export interface EquipmentSetItemDetail {
  id: string;
  setId: string;
  equipmentId: string;
  quantity: number;
  equipment: EquipmentInSetItem;
}

export interface EquipmentSet {
  id: string;
  title: string;
  description: string | null;
  mainImage: string;
  status: ActiveStatus;
  createdAt: string;
  updatedAt: string;
  equipmentSetItems: EquipmentSetItemDetail[];
  totalQuantity?: number;
}

export interface EquipmentSetResponse {
  data: EquipmentSet[];
  meta: {
    totalCount: number;
    page: number;
    totalPage: number;
  };
}
