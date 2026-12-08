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
  assert.match(figure, /file: 'archive-nurse-detailed'/);
  assert.doesNotMatch(figure, /hooded-horror-woman/);
  assert.match(figure, /preparedCrimson/);
  assert.match(figure, /archive-nurse/);
  assert.match(sources, /fdhlan21/);
  assert.match(sources, /CC BY 4\.0/);
  assert.match(sources, /kuntilanak-merah-scary-f403d41cda214c06ab6044d780463b7e/);
  assert.doesNotMatch(figure, /loader\.loadAsync\(asset\('archive-nurse'\)\)\.then\(async \(\{ scene: figure \}\)/);
});

test('Office and Red Archive share the nurse source but keep their own prepared actors and calibrated poses', () => {
  assert.match(figure, /actor\.crimson \? preparedCrimson : preparedOffice/);
  assert.match(figure, /preparedCrimson = preparedOffice = scene/);
  assert.match(figure, /attachNurseCrimsonPose/);
  assert.match(figure, /attachOfficePose/);
  assert.match(figure, /archive-nurse/);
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
  assert.match(figure, /reachToward/);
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
  const officeReturn = figure.indexOf('if (actor.crimson) {');
  assert.ok(crimson > 0 && mourning > crimson);
  assert.ok(figure.indexOf('poseCrimsonFigure(', mourning) > mourning);
  assert.ok(figure.indexOf('return;', officeReturn) > officeReturn);
  // Both variants now need a surface-aligned torso; Office keeps its own
  // grief/gaze performance, but must not hang perpendicular to a ceiling.
  assert.ok(figure.indexOf('alignCrimsonClimb(actor,surface,actor.nurseCrawlBlend)', mourning) > mourning);
  assert.ok(figure.indexOf('applyCrimsonClimbIK(actor,pose,surface', mourning) > mourning);
});
