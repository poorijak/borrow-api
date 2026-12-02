import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  PutObjectCommandInput,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  BadGatewayException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Readable } from 'node:stream';
import sharp from 'sharp';

export interface UploadToR2Input {
  key: string;
  body: PutObjectCommandInput['Body'];
  contentType?: string;
  contentLength?: number;
  contentDisposition?: string;
  cacheControl?: string;
  metadata?: Record<string, string>;
}

export interface UploadToR2Result {
  key: string;
  publicUrl?: string;
}

@Injectable()
export class R2Service {
  private s3: S3Client;
  private bucket = process.env.R2_BUCKET;
  private readonly publicBaseUrl =
    process.env.R2_PUBLIC_BASE_URL?.trim().replace(/\/+$/, '');

  constructor() {
    const accountId = process.env.R2_ACCOUNT_ID;
    this.s3 = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
      },
    });
  }

  async getFolderPrefix(folderName: string) {
    return await this.s3.send(
      new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: folderName,
        MaxKeys: 1,
      }),
    );
  }

  async uploadProcessedImage(file: Express.Multer.File) {
    const key = `image/${randomUUID()}.webp`;

    const optimizedBuffer = await sharp(file.buffer)
      .resize(1280, 720, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 80 })
      .toBuffer();

    const cmd = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: 'image/webp',
      Body: optimizedBuffer,
      CacheControl: 'public  , max-age=3156000 , immutable',
    });

    await this.s3.send(cmd);

    return {
      key,
    };
  }

  async uploadDocument(input: UploadToR2Input): Promise<UploadToR2Result> {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
        ContentLength: input.contentLength,
        ContentDisposition: input.contentDisposition,
        CacheControl: input.cacheControl,
        Metadata: input.metadata,
      }),
    );

    return { key: input.key, publicUrl: this.getPublicUrl(input.key) };
  }

  async getObjectStream(key: string) {
    try {
      const object = await this.s3.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      if (!(object.Body instanceof Readable)) {
        throw new BadGatewayException('ไม่สามารถอ่านไฟล์จาก R2 ได้');
      }
      return { stream: object.Body, length: object.ContentLength };
    } catch (error: unknown) {
      if (
        error instanceof Error &&
        (error.name === 'NoSuchKey' ||
          (error as { $metadata?: { httpStatusCode?: number } }).$metadata
            ?.httpStatusCode === 404)
      ) {
        throw new NotFoundException('ไม่พบไฟล์ PDF ใน R2');
      }
      throw new BadGatewayException('ไม่สามารถโหลดไฟล์จาก R2 ได้');
    }
  }

  async deleteObject(key: string) {
    await this.s3.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
    return { success: true };
  }

  getPublicUrl(key: string): string | undefined {
    if (!this.publicBaseUrl) {
      return undefined;
    }

    const encodedKey = key.split('/').map(encodeURIComponent).join('/');

    return `${this.publicBaseUrl}/${encodedKey}`;
  }
}
