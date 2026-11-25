import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { DocumentProducer } from './document.producer';

jest.mock('@nestjs/bullmq', () => ({ InjectQueue: () => jest.fn() }));

describe('Document job retry', () => {
  const fixture = (failed = true) => {
    const job = {
      isFailed: jest.fn().mockResolvedValue(failed),
      retry: jest.fn().mockResolvedValue(undefined),
    };
    const queue = {
      getJob: jest.fn().mockResolvedValue(job),
      retryJobs: jest.fn(),
    };
    return {
      job,
      queue,
      producer: new DocumentProducer(queue as unknown as Queue),
    };
  };

  it('retries only the job belonging to the requested document', async () => {
    const { producer, job, queue } = fixture();
    await expect(producer.retryJob('doc')).resolves.toEqual({
      status: 'success',
      documentId: 'doc',
    });
    expect(queue.getJob).toHaveBeenCalledWith('pdf-doc');
    expect(job.retry).toHaveBeenCalledTimes(1);
    expect(queue.retryJobs).not.toHaveBeenCalled();
  });

  it('rejects a missing job', async () => {
    const { producer, job, queue } = fixture();
    queue.getJob.mockResolvedValue(undefined);
    await expect(producer.retryJob('doc')).rejects.toThrow(NotFoundException);
    expect(job.retry).not.toHaveBeenCalled();
    expect(queue.retryJobs).not.toHaveBeenCalled();
  });

  it('rejects a job that has not failed', async () => {
    const { producer, job, queue } = fixture(false);
    await expect(producer.retryJob('doc')).rejects.toThrow(ConflictException);
    expect(job.retry).not.toHaveBeenCalled();
    expect(queue.retryJobs).not.toHaveBeenCalled();
  });
});
