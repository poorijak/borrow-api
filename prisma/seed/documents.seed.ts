import { PrismaClient } from '@prisma/client';
import { createHash } from 'node:crypto';
import { R2Service } from '../../src/common/cloudflare/r2.service';

const equipmentTitles = [
  'CANON EOS R6',
  'CANON EOS R8',
  'DJI Ronin RS 3',
  'GOPRO HERO 9',
];

export async function seedDocuments(prisma: PrismaClient) {
  const r2 = new R2Service();

  for (const title of equipmentTitles) {
    const equipment = await prisma.equipment.findFirst({ where: { title } });
    if (!equipment) throw new Error(`Equipment not found: ${title}`);

    const result = await r2.getFolderPrefix(`document/${title}/`);
    const key = result.Contents?.[0]?.Key;
    if (!key) throw new Error(`Document not found in R2: document/${title}/`);

    const existing = await prisma.documents.findUnique({
      where: { storageKey: key },
    });
    if (existing) continue;

    const { stream } = await r2.getObjectStream(key);
    const hash = createHash('sha256');
    let sizeBytes = 0n;
    for await (const chunk of stream) {
      const buffer = Buffer.from(chunk);
      hash.update(buffer);
      sizeBytes += BigInt(buffer.length);
    }

    await prisma.documents.upsert({
      where: { storageKey: key },
      update: {},
      create: {
        title,
        originalFilename: key.split('/').pop()!,
        storageKey: key,
        mimeType: 'application/pdf',
        sizeBytes,
        fileHash: hash.digest('hex'),
        equipmentId: equipment.id,
        documentType: 'MANUFACTURER_MANUAL',
        status: 'UPLOADED',
      },
    });
  }
}
