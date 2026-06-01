'use client'

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query'

import { inventoryAPI } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import type {
  InventoryItem,
  InventoryItemWithStock,
  InventoryItemCreate,
  InventoryItemUpdate,
  InventoryItemSearchParams,
  InventoryBatch,
  InventoryBatchCreate,
  InventoryBatchUpdate,
  StockMovement,
  StockMovementSearchParams,
  InventoryStats,
  InventoryAlerts,
  DispenseLine,
  DispenseManualRequest,
  AdjustRequest,
  StockAvailabilityIssue,
  WriteoffResult,
} from '@/types'

// ── Items ─────────────────────────────────────────────────────────────────────

export function useInventoryItems(
  params?: InventoryItemSearchParams,
  options?: { enabled?: boolean },
): UseQueryResult<InventoryItemWithStock[]> {
  return useQuery({
    queryKey: qk.inventory.items(params as Record<string, unknown> | undefined),
    queryFn: () => inventoryAPI.listItems(params),
    enabled: options?.enabled ?? true,
  })
}

export function useInventoryItem(
  id: number | string | null | undefined,
): UseQueryResult<InventoryItemWithStock> {
  return useQuery({
    queryKey: id != null ? qk.inventory.item(id) : ['__disabled__'],
    queryFn: () => inventoryAPI.getItem(id as number | string),
    enabled: id != null,
  })
}

export function useCreateInventoryItem(): UseMutationResult<InventoryItem, unknown, InventoryItemCreate> {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: InventoryItemCreate) => inventoryAPI.createItem(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.inventory.all }),
  })
}

export function useUpdateInventoryItem(): UseMutationResult<
  InventoryItem,
  unknown,
  { id: number | string; data: InventoryItemUpdate }
> {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }) => inventoryAPI.updateItem(id, data),
    onSuccess: (_r, vars) => {
      qc.invalidateQueries({ queryKey: qk.inventory.all })
      qc.invalidateQueries({ queryKey: qk.inventory.item(vars.id) })
    },
  })
}

export function useDeleteInventoryItem(): UseMutationResult<void, unknown, number | string> {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => inventoryAPI.deleteItem(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.inventory.all }),
  })
}

// ── Batches ───────────────────────────────────────────────────────────────────

export function useInventoryBatches(
  itemId: number | string | null | undefined,
): UseQueryResult<InventoryBatch[]> {
  return useQuery({
    queryKey: itemId != null ? qk.inventory.batches(itemId) : ['__disabled__'],
    queryFn: () => inventoryAPI.listBatches(itemId as number | string),
    enabled: itemId != null,
  })
}

export function useReceiveBatch(): UseMutationResult<
  InventoryBatch,
  unknown,
  { itemId: number | string; data: InventoryBatchCreate }
> {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ itemId, data }) => inventoryAPI.receiveBatch(itemId, data),
    onSuccess: (_r, vars) => {
      qc.invalidateQueries({ queryKey: qk.inventory.all })
      qc.invalidateQueries({ queryKey: qk.inventory.batches(vars.itemId) })
    },
  })
}

export function useUpdateBatch(): UseMutationResult<
  InventoryBatch,
  unknown,
  { batchId: number | string; itemId: number | string; data: InventoryBatchUpdate }
> {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ batchId, data }) => inventoryAPI.updateBatch(batchId, data),
    onSuccess: (_r, vars) => {
      qc.invalidateQueries({ queryKey: qk.inventory.batches(vars.itemId) })
      qc.invalidateQueries({ queryKey: qk.inventory.item(vars.itemId) })
    },
  })
}

export function useDeleteBatch(): UseMutationResult<
  void,
  unknown,
  { batchId: number | string; itemId: number | string }
> {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ batchId }) => inventoryAPI.deleteBatch(batchId),
    onSuccess: (_r, vars) => {
      qc.invalidateQueries({ queryKey: qk.inventory.all })
      qc.invalidateQueries({ queryKey: qk.inventory.batches(vars.itemId) })
    },
  })
}

// ── Stock mutations ───────────────────────────────────────────────────────────

export function useDispenseManual(): UseMutationResult<
  StockMovement[],
  unknown,
  { itemId: number | string; data: DispenseManualRequest }
> {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ itemId, data }) => inventoryAPI.dispense(itemId, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.inventory.all }),
  })
}

export function useAdjustStock(): UseMutationResult<
  StockMovement,
  unknown,
  { itemId: number | string; data: AdjustRequest }
> {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ itemId, data }) => inventoryAPI.adjust(itemId, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.inventory.all }),
  })
}

export function useWriteoffExpired(): UseMutationResult<
  WriteoffResult[],
  unknown,
  { dryRun?: boolean } | undefined
> {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (vars) => inventoryAPI.writeoffExpired({ dry_run: vars?.dryRun }),
    onSuccess: (_r, vars) => {
      // Don't invalidate cache for dry-run previews.
      if (!vars?.dryRun) qc.invalidateQueries({ queryKey: qk.inventory.all })
    },
  })
}

// ── Movements ledger ──────────────────────────────────────────────────────────

export function useStockMovements(
  params?: StockMovementSearchParams,
): UseQueryResult<StockMovement[]> {
  return useQuery({
    queryKey: qk.inventory.movements(params as Record<string, unknown> | undefined),
    queryFn: () => inventoryAPI.listMovements(params),
  })
}

export function useStockMovementsCount(
  params?: Omit<StockMovementSearchParams, 'skip' | 'limit'>,
): UseQueryResult<{ total: number }> {
  return useQuery({
    queryKey: qk.inventory.movementsCount(params as Record<string, unknown> | undefined),
    queryFn: () => inventoryAPI.countMovements(params),
  })
}

// ── Aggregates ────────────────────────────────────────────────────────────────

export function useInventoryStats(): UseQueryResult<InventoryStats> {
  return useQuery({
    queryKey: qk.inventory.stats,
    queryFn: () => inventoryAPI.getStats(),
  })
}

export function useInventoryAlerts(expiryWindowDays = 30): UseQueryResult<InventoryAlerts> {
  return useQuery({
    queryKey: qk.inventory.alerts(expiryWindowDays),
    queryFn: () => inventoryAPI.getAlerts(expiryWindowDays),
  })
}

// ── Pre-flight check (used by consultation) ───────────────────────────────────

export function useCheckAvailability(): UseMutationResult<
  StockAvailabilityIssue[],
  unknown,
  DispenseLine[]
> {
  return useMutation({
    mutationFn: (lines) => inventoryAPI.checkAvailability(lines),
  })
}

// ── Legacy named exports — kept so the in-progress legacy page still compiles.
// Remove after Sprint 2 page rewrite.
export const useInventoryList = useInventoryItems
export const useCreateInventory = useCreateInventoryItem
export const useUpdateInventory = useUpdateInventoryItem
export const useDeleteInventory = useDeleteInventoryItem
