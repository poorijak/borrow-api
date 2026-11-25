import type { Server } from 'socket.io';
import { DocumentsGateway } from './documents.gateway';

describe('Documents gateway', () => {
  it('emits the document ID and timestamp to the UI', () => {
    const gateway = new DocumentsGateway();
    const emit = jest.fn();
    gateway.server = { emit } as unknown as Server;
    gateway.notifyDocumentUpdated('doc');
    expect(emit).toHaveBeenCalledWith('documents:updated', {
      documentId: 'doc',
      timeStamp: expect.any(String),
    });
  });
});
