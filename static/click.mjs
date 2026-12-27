// Loops a recorded clip while the wheel spins.
const CLIP_URL = new URL("./click.m4a", import.meta.url);
const VOLUME = 0.5;

let context = null;
let clipData = null;
let clip = null;
let playing = null;

// Download the clip ahead of the first spin. Decoding waits until then,
// because browsers only allow audio to start from a user gesture.
export function preloadSpinSound() {
  clipData = fetch(CLIP_URL).then(response => {
    if (!response.ok) throw new Error(`Spin sound request failed: ${response.status}`);
    return response.arrayBuffer();
  });
  clipData.catch(() => {}); // Reported by startSpinSound.
}

// Find where the sound starts and ends, in seconds, so that silence at either
// end of the recording is left out of the loop.
function audibleRange(buffer) {
  const samples = buffer.getChannelData(0);
  const audible = sample => Math.abs(sample) > 0.01;
  const first = samples.findIndex(audible);
  if (first === -1) return { start: 0, end: buffer.duration };
  const last = samples.findLastIndex(audible);
  return { start: first / buffer.sampleRate, end: (last + 1) / buffer.sampleRate };
}

// Call from the spin button's click handler. Sound is optional: a failure
// here never interrupts the spin.
export async function startSpinSound() {
  stopSpinSound();
  const sound = playing = { source: null, gain: null };
  try {
    context ??= new AudioContext();
    if (context.state !== "running") context.resume().catch(() => {});
    clip ??= clipData.then(data => context.decodeAudioData(data));
    const buffer = await clip;
    if (playing !== sound) return; // The wheel stopped while loading.
    sound.gain = context.createGain();
    sound.gain.gain.value = VOLUME;
    sound.source = context.createBufferSource();
    sound.source.buffer = buffer;
    sound.source.loop = true;
    const { start, end } = audibleRange(buffer);
    sound.source.loopStart = start;
    sound.source.loopEnd = end;
    sound.source.connect(sound.gain).connect(context.destination);
    sound.source.start(0, start);
  } catch (error) {
    console.warn("Spin sound unavailable.", error);
  }
}

export function stopSpinSound() {
  if (playing?.source) {
    // A very short fade avoids a pop when stopping mid-clip.
    playing.gain.gain.setTargetAtTime(0, context.currentTime, 0.01);
    playing.source.stop(context.currentTime + 0.06);
  }
  playing = null;
}
