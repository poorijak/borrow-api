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
  namespace: '/approval',
})
export class ApprovalGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit
{
  @WebSocketServer()
  server: Server;

  private logger = new Logger(ApprovalGateway.name);

  afterInit() {
    this.logger.log('Approval WebSocket Gateway Initialized (Single Server)');
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  notifyApprovalUpdated(requestId: string) {
    this.server.emit('approval:updated', {
      requestId,
      timeStamp: new Date().toISOString(),
    });
  }
}
