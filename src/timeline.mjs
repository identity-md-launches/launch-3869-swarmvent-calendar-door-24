// Shared timing for picture and sound (seconds). 80 BPM, 4/4, one bar = 3 s.
export const FPS = 24;
export const DUR = 50;
export const BEAT = 0.75;
export const BAR = 3.0;
export const STOMP = 35.25;      // giant foot lands (bar 12, beat 4)
export const FOOT_LIFT = 36.0;   // foot starts rising
export const FOOT_GONE = 37.6;
export const TREE_LIT = 37.6;    // ornaments light one by one
export const STAR = 39.0;        // star bursts (bar 14, beat 1)
export const RABBIT_GLOW = 25.0; // rabbit's eyes ignite

// Coconut "hoof" claps: the knight's two coconut halves meet at these times.
export function clopTimes() {
  const t = [];
  for (let x = 16.0; x < 23.0; x += 0.375) t.push(+x.toFixed(4));   // gallop in
  for (let x = 29.625; x < 31.6; x += 0.1875) t.push(+x.toFixed(4)); // panicked retreat
  for (let x = 39.0; x < 47.9; x += 0.75) t.push(+x.toFixed(4));     // clapping along at the tree
  return t;
}
