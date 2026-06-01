'use client'

import { equipmentAPI } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import type {
  EquipmentAsset,
  EquipmentAssetCreate,
  EquipmentAssetUpdate,
  EquipmentSearchParams,
} from '@/types'
import { createResourceHooks } from './use-resource'

const adapter = {
  getAll: (params?: EquipmentSearchParams) => equipmentAPI.list(params),
  getById: (id: string) => equipmentAPI.get(id),
  create: (data: EquipmentAssetCreate) => equipmentAPI.create(data),
  update: (id: string | number, data: EquipmentAssetUpdate) => equipmentAPI.update(id, data),
  delete: (id: string | number) => equipmentAPI.delete(id),
}

const hooks = createResourceHooks<
  EquipmentAsset,
  EquipmentAsset[],
  EquipmentSearchParams,
  EquipmentAssetCreate,
  EquipmentAssetUpdate
>(adapter, qk.equipment)

export const useEquipmentList = hooks.useList
export const useEquipmentDetail = hooks.useDetail
export const useCreateEquipment = hooks.useCreate
export const useUpdateEquipment = hooks.useUpdate
export const useDeleteEquipment = hooks.useDelete
