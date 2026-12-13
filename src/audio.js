let context;
let muted = false;
export const setMuted = (value) => { muted = value; };
export function unlock() {
  context ??= new (window.AudioContext || window.webkitAudioContext)();
  context.resume();
}
export function tone(freq, duration = 0.14, type = 'sine', volume = 0.14) {
  if (!context || muted) return;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
  osc.connect(gain).connect(context.destination);
  osc.start();
  osc.stop(context.currentTime + duration);
}
