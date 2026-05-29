import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationResult,
  UseQueryResult,
} from '@tanstack/react-query'

export interface ResourceAPI<T, TList, TParams, TCreate, TUpdate> {
  getAll: (params?: TParams) => Promise<TList>
  getById?: (id: string) => Promise<T>
  create: (data: TCreate) => Promise<T>
  update: (id: string | number, data: TUpdate) => Promise<T>
  delete: (id: string | number) => Promise<unknown>
}

export interface ResourceKeys {
  all: readonly unknown[]
  list: (params?: Record<string, unknown>) => readonly unknown[]
  detail: (id: string | number) => readonly unknown[]
}

/**
 * Factory that wraps a CRUD-shaped API client in React Query hooks.
 *
 * Returned hooks:
 *   - `useList(params?)`   → useQuery
 *   - `useDetail(id)`      → useQuery (enabled iff id is truthy)
 *   - `useCreate()`        → useMutation; invalidates list on success
 *   - `useUpdate()`        → useMutation; invalidates list + matching detail
 *   - `useDelete()`        → useMutation; invalidates list + removes matching detail
 *
 * Consumers get RQ-native shapes (`data`, `isPending`, `mutate`, …).
 */
export function createResourceHooks<
  T extends { id?: string | number },
  TList = T[],
  TParams = unknown,
  TCreate = unknown,
  TUpdate = unknown,
>(
  api: ResourceAPI<T, TList, TParams, TCreate, TUpdate>,
  keys: ResourceKeys,
) {
  function useList(
    params?: TParams,
    options?: { enabled?: boolean },
  ): UseQueryResult<TList> {
    return useQuery({
      queryKey: keys.list(params as Record<string, unknown> | undefined),
      queryFn: () => api.getAll(params),
      enabled: options?.enabled ?? true,
    })
  }

  function useDetail(
    id: string | number | undefined | null,
    options?: { enabled?: boolean },
  ): UseQueryResult<T> {
    return useQuery({
      queryKey: id != null ? keys.detail(id) : ['__disabled__'],
      queryFn: () => {
        if (!api.getById) throw new Error('getById not supported for this resource')
        return api.getById(String(id))
      },
      enabled: (options?.enabled ?? true) && id != null && !!api.getById,
    })
  }

  function useCreate(): UseMutationResult<T, unknown, TCreate> {
    const qc = useQueryClient()
    return useMutation({
      mutationFn: (data: TCreate) => api.create(data),
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: keys.all })
      },
    })
  }

  function useUpdate(): UseMutationResult<T, unknown, { id: string | number; data: TUpdate }> {
    const qc = useQueryClient()
    return useMutation({
      mutationFn: ({ id, data }: { id: string | number; data: TUpdate }) => api.update(id, data),
      onSuccess: (_result, variables) => {
        qc.invalidateQueries({ queryKey: keys.all })
        qc.invalidateQueries({ queryKey: keys.detail(variables.id) })
      },
    })
  }

  function useDelete(): UseMutationResult<unknown, unknown, string | number> {
    const qc = useQueryClient()
    return useMutation({
      mutationFn: (id: string | number) => api.delete(id),
      onSuccess: (_result, id) => {
        qc.invalidateQueries({ queryKey: keys.all })
        qc.removeQueries({ queryKey: keys.detail(id) })
      },
    })
  }

  return { useList, useDetail, useCreate, useUpdate, useDelete }
}
