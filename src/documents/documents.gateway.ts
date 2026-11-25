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
  namespace: '/documents',
  cors: {
    origin: allowOrigins,
    credentials: true,
  },
})
export class DocumentsGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit
{
  @WebSocketServer()
  server: Server;

  private logger = new Logger(DocumentsGateway.name);

  afterInit() {
    this.logger.log('Documents WebSocket Gateway Initialized (Single Server)');
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  notifyDocumentUpdated(documentId: string) {
    this.server.emit('documents:updated', {
      documentId,
      timeStamp: new Date().toISOString(),
    });
  }
}
