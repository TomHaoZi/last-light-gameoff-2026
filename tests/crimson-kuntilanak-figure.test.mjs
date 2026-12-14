import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const game = join(root, 'dist/3d/assets/creature/kuntilanak-merah.glb');
const source = join(root, 'art/sourced/kuntilanak-merah/kuntilanak-merah-source.glb');
const figure = readFileSync(join(root, 'dist/3d/mourning-figure.js'), 'utf8');
const contacts = readFileSync(join(root, 'dist/3d/clerk-grip.js'), 'utf8');
const sources = readFileSync(join(root, 'dist/3d/assets/creature/SOURCES.md'), 'utf8');

function parseGlbJson(path) {
  const data = readFileSync(path);
  assert.equal(data.readUInt32LE(0), 0x46546c67);
  const length = data.readUInt32LE(12);
  const typ = data.readUInt32LE(16);
  assert.equal(typ, 0x4e4f534a);
  return JSON.parse(data.subarray(20, 20 + length).toString('utf8'));
}

test('the previous credited kuntilanak is retained as a historical source, not the active nurse', () => {
  assert.equal(existsSync(game), true);
  assert.equal(existsSync(source), true);
  const json = parseGlbJson(game);
  const prim = json.meshes[0].primitives[0];
  const tris = json.accessors[prim.indices].count / 3;
  const verts = json.accessors[prim.attributes.POSITION].count;
  assert.equal(tris, 28630);
  assert.equal(verts, 30728);
  assert.equal(json.animations, undefined);
  assert.match(json.asset.copyright, /fdhlan21/);
  assert.equal(json.asset.extras.license, 'CC-BY-4.0');
  const used = json.extensionsUsed ?? [];
  assert.equal(used.includes('EXT_meshopt_compression'), false);
  assert.equal(used.includes('EXT_texture_webp'), false);
  assert.equal(used.includes('KHR_mesh_quantization'), false);
  const sha = createHash('sha256').update(readFileSync(game)).digest('hex');
  assert.equal(sha, '2c2ec2f9fb44b8839b6aa459300f3214826733088f18ea010088e449090eedee');
  const sourceSha = createHash('sha256').update(readFileSync(source)).digest('hex');
  assert.equal(sourceSha, 'cb83f9b8b352b04b27838836720fb5833b0f4862ff46a87aa6482285056df3f5');
  assert.doesNotMatch(figure, /file: 'kuntilanak-merah'/);
  assert.doesNotMatch(figure, /hooded-horror-woman/);
  assert.equal(figure.match(/file: 'archive-nurse-rounds'/g)?.length, 1);
  assert.match(sources, /fdhlan21/);
  assert.match(sources, /CC BY 4\.0/);
  assert.match(sources, /kuntilanak-merah-scary-f403d41cda214c06ab6044d780463b7e/);
  assert.doesNotMatch(figure, /loader\.loadAsync\(asset\('archive-nurse'\)\)\.then\(async \(\{ scene: figure \}\)/);
});

test('the active clerk rig has one articulated skeleton for both calibrated poses', () => {
  const nurse = parseGlbJson(join(root, 'dist/3d/assets/creature/archive-nurse-rounds.glb'));
  assert.equal(nurse.skins.length, 1);
  const names = nurse.skins[0].joints.map(index => nurse.nodes[index].name);
  const original = parseGlbJson(join(root, 'dist/3d/assets/creature/archive-nurse-detailed.glb'));
  const originalNames = original.skins[0].joints.map(index => original.nodes[index].name);
  assert.equal(originalNames.length, 163);
  assert.deepEqual(names, [...originalNames, 'RoundsFob']);
  const spine = nurse.nodes.find(node => node.name === 'spine02');
  assert.ok(spine.children.includes(nurse.skins[0].joints.at(-1)));
  for (const name of ['head', 'jaw', 'finger1-3.L', 'finger1-3.R']) assert.ok(names.includes(name), name);
  assert.match(figure, /attachNurseCrimsonPose/);
  assert.match(figure, /attachOfficePose/);
});

test('the nurse family uses procedural horror motion and belly-to-surface climb, not historical Mixamo clips', () => {
  assert.doesNotMatch(figure, /runAction/);
  assert.doesNotMatch(figure, /AnimationMixer/);
  assert.doesNotMatch(figure, /m_idle_neutral|m_walk|m_run|Rocketbox/);
  assert.match(figure, /poseCrimsonWatch/);
  assert.match(figure, /poseCrimsonRush/);
  assert.match(figure, /poseCrimsonCapture/);
  assert.match(figure, /crimsonFlinch/);
  assert.match(figure, /poseCrimsonClimb/);
  assert.match(figure, /alignCrimsonClimb/);
  assert.match(contacts, /reachToward/);
  assert.match(figure, /placeClerkContacts\(actor, surface, surfaceContact, ikWeight, step\)/);
  assert.match(figure, /clearCrimsonSurface/);
  assert.match(figure, /keepCrimsonOffSolids/);
  assert.match(figure, /plantCrimsonOnFloor/);
  assert.match(figure, /relaxCrimsonTPose/);
  // Belly-to-surface pitch: climbing, not standing on the wall as a floor.
  assert.match(figure, /body\.group\.rotation\.set\(Math\.PI \/ 2 \* amount/);
  assert.match(figure, /one hand reaches and hooks, the opposite foot pushes/);
  assert.match(figure, /Alternating reaches, not a walk/);
  // Gaze freeze must not skip climb posing.
  assert.match(figure, /actor\.climbHeld===surface/);
  assert.match(figure, /never skip climb posing/);
  // Office path is reached only after the crimson branch returns.
  const crimson = figure.indexOf('function poseCrimsonFigure');
  const mourning = figure.indexOf('export function poseMourningFigure');
  assert.ok(crimson > 0 && mourning > crimson);
  assert.match(figure.slice(mourning), /if \(actor\.crimson\) return poseCrimsonFigure\(actor, frame\)/);
  // Both variants now need a surface-aligned torso; Office keeps its own
  // grief/gaze performance, but must not hang perpendicular to a ceiling.
  assert.ok(figure.indexOf('alignCrimsonClimb(actor,surface,actor.nurseCrawlBlend)', mourning) > mourning);
  assert.ok(figure.indexOf('placeClerkContacts(actor, surface, surfaceContact', mourning) > mourning);
});
