// Minimum time between clicks. Large pools pass the pointer hundreds of times
// per second at full speed, which would otherwise blur into a harsh buzz.
const MIN_GAP = 0.035;

let context = null;
let buffer = null;
let lastClick = -Infinity;

// How many slice boundaries have passed the pointer at this wheel angle.
// Slices are centered on multiples of step, so boundaries sit half a step off.
export function boundariesPassed(angle, step) {
  return Math.floor(angle / step + 0.5);
}

// Browsers only allow audio to start from a user gesture, so call this from
// the spin button's click handler. Sound is optional: failures are ignored.
export function unlockAudio() {
  try {
    if (!context) {
      context = new AudioContext();
      // A short burst of rapidly decaying noise sounds like a wheel's flapper.
      const length = Math.ceil(context.sampleRate * 0.025);
      buffer = context.createBuffer(1, length, context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        samples[i] = (Math.random() * 2 - 1) * Math.exp(-8 * i / length);
      }
    }
    if (context.state !== "running") context.resume().catch(() => {});
  } catch (error) {
    console.warn("Wheel sound unavailable.", error);
  }
}

export function playClick() {
  if (!buffer || context.state !== "running") return;
  const now = context.currentTime;
  if (now - lastClick < MIN_GAP) return;
  lastClick = now;
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 2200;
  const gain = context.createGain();
  gain.gain.value = 0.5;
  source.connect(filter).connect(gain).connect(context.destination);
  source.start();
}
