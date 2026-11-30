import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdtemp, open, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { PrismaClient } from "@mediahub/database";
import { Worker } from "bullmq";
import IORedis from "ioredis";
import ffprobePath from "ffprobe-static";

const redis = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", { maxRetriesPerRequest: null });
const db = new PrismaClient();
const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT ?? "http://localhost:9000",
  region: process.env.S3_REGION ?? "us-east-1",
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "mediahub",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "mediahub_dev_secret",
  },
});
const bucket = process.env.S3_BUCKET ?? "mediahub";
const MAX_BYTES = 500 * 1024 * 1024;
const MIME_FORMAT: Record<string, string[]> = {
  "video/mp4": ["mp4", "mov"],
  "video/quicktime": ["mov"],
  "video/webm": ["webm"],
  "video/x-matroska": ["matroska", "webm"],
  "video/x-msvideo": ["avi"],
};
const videoMetadata = `-v error -protocol_whitelist file,pipe -show_format -show_streams -of json`.split(" ");

function probe(filePath: string): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    if (!ffprobePath) return reject(new Error("ffprobe binary is not available"));
    const child = spawn(ffprobePath, [...videoMetadata, filePath], { shell: false, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    let errors = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), 30_000);
    child.stdout.setEncoding("utf8").on("data", chunk => {
      output += chunk;
      if (output.length > 1_000_000) child.kill("SIGKILL");
    });
    child.stderr.setEncoding("utf8").on("data", chunk => { errors += chunk.slice(0, 4000); });
    child.once("error", error => { clearTimeout(timer); reject(error); });
    child.once("close", code => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`ffprobe failed: ${errors.slice(0, 300)}`));
      try { resolve(JSON.parse(output) as Record<string, unknown>); }
      catch { reject(new Error("ffprobe returned invalid metadata")); }
    });
  });
}

async function headBytes(filePath: string) {
  const file = await open(filePath, "r");
  try {
    const buffer = Buffer.alloc(512);
    const { bytesRead } = await file.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead);
  } finally { await file.close(); }
}
function validSignature(bytes: Buffer) {
  return (bytes.length >= 12 && bytes.toString("ascii", 4, 8) === "ftyp")
    || (bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])))
    || (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "AVI ")
    || (bytes.length >= 188 && bytes[0] === 0x47);
}
async function sha256(filePath: string) {
  const digest = createHash("sha256");
  for await (const part of createReadStream(filePath)) digest.update(part as Buffer);
  return digest.digest("hex");
}

const worker = new Worker("media.probe", async job => {
  const asset = await db.mediaAsset.findUnique({ where: { id: job.data.assetId } });
  if (!asset) return;
  const folder = await mkdtemp(path.join(tmpdir(), "mediahub-"));
  const local = path.join(folder, "original.bin");
  try {
    if (asset.sizeBytes > BigInt(MAX_BYTES)) throw new Error("File exceeds worker limit");
    const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: asset.objectKey }));
    if (!object.Body) throw new Error("Object body is missing");
    await pipeline(object.Body as Readable, createWriteStream(local, { flags: "wx" }));
    const info = await stat(local);
    if (info.size !== Number(asset.sizeBytes) || info.size > MAX_BYTES) throw new Error("Stored file size is invalid");
    if (!validSignature(await headBytes(local))) throw new Error("Unsupported file signature");
    const metadata = await probe(local);
    const streams = Array.isArray(metadata.streams) ? metadata.streams as Array<Record<string, unknown>> : [];
    const video = streams.find(stream => stream.codec_type === "video");
    if (!video || typeof video.width !== "number" || typeof video.height !== "number") throw new Error("No valid video stream found");
    const format = metadata.format as Record<string, unknown> | undefined;
    const detectedFormats = String(format?.format_name ?? "").split(",");
    if (!MIME_FORMAT[asset.mimeType]?.some(name => detectedFormats.includes(name))) throw new Error("Declared MIME does not match detected container");
    const durationSeconds = Number(format?.duration ?? video.duration ?? 0);
    if (!Number.isFinite(durationSeconds) || durationSeconds <= 0 || durationSeconds > 8 * 60 * 60) throw new Error("Video duration outside supported range");
    await db.mediaAsset.update({
      where: { id: asset.id },
      data: { status: "ready", durationMs: Math.round(durationSeconds * 1000), width: video.width, height: video.height, checksum: await sha256(local) },
    });
  } catch (error) {
    await db.mediaAsset.update({ where: { id: asset.id }, data: { status: "failed" } });
    throw error;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}, {
  connection: redis,
  concurrency: 2,
  limiter: { max: 10, duration: 1000 },
});

worker.on("failed", (job, error) => console.error(JSON.stringify({ event: "media_job_failed", jobId: job?.id, assetId: job?.data?.assetId, message: error.message })));
worker.on("error", error => console.error(JSON.stringify({ event: "media_worker_error", message: error.message })));
const shutdown = async () => {
  await worker.close();
  await redis.quit();
  await db.$disconnect();
  s3.destroy();
};
process.once("SIGINT", () => { void shutdown().finally(() => process.exit(0)); });
process.once("SIGTERM", () => { void shutdown().finally(() => process.exit(0)); });
console.log("Media processing worker started.");
