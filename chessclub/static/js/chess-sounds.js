// Web Audio API chess sound synthesizer (zero external files, instant playback)
(function () {
    let audioCtx = null;

    const getCtx = () => {
        if (!audioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            audioCtx = new Ctx();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    };

    const isEnabled = () => {
        if (typeof window.chessclubSoundsEnabled === 'boolean') {
            return window.chessclubSoundsEnabled;
        }
        const attr = document.documentElement?.dataset?.soundEnabled;
        if (attr === '0' || attr === 'false') return false;
        return true;
    };

    // Soft wooden click at time `t`
    const scheduleClick = (ctx, t, { freq = 210, noiseFreq = 950, gain = 0.22, dur = 0.045 } = {}) => {
        // Low-mid woody thud
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(55, freq * 0.42), t + dur);
        oscGain.gain.setValueAtTime(gain, t);
        oscGain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
        osc.connect(oscGain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.005);

        // Short filtered noise transient for tactile wooden tap
        const bufLen = Math.max(1, Math.floor(ctx.sampleRate * 0.022));
        const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(noiseFreq, t);
        filter.Q.setValueAtTime(1.4, t);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(gain * 0.75, t);
        nGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.022);
        src.connect(filter).connect(nGain).connect(ctx.destination);
        src.start(t);
    };

    const playMove = (force = false) => {
        if (!force && !isEnabled()) return;
        const ctx = getCtx();
        if (!ctx) return;
        scheduleClick(ctx, ctx.currentTime, { freq: 205, noiseFreq: 900, gain: 0.2, dur: 0.045 });
    };

    const playCapture = (force = false) => {
        if (!force && !isEnabled()) return;
        const ctx = getCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        // Crisper, slightly punchier two-part wooden snap
        scheduleClick(ctx, now, { freq: 310, noiseFreq: 1650, gain: 0.27, dur: 0.052 });
        scheduleClick(ctx, now + 0.014, { freq: 155, noiseFreq: 700, gain: 0.16, dur: 0.055 });
    };

    const playCastle = (force = false) => {
        if (!force && !isEnabled()) return;
        const ctx = getCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        // Double mild click (king + rook)
        scheduleClick(ctx, now, { freq: 215, noiseFreq: 950, gain: 0.2, dur: 0.042 });
        scheduleClick(ctx, now + 0.095, { freq: 185, noiseFreq: 850, gain: 0.19, dur: 0.045 });
    };

    // Gentle "drop of water fell" plip announcing end of game
    const playGameOver = (force = false) => {
        if (!force && !isEnabled()) return;
        const ctx = getCtx();
        if (!ctx) return;
        const now = ctx.currentTime;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(380, now);
        osc.frequency.exponentialRampToValueAtTime(1040, now + 0.11);
        osc.frequency.exponentialRampToValueAtTime(860, now + 0.24);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.24, now + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);

        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.28);

        // Soft harmonic ripple
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(760, now + 0.045);
        osc2.frequency.exponentialRampToValueAtTime(1420, now + 0.19);
        gain2.gain.setValueAtTime(0.001, now + 0.045);
        gain2.gain.linearRampToValueAtTime(0.09, now + 0.065);
        gain2.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
        osc2.connect(gain2).connect(ctx.destination);
        osc2.start(now + 0.045);
        osc2.stop(now + 0.26);
    };

    // Soft musical tone helper for opponent notifications
    const scheduleTone = (ctx, t, { freq = 660, endFreq = null, gain = 0.14, dur = 0.14, type = 'sine' } = {}) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        if (endFreq && endFreq !== freq) {
            osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
        }
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(gain, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
        osc.connect(g).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.015);
    };

    // Warm rising two-note chime for incoming draw or rematch offers
    const playOffer = (force = false) => {
        if (!force && !isEnabled()) return;
        const ctx = getCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        scheduleTone(ctx, now, { freq: 659.25, gain: 0.15, dur: 0.14, type: 'sine' });
        scheduleTone(ctx, now, { freq: 1318.5, gain: 0.04, dur: 0.11, type: 'triangle' });
        scheduleTone(ctx, now + 0.105, { freq: 880.0, gain: 0.17, dur: 0.2, type: 'sine' });
        scheduleTone(ctx, now + 0.105, { freq: 1760.0, gain: 0.045, dur: 0.15, type: 'triangle' });
    };

    // Subtle descending two-note cue when opponent declines an offer
    const playDeclined = (force = false) => {
        if (!force && !isEnabled()) return;
        const ctx = getCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        scheduleTone(ctx, now, { freq: 659.25, gain: 0.11, dur: 0.11, type: 'sine' });
        scheduleTone(ctx, now + 0.095, { freq: 523.25, gain: 0.11, dur: 0.15, type: 'sine' });
    };

    // Soft wooden-bell ping for an incoming table chat message from the opponent
    const playMessage = (force = false) => {
        if (!force && !isEnabled()) return;
        const ctx = getCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        scheduleTone(ctx, now, { freq: 783.99, endFreq: 740.0, gain: 0.13, dur: 0.12, type: 'sine' });
        scheduleTone(ctx, now, { freq: 1567.98, gain: 0.035, dur: 0.075, type: 'triangle' });
    };

    // Short low descending buzz/thud for a wrong puzzle move (rejection cue)
    const playWrong = (force = false) => {
        if (!force && !isEnabled()) return;
        const ctx = getCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        scheduleTone(ctx, now, { freq: 210, endFreq: 165, gain: 0.14, dur: 0.11, type: 'sawtooth' });
        scheduleTone(ctx, now, { freq: 150, endFreq: 120, gain: 0.12, dur: 0.11, type: 'triangle' });
        scheduleTone(ctx, now + 0.11, { freq: 155, endFreq: 110, gain: 0.15, dur: 0.16, type: 'sawtooth' });
        scheduleTone(ctx, now + 0.11, { freq: 110, endFreq: 85, gain: 0.13, dur: 0.16, type: 'triangle' });
    };

    const playForSan = (san, { gameOver = false } = {}) => {
        if (!isEnabled()) return;
        const s = String(san || '').trim();
        if (/^(O-O|0-0|OO)/i.test(s)) {
            playCastle();
        } else if (s.includes('x')) {
            playCapture();
        } else {
            playMove();
        }
        if (gameOver) {
            setTimeout(() => playGameOver(), 180);
        }
    };

    const playPreview = () => {
        playMove(true);
        setTimeout(() => playGameOver(true), 220);
    };

    window.chessSounds = {
        isEnabled,
        playMove,
        playCapture,
        playCastle,
        playGameOver,
        playOffer,
        playDeclined,
        playMessage,
        playWrong,
        playForSan,
        playPreview,
    };
})();
