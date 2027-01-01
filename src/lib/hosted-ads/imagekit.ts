import "server-only";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function validateHostedAdImage(file: File): Promise<string | null> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) return "Upload a JPG, PNG, or WebP image.";
  if (file.size < 1 || file.size > MAX_IMAGE_BYTES) return "Image must be smaller than 8 MB.";
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isJpeg = file.type === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = file.type === "image/png" && bytes.length === 8
    && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  const isWebp = file.type === "image/webp" && bytes.length === 12
    && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  if (!isJpeg && !isPng && !isWebp) return "The file contents do not match a supported image format.";
  return null;
}

export async function uploadHostedAdImage(file: File, userId: string): Promise<{ fileId: string; url: string }> {
  const publicKey = process.env.IMAGEKIT_PUBLIC_KEY?.trim();
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY?.trim();
  const endpoint = process.env.IMAGEKIT_URL_ENDPOINT?.trim();
  if (!publicKey || !privateKey || !endpoint) throw new Error("Image uploads are temporarily unavailable.");

  const body = new FormData();
  body.set("file", file, file.name || "hosted-ad");
  body.set("fileName", `ad-${crypto.randomUUID()}`);
  body.set("folder", `/hosted-ads/${userId}`);
  body.set("useUniqueFileName", "true");
  body.set("isPrivateFile", "false");
  body.set("tags", "chiptrakk-hosted-ad");

  const authorization = Buffer.from(`${privateKey}:`).toString("base64");
  const response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
    method: "POST",
    headers: { authorization: `Basic ${authorization}` },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error("Image upload failed. Please try again.");
  const result = await response.json() as { fileId?: unknown; url?: unknown; fileType?: unknown; size?: unknown };
  if (typeof result.fileId !== "string" || typeof result.url !== "string"
    || result.fileType !== "image" || typeof result.size !== "number" || result.size > MAX_IMAGE_BYTES) {
    throw new Error("ImageKit returned an invalid upload result.");
  }
  const parsedUrl = new URL(result.url);
  const configuredEndpoint = new URL(endpoint);
  if (parsedUrl.protocol !== "https:" || parsedUrl.hostname !== configuredEndpoint.hostname) {
    throw new Error("ImageKit returned an unexpected image URL.");
  }
  return { fileId: result.fileId, url: parsedUrl.href };
}

export async function deleteHostedAdImage(fileId: string): Promise<void> {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY?.trim();
  if (!privateKey) return;
  const response = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
    headers: { authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok && response.status !== 404) {
    console.error("ImageKit cleanup failed", response.status);
  }
}
