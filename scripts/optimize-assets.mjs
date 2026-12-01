// Builds the optimized game assets: assets-src/  →  public/assets/
//
//   npm run assets:optimize
//
// assets-src/ holds the original downloads (kept in git, never deployed). This script writes the files the
// game actually loads. Run it again whenever you add or replace a model or sound.
//
// What it does to every .glb:
//   - drops unused data (extra UV sets, orphan nodes/materials) and merges duplicate buffers/textures
//   - shrinks textures to at most 512 px (1024 for skinned/organic models) and re-encodes them as WebP
//   - simplifies very heavy vehicle/prop meshes to a triangle budget (some Sketchfab cars were 100k+ tris)
//   - resamples animations, then meshopt-compresses geometry + animation (decoded in-game by meshopt_decoder)
// Names of nodes, materials and bones are kept: the game looks parts up by name (tints, rotors, "Head"…).
// .mp3 and other files are copied as-is.
import { Logger, NodeIO, PropertyType } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, resample, weld, simplify, textureCompress, meshopt, flatten, join, palette, normals } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const SRC = "assets-src";
const OUT = "public/assets";

/** triangle budget per model (only applied to models above it); skinned characters are never simplified */
const BUDGET = [
  [/vehicles\/real\/helicopter/, 40000],
  // CAD export with split (per-face) vertices: weld can't join them, so normals are dropped, the mesh welded and
  // simplified, and flat normals regenerated (it was flat-shaded already)
  [/vehicles\/real\/police_jeep/, 30000, 0.02, "flat"],
  [/vehicles\/real\//, 22000],
  [/props\//, 8000],
];
const TEX_MAX = (rel) => (/characters\/|animals\//.test(rel) ? 1024 : 512);
/** parts the game throws away on load anyway (baked ground/shadow planes). Never applied to skinned models:
 * their nodes can be skeleton joints (the heli rotor is), and removing a joint breaks the whole mesh. */
const JUNK = (rel) => (/props\//.test(rel) ? /shadow|ground|floor|plane/i : /vehicles\//.test(rel) ? /shadow|ground|floor|backdrop/i : null);

await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const triangles = (doc) => {
  let t = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) t += (p.getIndices()?.getCount() ?? p.getAttribute("POSITION").getCount()) / 3;
  return Math.round(t);
};
const mb = (n) => (n / 1e6).toFixed(2).padStart(6) + " MB";

const only = process.argv[2]; // optional substring filter, e.g. "helicopter"
let before = 0, after = 0;
for (const file of walk(SRC)) {
  const rel = path.relative(SRC, file);
  if (only && !rel.includes(only)) continue;
  const out = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const inSize = fs.statSync(file).size;
  before += inSize;
  if (!file.endsWith(".glb")) { fs.copyFileSync(file, out); after += inSize; continue; }

  const doc = await io.read(file);
  const skinned = doc.getRoot().listSkins().length > 0;
  const t0 = triangles(doc);
  const [, budget, maxError = 0.02, mode] = BUDGET.find(([re]) => re.test(rel)) ?? [];
  const junk = JUNK(rel);
  if (junk && !skinned) for (const n of doc.getRoot().listNodes()) if (junk.test(n.getName()) || junk.test(n.getMesh()?.getName() ?? "")) n.dispose();
  // realistic vehicles and props can be restructured freely: the game merges them into one template anyway.
  // Everything else keeps its node, bone and material names: characters are tinted by material name, the
  // low-poly fallback cars are repainted by material name, and the heli is skinned.
  const restructure = /vehicles\/real\/|props\//.test(rel) && !skinned && doc.getRoot().listAnimations().length === 0;
  const ops = [
    // keep materials distinct even when identical: characters are tinted by material name
    dedup({ propertyTypes: restructure ? [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE, PropertyType.MATERIAL] : [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE] }),
    prune({ keepAttributes: false, keepLeaves: !restructure }),
    resample(),
  ];
  // plain-colour materials → one palette texture, then join every part that shares a material:
  // the police jeep goes from 91 parts / 60 materials (91 draw calls each frame) to a handful
  if (restructure) ops.push(palette({ min: 4 }), flatten(), join({ keepNamed: false }), prune());
  if (mode === "flat") ops.push((d) => { for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setAttribute("NORMAL", null); });
  ops.push(weld());
  if (budget && t0 > budget && !/characters\/|animals\//.test(rel)) {
    ops.push(simplify({ simplifier: MeshoptSimplifier, ratio: budget / t0, error: maxError, lockBorder: false }));
  }
  // normals() un-indexes the mesh for flat shading; weld re-indexes it (Babylon can't merge non-indexed parts)
  if (mode === "flat") ops.push(normals({ overwrite: true }), weld());
  const max = TEX_MAX(rel);
  ops.push(textureCompress({ encoder: sharp, targetFormat: "webp", quality: 82, resize: [max, max] }));
  // meshopt quantizes positions and undoes it through node/bind matrices. The game bakes vehicles into static
  // templates (skinning ignored), so a skinned vehicle (the heli) would shrink to ~1 cm: leave its geometry as is.
  if (!(skinned && /vehicles\//.test(rel))) ops.push(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await doc.transform(...ops);
  await io.write(out, doc);
  const outSize = fs.statSync(out).size;
  after += outSize;
  const prims = doc.getRoot().listMeshes().reduce((n, m) => n + m.listPrimitives().length, 0);
  console.log(`${rel.padEnd(36)} ${mb(inSize)} → ${mb(outSize)}  tris ${String(t0).padStart(6)} → ${String(triangles(doc)).padStart(6)}  parts → ${String(prims).padStart(3)}  mats → ${String(doc.getRoot().listMaterials().length).padStart(3)}${skinned ? "  (skinned)" : ""}`);
}
console.log(`\ntotal ${mb(before)} → ${mb(after)}`);
