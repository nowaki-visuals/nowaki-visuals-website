// Wasabi (S3-compatible) storage.
//
// Env (Vercel → Settings → Environment Variables; never commit the keys):
//   S3_BUCKET             bucket name, e.g. nowaki-galleries (private, no public access)
//   S3_REGION             e.g. ap-southeast-2 (Wasabi Sydney)
//   S3_ENDPOINT           e.g. https://s3.ap-southeast-2.wasabisys.com
//   S3_ACCESS_KEY_ID      Wasabi access key limited to this bucket
//   S3_SECRET_ACCESS_KEY
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client, S3ServiceException } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { assertSafeKey, attachment, READ_EXPIRES_S, signingTime, type Storage } from './types.ts';

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

export function createS3Storage(): Storage {
  const bucket = need('S3_BUCKET');
  const client = new S3Client({
    region: need('S3_REGION'),
    endpoint: need('S3_ENDPOINT'),
    credentials: { accessKeyId: need('S3_ACCESS_KEY_ID'), secretAccessKey: need('S3_SECRET_ACCESS_KEY') },
    // Newer AWS SDKs add checksum headers to every request by default. S3-compatible services
    // and browser PUTs to signed links don't need them, so only send them when required.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });

  return {
    driver: 's3',
    async signPut(key, contentType, opts = {}) {
      assertSafeKey(key);
      return getSignedUrl(client, new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }), {
        expiresIn: opts.expiresIn ?? 900,
      });
    },
    async signGet(key, opts = {}) {
      assertSafeKey(key);
      const cmd = new GetObjectCommand({
        Bucket: bucket,
        Key: key,
        ...(opts.downloadName ? { ResponseContentDisposition: attachment(opts.downloadName) } : {}),
      });
      return getSignedUrl(client, cmd, { expiresIn: opts.expiresIn ?? READ_EXPIRES_S, signingDate: signingTime() });
    },
    async get(key) {
      assertSafeKey(key);
      const r = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return Buffer.from(await r.Body!.transformToByteArray());
    },
    async put(key, body, contentType) {
      assertSafeKey(key);
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
          // Variants never change once written (new upload = new key), so browsers may cache them.
          CacheControl: 'private, max-age=31536000, immutable',
        }),
      );
    },
    async delete(key) {
      assertSafeKey(key);
      // One request per file: the batch DeleteObjects call needs a checksum header that
      // S3-compatible services handle inconsistently.
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
    async head(key) {
      assertSafeKey(key);
      try {
        const r = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        return { size: r.ContentLength ?? 0, contentType: r.ContentType };
      } catch (e) {
        if (e instanceof S3ServiceException && e.$metadata.httpStatusCode === 404) return null;
        throw e;
      }
    },
  };
}
