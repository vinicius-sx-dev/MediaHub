import { S3Client, HeadBucketCommand, CreateBucketCommand } from "@aws-sdk/client-s3";

const bucket = process.env.S3_BUCKET ?? "mediahub";
const client = new S3Client({
  endpoint: process.env.S3_ENDPOINT ?? "http://localhost:9000",
  region: process.env.S3_REGION ?? "us-east-1",
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "mediahub",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "mediahub_dev_secret",
  },
});
try {
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
    console.log(`Bucket ${bucket} já acessível.`);
  } catch (error) {
    if (error.$metadata?.httpStatusCode !== 404) throw error;
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
    console.log(`Bucket ${bucket} criado. Verifique sua política de acesso e CORS antes do uso.`);
  }
} catch (error) {
  console.error(`Não foi possível preparar o armazenamento (${error.name ?? "erro"}). Verifique serviço, credenciais e permissões.`);
  process.exitCode = 1;
} finally { client.destroy(); }
