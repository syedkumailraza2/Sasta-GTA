import { defineConfig, loadEnv, type Plugin } from "vite";
import fs from "node:fs";
import path from "node:path";

declare const process: { env: Record<string, string | undefined>; cwd(): string };

/**
 * Absolute site URL for canonical / Open Graph / sitemap.
 * 1. VITE_SITE_URL if you set one (e.g. a custom domain)
 * 2. on Vercel: the production domain Vercel exposes at build time (VERCEL_PROJECT_PRODUCTION_URL)
 * 3. local fallback
 */
function siteUrl(env: Record<string, string>) {
  const raw = env.VITE_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || "localhost:5173";
  const url = /^https?:\/\//.test(raw) ? raw : `${raw.startsWith("localhost") ? "http" : "https"}://${raw}`;
  return url.replace(/\/+$/, "");
}

/** fills __SITE_URL__ in index.html and emits robots.txt + sitemap.xml with the real domain */
function seo(env: Record<string, string>): Plugin {
  const url = siteUrl(env);
  return {
    name: "sasta-seo",
    transformIndexHtml: (html) => html.replaceAll("__SITE_URL__", url),
    generateBundle() {
      const today = new Date().toISOString().slice(0, 10);
      this.emitFile({ type: "asset", fileName: "robots.txt", source: `User-agent: *\nAllow: /\n\nSitemap: ${url}/sitemap.xml\n` });
      this.emitFile({
        type: "asset", fileName: "sitemap.xml",
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${url}/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>\n</urlset>\n`,
      });
    },
  };
}

/** Game asset folders inside public/assets (copied to dist/assets by Vite, next to the built JS/CSS). */
const GAME_ASSETS = ["animals", "characters", "props", "sfx", "vehicles", "voice", "CREDITS.md"];

/**
 * When the assets are served from Cloudflare R2 (VITE_ASSET_BASE_URL set), drop them from the build output so
 * the website deploys only code. Without it, the build keeps them and the game loads them from the site itself.
 */
function stripAssetsWhenOnR2(env: Record<string, string>): Plugin {
  let outDir = "dist";
  return {
    name: "sasta-strip-r2-assets",
    apply: "build",
    configResolved(c) { outDir = c.build.outDir; },
    closeBundle() {
      if (!env.VITE_ASSET_BASE_URL) {
        console.warn("\n[assets] VITE_ASSET_BASE_URL not set: models and sounds are bundled with the site (~21 MB).");
        return;
      }
      for (const name of GAME_ASSETS) fs.rmSync(path.join(outDir, "assets", name), { recursive: true, force: true });
      console.log(`\n[assets] models and sounds load from ${env.VITE_ASSET_BASE_URL} (not deployed with the site)`);
    },
  };
}

export default defineConfig(({ mode }) => {
  // .env files + real environment variables (Vercel's Environment Variables arrive as the latter)
  const env = { ...loadEnv(mode, process.cwd(), "VITE_"), ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith("VITE_"))) } as Record<string, string>;
  return { plugins: [seo(env), stripAssetsWhenOnR2(env)] };
});
