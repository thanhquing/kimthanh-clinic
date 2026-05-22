from fastapi import WebSocket
from typing import Dict, List

class ConnectionManager:
    def __init__(self):
        # Dictionary mapping doctor_id to a list of active websocket connections
        self.active_connections: Dict[int, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, doctor_id: int):
        await websocket.accept()
        if doctor_id not in self.active_connections:
            self.active_connections[doctor_id] = []
        self.active_connections[doctor_id].append(websocket)

    def disconnect(self, websocket: WebSocket, doctor_id: int):
        if doctor_id in self.active_connections:
            if websocket in self.active_connections[doctor_id]:
                self.active_connections[doctor_id].remove(websocket)
            if len(self.active_connections[doctor_id]) == 0:
                del self.active_connections[doctor_id]

    async def broadcast_queue_update(self, doctor_id: int, message: dict = None):
        if message is None:
            message = {"type": "QUEUE_UPDATED", "doctor_id": doctor_id}
            
        if doctor_id in self.active_connections:
            # Send message to all connected TVs for this doctor
            disconnected = []
            for connection in self.active_connections[doctor_id]:
                try:
                    await connection.send_json(message)
                except Exception:
                    # If sending fails, connection is probably dead
                    disconnected.append(connection)
            
            # Clean up dead connections
            for conn in disconnected:
                self.disconnect(conn, doctor_id)

manager = ConnectionManager()
