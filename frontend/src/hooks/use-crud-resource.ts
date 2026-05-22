import { useState, useEffect, useCallback } from 'react'

export interface CrudState<T> {
  items: T[]
  isLoading: boolean
  error: string | null
  totalCount: number
}

export interface CrudAPI<T, TSearchParams = any, TCreate = any, TUpdate = any> {
  getAll: (params?: TSearchParams) => Promise<T[]>
  getById: (id: string) => Promise<T>
  create: (data: TCreate) => Promise<T>
  update: (id: string, data: TUpdate) => Promise<T>
  delete: (id: string) => Promise<void>
}

export function useCrudResource<
  T extends { id?: string | number },
  TSearchParams = any,
  TCreate = any,
  TUpdate = any
>(
  apiClient: CrudAPI<T, TSearchParams, TCreate, TUpdate>,
  resourceName: string
) {
  const [state, setState] = useState<CrudState<T>>({
    items: [],
    isLoading: false,
    error: null,
    totalCount: 0
  })

  const fetchItems = useCallback(async (params?: TSearchParams) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      const data = await apiClient.getAll(params)
      setState({
        items: data,
        isLoading: false,
        error: null,
        totalCount: data.length
      })
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : `Failed to fetch ${resourceName}s`
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
    }
  }, [apiClient, resourceName])

  const createItem = useCallback(async (itemData: TCreate) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      
      const newItem = await apiClient.create(itemData)
      
      setState(prev => ({
        ...prev,
        items: [...prev.items, newItem],
        isLoading: false,
        totalCount: prev.totalCount + 1
      }))
      
      return newItem
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : `Failed to create ${resourceName}`
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
      throw error
    }
  }, [apiClient, resourceName])

  const updateItem = useCallback(async (id: string, itemData: TUpdate) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      
      const updatedItem = await apiClient.update(id, itemData)
      
      setState(prev => ({
        ...prev,
        items: prev.items.map(item => 
          String(item.id) === String(id) ? updatedItem : item
        ),
        isLoading: false
      }))
      
      return updatedItem
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : `Failed to update ${resourceName}`
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
      throw error
    }
  }, [apiClient, resourceName])

  const deleteItem = useCallback(async (id: string) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      
      await apiClient.delete(id)
      
      setState(prev => ({
        ...prev,
        items: prev.items.filter(item => String(item.id) !== String(id)),
        isLoading: false,
        totalCount: prev.totalCount - 1
      }))
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : `Failed to delete ${resourceName}`
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
      throw error
    }
  }, [apiClient, resourceName])

  const getItemById = useCallback(async (id: string) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      
      const item = await apiClient.getById(id)
      
      setState(prev => ({ ...prev, isLoading: false }))
      
      return item
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : `Failed to fetch ${resourceName}`
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
      throw error
    }
  }, [apiClient, resourceName])

  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }))
  }, [])

  // Load items on mount
  useEffect(() => {
    fetchItems()
  }, [fetchItems])

  return {
    items: state.items,
    isLoading: state.isLoading,
    error: state.error,
    totalCount: state.totalCount,
    fetchItems,
    createItem,
    updateItem,
    deleteItem,
    getItemById,
    clearError
  }
}
