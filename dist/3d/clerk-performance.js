export const CLERK_UNIFORM_DYE = Object.freeze({
  'Uniform dye | woven twill': '#b0525b',
  'Uniform dye | piping and stitching': '#a4484e',
  'Uniform dye | folded placket': '#9a414b'
});

export function uniformDye(materialName, crimson) {
  return crimson && Object.hasOwn(CLERK_UNIFORM_DYE, materialName) ? CLERK_UNIFORM_DYE[materialName] : null;
}

const mix = (a, b, t) => a + (b-a)*t;
const smooth = (a,b,x) => {const t = Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

// One transition clock per actor. These are performance beats, not AI inputs.
// The renderer does not call this while the Red Clerk is frozen.
export function clerkPerformance(memory, {time, dt, seed, gait, travel, watching, charging, attack, capture, reduced}) {
  const role = capture || attack ? 'contact' : charging ? 'rush' : memory.role === 'rush' || memory.role === 'brake' && memory.age < .69 ? 'brake' : watching ? 'listen' : 'grief';
  if (role === memory.role) memory.age += dt;
  else { memory.role=role; memory.age=0; }
  const age=memory.age;
  const t=time+seed*.123;
  const quietPhase=Math.sin(t*1.31+.63*Math.sin(t*.39));
  const sob=(!reduced && role==='grief') ? Math.max(0,Math.sin(t*2.4+.53*quietPhase))**6 : 0;
  const listening=role==='listen' ? smooth(.04,.29,age) : 0;
  const brace=role==='rush' ? (1-smooth(.04,.31,age)) : 0;
  const brake=role==='brake' ? Math.sin(Math.PI*smooth(0,.69,age)) : 0;
  const cadence=role==='rush' && travel>0 && !reduced ? Math.sin(gait) : 0;
  const lead=role==='rush' && travel>0 && !reduced ? Math.cos(gait*.50) : 0;
  const reachLag=role==='contact' && !reduced ? .21*Math.max(0,Math.sin(t*29))*Math.max(0,(capture?.resistance ?? 0)) : 0;
  const trim=reduced ? .30 : 1;
  return {
    ribPitch: (.12*sob-.12*listening+.21*brace-.23*brake+.04*cadence)*trim,
    ribRoll: (.07*quietPhase*sob+.14*lead-.13*brake)*trim,
    neckTurn: (.16*quietPhase*sob+.31*listening-.17*brace+.25*brake+.18*lead)*trim,
    neckTilt: (.07*quietPhase*sob-.14*listening+.19*lead)*trim,
    jaw: (.092*sob-.044*listening+.11*brace+.058*brake)*trim,
    leftReach: mix(0,.22,listening)-(.12*brace+.17*lead)*trim,
    rightReach: -.25*sob*trim + .16*listening + (.22*brace+.21*lead)*trim,
    wristRoll: (.14*sob+.17*listening-.19*lead+.19*brake)*trim,
    nextStep: cadence, lift: Math.max(0,.03*cadence),
    toe: (.21*cadence+.09*lead)*trim, reachLag,
    finger: (.16*sob+.28*listening+.24*brace+.31*brake)*trim,
    digitWave: reduced ? 0 : (role==='rush' ? .14 : .083)*Math.sin(t*10.9+lead)
  };
}
