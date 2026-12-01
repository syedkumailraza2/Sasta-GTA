// Uploads the optimized game assets (public/assets) to a Cloudflare R2 bucket.
//
//   npm run assets:upload            # upload new/changed files
//   npm run assets:upload -- --cors  # also set the bucket's CORS rules (needs an Admin Read & Write token)
//
// Reads these from the environment or .env.local (never commit them):
//   R2_ACCOUNT_ID         Cloudflare account ID (dashboard → R2 → right-hand panel)
//   R2_ACCESS_KEY_ID      R2 API token access key  (R2 → Manage API tokens)
//   R2_SECRET_ACCESS_KEY  R2 API token secret
//   R2_BUCKET             bucket name, e.g. "sasta-gta"
//   R2_PREFIX             folder inside the bucket, default "v1". Files are cached for a year (immutable), so
//                         when assets change, upload to a new prefix (v2…) and point VITE_ASSET_BASE_URL at it.
//   R2_CORS_ORIGINS       for --cors: comma-separated site origins allowed to load assets,
//                         e.g. "https://gta.example.com,http://localhost:5173"
//
// Objects land at <bucket>/<prefix>/assets/..., so set VITE_ASSET_BASE_URL=<public bucket URL>/<prefix>.
import { AwsClient } from "aws4fetch";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const env = (k, d) => process.env[k] || d;
const missing = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"].filter((k) => !process.env[k]);
if (missing.length) { console.error(`Missing ${missing.join(", ")} (set them in .env.local)`); process.exit(1); }

const bucket = env("R2_BUCKET"), prefix = env("R2_PREFIX", "v1").replace(/^\/+|\/+$/g, "");
const endpoint = `https://${env("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com/${bucket}`;
const r2 = new AwsClient({ accessKeyId: env("R2_ACCESS_KEY_ID"), secretAccessKey: env("R2_SECRET_ACCESS_KEY"), service: "s3", region: "auto" });

const TYPES = { ".glb": "model/gltf-binary", ".mp3": "audio/mpeg", ".md": "text/markdown; charset=utf-8", ".js": "text/javascript", ".json": "application/json" };
const ROOT = "public";
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const files = walk(path.join(ROOT, "assets"));
const enc = (key) => key.split("/").map(encodeURIComponent).join("/");

if (process.argv.includes("--cors")) {
  const origins = env("R2_CORS_ORIGINS", "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!origins.length) { console.error("--cors needs R2_CORS_ORIGINS"); process.exit(1); }
  const xml = `<CORSConfiguration>${`<CORSRule>${origins.map((o) => `<AllowedOrigin>${o}</AllowedOrigin>`).join("")}<AllowedMethod>GET</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedHeader>*</AllowedHeader><MaxAgeSeconds>86400</MaxAgeSeconds></CORSRule>`}</CORSConfiguration>`;
  const res = await r2.fetch(`${endpoint}?cors`, { method: "PUT", body: xml, headers: { "Content-Type": "application/xml", "Content-MD5": crypto.createHash("md5").update(xml).digest("base64") } });
  if (!res.ok) { console.error("CORS update failed:", res.status, await res.text()); process.exit(1); }
  console.log(`CORS: GET/HEAD allowed from ${origins.join(", ")}`);
}

let uploaded = 0, skipped = 0, bytes = 0;
const queue = [...files];
async function worker() {
  for (let file; (file = queue.shift()); ) {
    const key = `${prefix}/${path.relative(ROOT, file).split(path.sep).join("/")}`;
    const body = fs.readFileSync(file);
    const md5 = crypto.createHash("md5").update(body).digest("hex");
    // skip files that are already there unchanged (R2's ETag is the MD5 for single-part uploads)
    const head = await r2.fetch(`${endpoint}/${enc(key)}`, { method: "HEAD" });
    if (head.ok && head.headers.get("etag")?.replaceAll('"', "") === md5) { skipped++; continue; }
    const res = await r2.fetch(`${endpoint}/${enc(key)}`, {
      method: "PUT", body,
      headers: { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream", "Cache-Control": "public, max-age=31536000, immutable" },
    });
    if (!res.ok) throw new Error(`${key}: ${res.status} ${await res.text()}`);
    uploaded++; bytes += body.length;
    console.log(`↑ ${key} (${(body.length / 1e6).toFixed(2)} MB)`);
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
console.log(`\nDone: ${uploaded} uploaded (${(bytes / 1e6).toFixed(1)} MB), ${skipped} unchanged, prefix "${prefix}/".`);
console.log(`Set VITE_ASSET_BASE_URL=<your bucket's public URL>/${prefix}`);
