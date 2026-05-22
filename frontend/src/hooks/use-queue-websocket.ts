import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { API_BASE_URL } from '@/lib/api'

export function useQueueWebSocket(doctorId: string | number) {
  const queryClient = useQueryClient()
  const wsRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    if (!doctorId) return

    let reconnectTimeout: NodeJS.Timeout

    const connectWS = () => {
      const wsUrl = API_BASE_URL.replace('http', 'ws') + `/ws/queue/${doctorId}`
      const ws = new WebSocket(wsUrl)

      ws.onopen = () => {
        console.log(`Connected to Queue WebSocket for doctor ${doctorId}`)
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          if (data.type === 'QUEUE_UPDATED') {
            // Immediately invalidate and refetch data
            queryClient.invalidateQueries({ queryKey: ['room-display', doctorId.toString()] })
          }
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error)
        }
      }

      ws.onclose = () => {
        console.log('Disconnected from Queue WebSocket, reconnecting in 3s...')
        reconnectTimeout = setTimeout(connectWS, 3000)
      }

      ws.onerror = (error) => {
        console.error('WebSocket Error:', error)
        ws.close()
      }

      wsRef.current = ws
    }

    connectWS()

    return () => {
      clearTimeout(reconnectTimeout)
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [doctorId, queryClient])

  return wsRef
}
