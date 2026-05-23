import { inventoryAPI } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import type {
  InventoryItem,
  InventoryCreate,
  InventoryUpdate,
  InventorySearchParams,
} from '@/types/api'
import { createResourceHooks } from './use-resource'

// inventoryAPI does not expose `getById` on the backend yet (see TASK-AS-001).
// Synthesize a minimal adapter so the factory typechecks.
const adapter = {
  ...inventoryAPI,
  getById: undefined,
}

const hooks = createResourceHooks<
  InventoryItem,
  InventoryItem[],
  InventorySearchParams,
  InventoryCreate,
  InventoryUpdate
>(adapter, qk.inventory)

export const useInventoryList = hooks.useList
export const useCreateInventory = hooks.useCreate
export const useUpdateInventory = hooks.useUpdate
export const useDeleteInventory = hooks.useDelete
