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
  namespace: '/category',
})
export class CategoryGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private logger = new Logger(CategoryGateway.name);

  afterInit() {
    this.logger.log('Category WebSocket Gateway Initialized (Single Server)');
  }

  handleConnection(client: Socket, ...args: any[]) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  notifyCategoryUpdated(categoryId: string) {
    console.log('main category', categoryId);

    this.server.emit('category:updated', {
      categoryId,
      timeStamp: new Date().toISOString(),
    });
  }

  notifySubCategoryUpdate(subCategoryId: string) {
    console.log('sub category', subCategoryId);

    this.server.emit('category:subCategory:updated', {
      subCategoryId,
      timeStamp: new Date().toISOString(),
    });
  }
}
