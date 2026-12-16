/**
 * Some browsers (Safari) keep an MP3's encoder padding as a few ms of silence at each end of the decoded
 * buffer; a loop then has an audible gap at the seam. Loop files are made seamless (tools/audio/loopify.py),
 * so any digital silence at their ends is padding: cut it off.
 */
export function trimLoop(ctx: BaseAudioContext, b: AudioBuffer): AudioBuffer {
  const ch = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c));
  const loud = (i: number) => ch.some((d) => Math.abs(d[i]!) > 1e-4);
  let a = 0;
  let z = b.length - 1;
  while (a < z && !loud(a)) a++;
  while (z > a && !loud(z)) z--;
  if (a === 0 && z === b.length - 1) return b;
  const out = ctx.createBuffer(b.numberOfChannels, z - a + 1, b.sampleRate);
  ch.forEach((d, c) => out.copyToChannel(d.subarray(a, z + 1), c));
  return out;
}
