// Все звуки синтезируются на лету, файлов нет.
const Sound = (() => {
  let ctx, master, noiseBuf, muted = false, heartTimer = 0;
  let speech = null;

  function init() {
    if (ctx) { ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.7;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // гул дома
    for (const [f, v] of [[41, 0.12], [43.5, 0.1], [87, 0.025]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f; g.gain.value = v;
      o.connect(g).connect(master); o.start();
    }
    const wind = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    wind.buffer = noiseBuf; wind.loop = true;
    flt.type = 'bandpass'; flt.frequency.value = 320; flt.Q.value = 3;
    g.gain.value = 0.05;
    lfo.frequency.value = 0.07; depth.gain.value = 180;
    lfo.connect(depth).connect(flt.frequency);
    wind.connect(flt).connect(g).connect(master);
    wind.start(); lfo.start();
  }


  // Голос монстра: низкая хриплая «глотка» с гласными из самой фразы. Смысл — в субтитрах.
  const VOWELS = { а: [700, 1100], о: [450, 800], у: [320, 650], э: [550, 1600], ы: [380, 1400], и: [300, 2000],
    е: [500, 1700], ё: [450, 900], ю: [320, 900], я: [650, 1300] };

  function speak(text) {
    if (!ctx) return;
    if (speech) speech.gain.setTargetAtTime(0, ctx.currentTime, 0.03); // прошлую фразу обрываем
    const out = ctx.createGain();
    out.connect(master);
    speech = out;

    const echo = ctx.createDelay(), back = ctx.createGain();
    echo.delayTime.value = 0.11; back.gain.value = 0.28;
    out.connect(echo); echo.connect(back).connect(echo); back.connect(master);

    let t = ctx.currentTime + 0.05;
    for (const word of text.toLowerCase().split(/\s+/)) {
      const vowels = [...word].filter(c => VOWELS[c]);
      vowels.forEach((v, i) => {
        const len = 0.13 + Math.random() * 0.07 + (i === vowels.length - 1 ? 0.07 : 0);
        syllable(out, t, len, VOWELS[v]);
        t += len * 0.92;
      });
      if (vowels.length) t += /[.,!?…]$/.test(word) ? 0.3 : 0.08;
      if (t > ctx.currentTime + 4) break;
    }
  }

  function syllable(out, t, len, [f1, f2]) {
    const env1 = ctx.createGain();
    env1.gain.setValueAtTime(0.0001, t);
    env1.gain.exponentialRampToValueAtTime(1, t + 0.035);
    env1.gain.setValueAtTime(1, t + len * 0.6);
    env1.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.04);
    env1.connect(out);

    const throat = ctx.createGain();
    const pitch = 52 + Math.random() * 14;
    for (const [type, mult, vol] of [['sawtooth', 1, 0.5], ['sawtooth', 1.013, 0.35], ['square', 0.5, 0.18]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(pitch * mult * 1.12, t);
      o.frequency.exponentialRampToValueAtTime(pitch * mult * 0.88, t + len);
      g.gain.value = vol;
      o.connect(g).connect(throat);
      o.start(t); o.stop(t + len + 0.08);
    }
    const breath = ctx.createBufferSource(), bg = ctx.createGain();
    breath.buffer = noiseBuf; bg.gain.value = 0.16;
    breath.connect(bg).connect(throat);
    breath.start(t, Math.random()); breath.stop(t + len + 0.08);

    // форманты делают из гудения «а», «о», «и»; сдвинуты вниз — пасть большая
    for (const [freq, q, vol] of [[f1 * 0.8, 6, 1.7], [f2 * 0.8, 9, 0.8]]) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
      throat.connect(f).connect(g).connect(env1);
    }
    const chest = ctx.createBiquadFilter(), cg = ctx.createGain();
    chest.type = 'lowpass'; chest.frequency.value = 180; cg.gain.value = 0.5;
    throat.connect(chest).connect(cg).connect(env1);
  }

  function env(gain, t, attack, peak, decay) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  function noise(dur, type, freq, peak, attack = 0.005, endFreq, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    f.type = type; f.frequency.setValueAtTime(freq, t);
    if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    env(g, t, attack, peak, dur);
    s.connect(f).connect(g).connect(master);
    s.start(t); s.stop(t + attack + dur + 0.1);
  }

  function tone(type, f0, f1, dur, peak, attack = 0.01, delay = 0, amRate = 0, lowpass = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, attack, peak, dur);
    let node = o;
    if (lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = lowpass;
      node = node.connect(f);
    }
    node.connect(g);
    let out = g;
    if (amRate) {
      const am = ctx.createGain(), lfo = ctx.createOscillator(), d = ctx.createGain();
      am.gain.value = 0.6; lfo.frequency.value = amRate; d.gain.value = 0.4;
      lfo.connect(d).connect(am.gain);
      lfo.start(t); lfo.stop(t + dur + attack + 0.1);
      out = g.connect(am);
    }
    out.connect(master);
    o.start(t); o.stop(t + dur + attack + 0.1);
  }

  return {
    init,
    step() { noise(0.09, 'lowpass', 260 + Math.random() * 120, 0.22); },
    creak() { tone('sawtooth', 190, 90, 0.7, 0.05, 0.15, 0, 27, 900); },
    slam() { noise(0.6, 'lowpass', 900, 0.9, 0.003, 80); tone('sine', 90, 35, 0.5, 0.8, 0.003); },
    ignite() { noise(0.5, 'highpass', 1800, 0.12, 0.05); },
    piece() { noise(0.05, 'bandpass', 1900, 0.35); tone('triangle', 240, 120, 0.09, 0.25, 0.002); },
    capture() { noise(0.18, 'bandpass', 900, 0.55); tone('square', 140, 60, 0.18, 0.15, 0.002, 0, 0, 700); },
    growl(len = 1.4, vol = 0.3) {
      tone('sawtooth', 72, 46, len, vol, 0.15, 0, 24, 520);
      tone('sawtooth', 55, 38, len, vol * 0.8, 0.2, 0.03, 31, 400);
      noise(len, 'lowpass', 400, vol * 0.5, 0.2);
    },
    scream() {
      for (const f of [310, 437, 620, 911]) tone('sawtooth', f, f * 0.35, 1.5, 0.22, 0.02, 0, 38);
      noise(1.5, 'bandpass', 2600, 0.8, 0.02, 500);
      tone('sine', 70, 30, 1.6, 0.9, 0.01);
    },
    punch() { noise(0.25, 'lowpass', 700, 1, 0.002, 90); tone('sine', 130, 40, 0.3, 0.9, 0.002); },
    ringing() { tone('sine', 3100, 3000, 3.2, 0.09, 0.05); },
    crack() { noise(0.07, 'highpass', 1200, 0.9, 0.001); noise(0.1, 'bandpass', 500, 0.8, 0.001, undefined, 0.05); tone('square', 180, 45, 0.16, 0.4, 0.001); },
    rip() { noise(0.7, 'bandpass', 1100, 0.9, 0.01, 260); noise(0.5, 'lowpass', 500, 0.8, 0.02, 120, 0.12); tone('sawtooth', 90, 35, 0.6, 0.35, 0.01, 0, 45, 600); },
    rattle() { for (let i = 0; i < 4; i++) noise(0.07, 'bandpass', 700 + i * 90, 0.6, 0.002, undefined, i * 0.11); },
    thud() { noise(0.16, 'lowpass', 180, 0.6); tone('sine', 70, 34, 0.18, 0.4, 0.003); },
    win() { [262, 330, 392, 523].forEach((f, i) => tone('triangle', f, f, 2.2, 0.14, 0.3, i * 0.35)); },
    check() { tone('sine', 660, 640, 1.2, 0.12, 0.01); tone('sine', 698, 690, 1.2, 0.1, 0.01); },
    heartbeat(dt, rate) {
      if (!ctx || !rate) return;
      heartTimer -= dt;
      if (heartTimer > 0) return;
      heartTimer = 60 / rate;
      tone('sine', 62, 38, 0.14, 0.55, 0.01);
      tone('sine', 55, 34, 0.14, 0.38, 0.01, 0.2);
    },
    say(text) { speak(text); },
    // Всё резко обрывается (смерть): через delay секунд тишина, потом звук возвращается
    cut(delay) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(0.7, t + delay);
      master.gain.linearRampToValueAtTime(0.0001, t + delay + 0.04);
      master.gain.setValueAtTime(0.0001, t + delay + 2);
      master.gain.linearRampToValueAtTime(0.7, t + delay + 3);
    },
    setMuted(v) { muted = v; if (master) master.gain.value = v ? 0 : 0.7; },
    toggle() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.7;
      return muted;
    }
  };
})();
