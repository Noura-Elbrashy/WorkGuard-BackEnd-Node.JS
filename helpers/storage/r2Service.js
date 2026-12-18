const {
  PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand, DeleteObjectsCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { r2, bucket } = require('../../config/r2');

const PUT_TTL = 300;
const GET_TTL = 60;

const presignPut = ({ key, contentType, size }) =>
  getSignedUrl(
    r2(),
    new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType, ContentLength: size }),
    { expiresIn: PUT_TTL, signableHeaders: new Set(['content-type', 'content-length']) }
  );

const presignGet = ({ key, filename, mime, inline = false }) =>
  getSignedUrl(
    r2(),
    new GetObjectCommand({
      Bucket: bucket(), Key: key,
      ResponseContentType: mime,
      ResponseContentDisposition: `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(filename || 'file')}`,
    }),
    { expiresIn: GET_TTL }
  );

async function head(key) {
  try {
    const r = await r2().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return { size: r.ContentLength, type: r.ContentType };
  } catch (e) {
    if (e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404) return null;
    throw e;
  }
}

async function firstBytes(key, n = 16) {
  const r = await r2().send(new GetObjectCommand({ Bucket: bucket(), Key: key, Range: `bytes=0-${n - 1}` }));
  return Buffer.from(await r.Body.transformToByteArray());
}

const deleteObject = (key) =>
  key ? r2().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key })) : Promise.resolve();

async function deleteMany(keys) {
  for (let i = 0; i < keys.length; i += 1000) {
    await r2().send(new DeleteObjectsCommand({
      Bucket: bucket(),
      Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })), Quiet: true },
    }));
  }
}

module.exports = { presignPut, presignGet, head, firstBytes, deleteObject, deleteMany };