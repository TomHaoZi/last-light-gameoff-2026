export const CLERK_UNIFORM_DYE = Object.freeze({
  'Uniform dye | woven twill': '#b0525b',
  'Uniform dye | piping and stitching': '#b68772',
  'Uniform dye | folded placket': '#6c353b'
});

export function uniformDye(materialName, crimson) {
  return crimson && Object.hasOwn(CLERK_UNIFORM_DYE, materialName) ? CLERK_UNIFORM_DYE[materialName] : null;
}

const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function crawlCycles(metres, seconds) {
  return Math.min(2.35 * seconds, Math.max(0, metres) / 1.38);
}

// One transition clock per actor. These are performance beats, not AI inputs.
// The renderer does not call this while the Red Clerk is frozen.
export function clerkPerformance(
  memory,
  { time, dt, seed, gait, travel, watching, charging, attack, capture, reduced }
) {
  const role =
    capture || attack
      ? 'contact'
      : charging
        ? 'rush'
        : memory.role === 'rush' || (memory.role === 'brake' && memory.age < 0.69)
          ? 'brake'
          : watching
            ? 'listen'
            : 'grief';
  if (role === memory.role) memory.age += dt;
  else {
    memory.role = role;
    memory.age = 0;
  }
  const age = memory.age;
  const t = time + seed * 0.123;
  const quietPhase = Math.sin(t * 1.31 + 0.63 * Math.sin(t * 0.39));
  const sob = !reduced && role === 'grief' ? Math.max(0, Math.sin(t * 2.4 + 0.53 * quietPhase)) ** 6 : 0;
  const listening = role === 'listen' ? smooth(0.04, 0.29, age) : 0;
  const brace = role === 'rush' ? 1 - smooth(0.04, 0.31, age) : 0;
  const brake = role === 'brake' ? Math.sin(Math.PI * smooth(0, 0.69, age)) : 0;
  const cadence = role === 'rush' && travel > 0 && !reduced ? Math.sin(gait) : 0;
  const lead = role === 'rush' && travel > 0 && !reduced ? Math.cos(gait * 0.5) : 0;
  const reachLag =
    role === 'contact' && !reduced
      ? 0.21 * Math.max(0, Math.sin(t * 29)) * Math.max(0, capture?.resistance ?? 0)
      : 0;
  const trim = reduced ? 0.3 : 1;
  return {
    ribPitch: (0.12 * sob - 0.12 * listening + 0.21 * brace - 0.23 * brake + 0.04 * cadence) * trim,
    ribRoll: (0.07 * quietPhase * sob + 0.14 * lead - 0.13 * brake) * trim,
    neckTurn:
      (0.16 * quietPhase * sob + 0.31 * listening - 0.17 * brace + 0.25 * brake + 0.18 * lead) * trim,
    neckTilt: (0.07 * quietPhase * sob - 0.14 * listening + 0.19 * lead) * trim,
    jaw: (0.092 * sob - 0.044 * listening + 0.11 * brace + 0.058 * brake) * trim,
    leftReach: mix(0, 0.22, listening) - (0.12 * brace + 0.17 * lead) * trim,
    rightReach: -0.25 * sob * trim + 0.16 * listening + (0.22 * brace + 0.21 * lead) * trim,
    wristRoll: (0.14 * sob + 0.17 * listening - 0.19 * lead + 0.19 * brake) * trim,
    nextStep: cadence,
    lift: Math.max(0, 0.03 * cadence),
    toe: (0.21 * cadence + 0.09 * lead) * trim,
    reachLag,
    finger: (0.16 * sob + 0.28 * listening + 0.24 * brace + 0.31 * brake) * trim,
    digitWave: reduced ? 0 : (role === 'rush' ? 0.14 : 0.083) * Math.sin(t * 10.9 + lead)
  };
}
