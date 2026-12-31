import { createHash, createHmac } from "node:crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET = "902-ads-media";
const PNG_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=";

function sha256(value: Uint8Array | string): string {
  return createHash("sha256").update(value).digest("hex");
}

function signedHeaders(method: string, url: URL, payloadHash: string, accessKeyId: string, secretAccessKey: string, region: string, contentType?: string): Record<string, string> {
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const values: Record<string, string> = { host: url.host, "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate };
  if (contentType) values["content-type"] = contentType;
  const names = Object.keys(values).sort();
  // SigV4 CanonicalHeaders must end in a newline. The following separator
  // before SignedHeaders is a second newline, as required by AWS4.
  const canonicalHeaders = names.map((name) => `${name}:${values[name].trim()}\n`).join("");
  const signedNames = names.join(";");
  const canonicalRequest = [method, url.pathname, url.search.slice(1), canonicalHeaders, signedNames, payloadHash].join("\n");
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(new TextEncoder().encode(canonicalRequest))].join("\n");
  const dateKey = createHmac("sha256", `AWS4${secretAccessKey}`).update(dateStamp).digest();
  const regionKey = createHmac("sha256", dateKey).update(region).digest();
  const serviceKey = createHmac("sha256", regionKey).update("s3").digest();
  const signingKey = createHmac("sha256", serviceKey).update("aws4_request").digest();
  const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");
  return { "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate, authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedNames}, Signature=${signature}`, ...(contentType ? { "content-type": contentType } : {}) };
}

function objectUrl(endpoint: string, key: string): URL {
  const url = new URL(endpoint);
  if (url.protocol !== "https:") throw new Error("Storage endpoint must use HTTPS");
  url.pathname = `/${BUCKET}/${key.split("/").map(encodeURIComponent).join("/")}`;
  url.search = "";
  return url;
}

async function s3Request(method: "PUT" | "GET" | "DELETE", url: URL, body: Uint8Array | undefined, env: { accessKeyId: string; secretAccessKey: string; region: string }): Promise<Response> {
  const payloadHash = sha256(body ?? new Uint8Array());
  const contentType = method === "PUT" ? "image/png" : undefined;
  const headers = signedHeaders(method, url, payloadHash, env.accessKeyId, env.secretAccessKey, env.region, contentType);
  return fetch(url.toString(), { method, headers, body: body ? new Uint8Array(body).buffer : undefined });
}

export async function GET(): Promise<Response> {
  const json = (body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
  const { env: workerEnv } = await getCloudflareContext({ async: true });
  const bindings = workerEnv as Record<string, unknown>;
  if (bindings.APP_ENV !== "preview") return json({ error: "Not found" }, 404);
  const accessKeyId = typeof bindings.AWS_ACCESS_KEY_ID === "string" ? bindings.AWS_ACCESS_KEY_ID.trim() : undefined;
  const secretAccessKey = typeof bindings.AWS_SECRET_ACCESS_KEY === "string" ? bindings.AWS_SECRET_ACCESS_KEY.trim() : undefined;
  const endpoint = typeof bindings.AWS_ENDPOINT_URL_S3 === "string" ? bindings.AWS_ENDPOINT_URL_S3.trim() : undefined;
  const region = typeof bindings.AWS_REGION === "string" ? bindings.AWS_REGION.trim() : undefined;
  const missing = [!accessKeyId && "AWS_ACCESS_KEY_ID", !secretAccessKey && "AWS_SECRET_ACCESS_KEY", !endpoint && "AWS_ENDPOINT_URL_S3", !region && "AWS_REGION"].filter(Boolean);
  if (missing.length) return json({ ok: false, stage: "configuration", missing }, 503);
  const env = { accessKeyId: accessKeyId!, secretAccessKey: secretAccessKey!, region: region! };
  const key = `smoke-tests/${crypto.randomUUID()}.png`;
  const bytes = Uint8Array.from(atob(PNG_BASE64), (character) => character.charCodeAt(0));
  const url = objectUrl(endpoint!, key);
  try {
    const upload = await s3Request("PUT", url, bytes, env);
    if (!upload.ok) return json({ ok: false, stage: "upload", status: upload.status, detail: (await upload.text()).slice(0, 300) }, 502);
    const download = await s3Request("GET", url, undefined, env);
    if (!download.ok) {
      const detail = (await download.text()).slice(0, 300);
      await s3Request("DELETE", url, undefined, env).catch(() => undefined);
      return json({ ok: false, stage: "download", status: download.status, detail }, 502);
    }
    const received = new Uint8Array(await download.arrayBuffer());
    const matches = received.length === bytes.length && received.every((value, index) => value === bytes[index]);
    const cleanup = await s3Request("DELETE", url, undefined, env);
    return json({ ok: matches, upload: "passed", download: matches ? "passed" : "failed", image_type: "image/png", bytes_written: bytes.length, bytes_read: received.length, cleanup: cleanup.ok ? "passed" : "failed" }, matches ? 200 : 502);
  } catch (error) {
    return json({ ok: false, stage: "request", detail: error instanceof Error ? error.message.slice(0, 300) : "Unknown storage request error" }, 502);
  }
}
