import { ActiveStatus } from './status';

export interface Equipment extends EquipmentItemWithStock {
  updatedAt: string;
  subCategory: {
    id: string;
    title: string;
  };
  mainCategory: {
    id: string;
    title: string;
  };
}

export interface EquipmentResponse {
  data: Equipment[];
  meta: {
    totalCount: number;
    page: number;
    totalPage: number;
  };
}

export type EquipmentItem = {
  id: string;
  title: string;
  mainImage: string;
  description: string | null;
  status: ActiveStatus;
  subCategoryId?: string;
};

export type EquipmentItemWithStock = EquipmentItem & {
  totalStock: number;
  borrowedQty: number;
  availableQty: number;
};
