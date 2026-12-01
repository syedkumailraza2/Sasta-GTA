/**
 * Where game assets (models, sounds) are served from.
 *
 * Locally they come from public/assets via the Vite dev server. In production set VITE_ASSET_BASE_URL to the
 * Cloudflare R2 public URL (e.g. "https://assets.example.com/v1") so the website itself ships only code and
 * every model and sound streams from R2. See scripts/upload-r2.mjs.
 */
import { MeshoptCompression } from "@babylonjs/core/Meshes/Compression/meshoptCompression";
import meshoptDecoderUrl from "meshoptimizer/meshopt_decoder.js?url";

const BASE = ((import.meta.env.VITE_ASSET_BASE_URL as string | undefined) ?? "").replace(/\/+$/, "");

/** `asset("assets/sfx/siren.mp3")` → full URL on R2, or the relative path when no base URL is configured. */
export const asset = (path: string) => (BASE ? `${BASE}/${path.replace(/^\/+/, "")}` : path);

// Optimized models are meshopt-compressed (scripts/optimize-assets.mjs). The ~20 KB decoder ships in our own
// bundle instead of coming from Babylon's CDN, so loading never depends on a third-party host.
MeshoptCompression.Configuration.decoder.url = new URL(meshoptDecoderUrl, location.href).href;
