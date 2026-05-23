import { billingAPI } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import type {
  Bill,
  BillCreate,
  BillUpdate,
  BillSearchParams,
} from '@/types/api'
import { createResourceHooks } from './use-resource'

const hooks = createResourceHooks<Bill, Bill[], BillSearchParams, BillCreate, BillUpdate>(
  billingAPI,
  qk.bills,
)

export const useBillList = hooks.useList
export const useBill = hooks.useDetail
export const useCreateBill = hooks.useCreate
export const useUpdateBill = hooks.useUpdate
export const useDeleteBill = hooks.useDelete
