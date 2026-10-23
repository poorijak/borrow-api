import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

const allowOrigins = [
  'http://localhost:3000',
  process.env.FRONTEND_DEV_URL,
  process.env.FRONTEND_DOMAIN,
].filter(Boolean) as string[];

@WebSocketGateway({
  cors: {
    origin: allowOrigins,
    credentials: true,
  },
  namespace: '/laboratory',
})
export class LaboratoryGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit
{
  @WebSocketServer()
  server: Server;

  private logger = new Logger(LaboratoryGateway.name);

  afterInit() {
    this.logger.log('Laboratory WebSocket Gateway Initialized (Single Server)');
  }

  handleConnection(client: Socket, ...args: any[]) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  notifyLaboratory(labId?: string) {
    this.server.emit('laboratory:updated', {
      labId,
      timeStamp: new Date().toISOString(),
    });
  }
}
