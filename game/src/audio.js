// Procedural match audio: boot thumps, the referee's whistle, a post
// clang and a crowd that swells when the net ripples. No audio files —
// everything is synthesised, and nothing starts before the first tap.

export function createMatchAudio() {
  let context = null;
  let master = null;
  let crowdGain = null;
  let muted = false;

  function ensureContext() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    context = new AudioCtor();
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(context.destination);
    startCrowdBed();
    return true;
  }

  function noiseBuffer(seconds) {
    const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function startCrowdBed() {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(3);
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.45;
    crowdGain = context.createGain();
    crowdGain.gain.value = 0.035;
    source.connect(filter).connect(crowdGain).connect(master);
    source.start();
  }

  function thump(strength) {
    if (!ensureContext()) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120 + strength * 60, context.currentTime);
    osc.frequency.exponentialRampToValueAtTime(46, context.currentTime + 0.13);
    gain.gain.setValueAtTime(0.25 + strength * 0.5, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.16);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(context.currentTime + 0.18);
  }

  function whistle(count = 1) {
    if (!ensureContext()) return;
    for (let i = 0; i < count; i++) {
      const start = context.currentTime + i * 0.34;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      const vibrato = context.createOscillator();
      const vibratoGain = context.createGain();
      vibrato.frequency.value = 42;
      vibratoGain.gain.value = 260;
      vibrato.connect(vibratoGain).connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.03);
      gain.gain.setValueAtTime(0.07, start + (count > 1 ? 0.2 : 0.42));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + (count > 1 ? 0.26 : 0.5));
      osc.connect(gain).connect(master);
      osc.start(start);
      vibrato.start(start);
      osc.stop(start + 0.55);
      vibrato.stop(start + 0.55);
    }
  }

  function postClang() {
    if (!ensureContext()) return;
    for (const frequency of [1180, 1760, 2640]) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'triangle';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.09, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.7);
      osc.connect(gain).connect(master);
      osc.start();
      osc.stop(context.currentTime + 0.75);
    }
  }

  function crowdRoar() {
    if (!ensureContext() || !crowdGain) return;
    const now = context.currentTime;
    crowdGain.gain.cancelScheduledValues(now);
    crowdGain.gain.setValueAtTime(crowdGain.gain.value, now);
    crowdGain.gain.linearRampToValueAtTime(0.34, now + 0.35);
    crowdGain.gain.exponentialRampToValueAtTime(0.05, now + 3.4);
  }

  return {
    unlock() {
      ensureContext();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() {
      return muted;
    },
    playEvent(event) {
      if (event.type === 'pass' || event.type === 'through') thump(0.25);
      else if (event.type === 'shot') thump(0.45 + (event.power || 0.5) * 0.55);
      else if (event.type === 'tackle') thump(0.5);
      else if (event.type === 'post') postClang();
      else if (event.type === 'goal') crowdRoar();
      else if (event.type === 'whistle') whistle(event.count || 1);
      else if (event.type === 'foul' || event.type === 'corner' || event.type === 'throwin') whistle(1);
    },
  };
}
