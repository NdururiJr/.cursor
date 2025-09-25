import { Server as SocketIOServer } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { SocketEvents } from '../types';

export class SocketService {
  private io: SocketIOServer;

  constructor(server: HTTPServer) {
    this.io = new SocketIOServer(server, {
      cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        methods: ["GET", "POST"],
        credentials: true
      }
    });

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.io.on('connection', (socket) => {
      console.log('Client connected:', socket.id);

      // Join user to specific rooms based on their role
      socket.on('join:room', (data: { room: string; userId: string }) => {
        socket.join(data.room);
        console.log(`User ${data.userId} joined room: ${data.room}`);
      });

      // Leave room
      socket.on('leave:room', (data: { room: string }) => {
        socket.leave(data.room);
        console.log(`Client left room: ${data.room}`);
      });

      // Handle disconnection
      socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
      });
    });
  }

  /**
   * Emit event to all connected clients
   */
  emit<K extends keyof SocketEvents>(event: K, data: SocketEvents[K]): void {
    this.io.emit(event, data);
  }

  /**
   * Emit event to specific room
   */
  emitToRoom<K extends keyof SocketEvents>(room: string, event: K, data: SocketEvents[K]): void {
    this.io.to(room).emit(event, data);
  }

  /**
   * Emit event to specific user
   */
  emitToUser<K extends keyof SocketEvents>(userId: string, event: K, data: SocketEvents[K]): void {
    this.io.to(`user:${userId}`).emit(event, data);
  }

  /**
   * Emit event to cashiers
   */
  emitToCashiers<K extends keyof SocketEvents>(event: K, data: SocketEvents[K]): void {
    this.io.to('cashiers').emit(event, data);
  }

  /**
   * Emit event to managers
   */
  emitToManagers<K extends keyof SocketEvents>(event: K, data: SocketEvents[K]): void {
    this.io.to('managers').emit(event, data);
  }

  /**
   * Emit event to drivers
   */
  emitToDrivers<K extends keyof SocketEvents>(event: K, data: SocketEvents[K]): void {
    this.io.to('drivers').emit(event, data);
  }

  /**
   * Get connected clients count
   */
  getConnectedClients(): number {
    return this.io.engine.clientsCount;
  }

  /**
   * Get clients in specific room
   */
  getClientsInRoom(room: string): number {
    const roomSockets = this.io.sockets.adapter.rooms.get(room);
    return roomSockets ? roomSockets.size : 0;
  }

  /**
   * Broadcast order update to relevant parties
   */
  broadcastOrderUpdate(orderId: string, status: string, data: any): void {
    // Notify cashiers
    this.emitToCashiers('order:updated', { orderId, status });
    
    // Notify managers
    this.emitToManagers('order:updated', { orderId, status });
    
    // Notify specific order room
    this.emitToRoom(`order:${orderId}`, 'order:updated', { orderId, status });
  }

  /**
   * Broadcast payment update
   */
  broadcastPaymentUpdate(orderId: string, status: string, data: any): void {
    // Notify cashiers
    this.emitToCashiers('payment:updated', { orderId, status, ...data });
    
    // Notify managers
    this.emitToManagers('payment:updated', { orderId, status, ...data });
    
    // Notify specific order room
    this.emitToRoom(`order:${orderId}`, 'payment:updated', { orderId, status, ...data });
  }

  /**
   * Broadcast delivery update
   */
  broadcastDeliveryUpdate(orderId: string, status: string, data: any): void {
    // Notify drivers
    this.emitToDrivers('delivery:updated', { orderId, status, ...data });
    
    // Notify managers
    this.emitToManagers('delivery:updated', { orderId, status, ...data });
    
    // Notify specific order room
    this.emitToRoom(`order:${orderId}`, 'delivery:updated', { orderId, status, ...data });
  }
}
