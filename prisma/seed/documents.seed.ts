import { PrismaClient } from '@prisma/client';
import { createHash } from 'node:crypto';
import { Queue } from 'bullmq';
import {
  GetObjectCommand,
  ListObjectsV2Command,
  S3Client,
} from '@aws-sdk/client-s3';

const equipmentTitles = [
  'CANON EOS R6',
  'CANON EOS R8',
  'DJI Ronin RS 3',
  'GOPRO HERO 9',
];

export async function seedDocuments(prisma: PrismaClient) {
  const queue = new Queue('document-rag', {
    connection: {
      host: process.env.REDIS_HOST ?? 'localhost',
      port: Number(process.env.REDIS_PORT ?? 6379),
    },
  });
  const r2 = new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });

  try {
    for (const title of equipmentTitles) {
      const equipment = await prisma.equipment.findFirst({ where: { title } });
      if (!equipment) throw new Error(`Equipment not found: ${title}`);

      const result = await r2.send(
        new ListObjectsV2Command({
          Bucket: process.env.R2_BUCKET,
          Prefix: `document/${title}/`,
          MaxKeys: 1,
        }),
      );
      const key = result.Contents?.[0]?.Key;
      if (!key) throw new Error(`Document not found in R2: document/${title}/`);

      const existing = await prisma.documents.findUnique({
        where: { storageKey: key },
      });
      if (existing) {
        if (existing.status === 'UPLOADED') {
          await queue.add(
            'processing-document',
            { documentId: existing.id },
            {
              jobId: `pdf-${existing.id}`,
            },
          );
        }
        continue;
      }

      const { Body } = await r2.send(
        new GetObjectCommand({
          Bucket: process.env.R2_BUCKET,
          Key: key,
        }),
      );
      if (!Body) throw new Error(`Empty R2 response for: ${key}`);
      const buffer = await Body.transformToByteArray();
      const sizeBytes = BigInt(buffer.length);

      const document = await prisma.documents.upsert({
        where: { storageKey: key },
        update: {},
        create: {
          title,
          originalFilename: key.split('/').pop()!,
          storageKey: key,
          mimeType: 'application/pdf',
          sizeBytes,
          fileHash: createHash('sha256').update(buffer).digest('hex'),
          equipmentId: equipment.id,
          documentType: 'MANUFACTURER_MANUAL',
          status: 'UPLOADED',
        },
      });
      await queue.add(
        'processing-document',
        { documentId: document.id },
        {
          jobId: `pdf-${document.id}`,
        },
      );
    }
  } finally {
    await queue.close();
    r2.destroy();
  }
}
