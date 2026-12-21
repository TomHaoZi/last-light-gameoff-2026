// The two call drops on the West switchboard. One clock across both inserts,
// in either edition. These are visual memories, never new progress flags.
export const callBack = ['At 17:59 the sisters dialled each other. Both lines were busy.', '17:59，姐妹俩同时拨给了对方。两边都是忙音。'];
export const noAnswer = ['I waited through one more ring. Then another.', '我想，再等一声就走。又响了一声。'];
export const together = ['They were holding hands. Neither needed the phone now.', '她们已经牵住了彼此的手。电话不用再响了。'];

export function switchboardAt(t, complete, reduced = false) {
  function stroke(start, length) {
    const u = Math.max(0, Math.min(1, (t - start) / length));
    return u * u * (3 - 2 * u);
  }
  function drop(at, reset) {
    return stroke(at, .38) * (complete ? 1 - stroke(reset, .54) : 1);
  }
  const left = drop(.48, 5.28), right = drop(1.61, 5.87);
  const pull = stroke(4.56, .48) - stroke(complete ? 6.49 : 5.15, .5);
  const needle = .32 * left + .47 * right - .23 * pull;
  const settle = reduced ? 0 : Math.sin(16 * (t - 5)) * (stroke(4.96, .11) - stroke(5.08, 5.66 - 5.08));
  return { left, right, pull, needle: needle + .07 * settle };
}
