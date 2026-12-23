import { GameSettings, WeaponMechanic } from './types';

export interface MusicTrackInfo {
  id: string;
  title: string;
  src: string;
}

export const SOUNDTRACK_TRACKS: MusicTrackInfo[] = [
  { id: 'iron-hellscape', title: 'Iron Hellscape', src: '/audio/iron-hellscape.mp3' },
  { id: 'iron-veil', title: 'Iron Veil of the Abyss', src: '/audio/iron-veil-of-the-abyss.mp3' },
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private settings: GameSettings = {
    masterVolume: 0.72,
    sfxVolume: 0.85,
    ambientVolume: 0.55,
    muted: false,
    screenShake: true,
    damageNumbers: true,
    qualityMode: 'high',
    cameraZoom: 1,
  };
  private lastShotTime = 0;
  private lastHitTime = 0;
  private lastXpTime = 0;

  // Integrated Soundtrack Player (Google Drive OST: Iron Hellscape & Iron Veil of the Abyss)
  private bgmAudio: HTMLAudioElement | null = null;
  private currentTrackIdx = 0;
  private bgmEnabled = true;
  private bgmDucked = false;
  private bgmListeners = new Set<() => void>();
  private unlockBound = false;

  constructor() {
    this.bindUserGestureUnlock();
  }

  private bindUserGestureUnlock() {
    if (typeof window === 'undefined' || this.unlockBound) return;
    this.unlockBound = true;
    const onUnlock = () => {
      if (this.bgmEnabled && !this.settings.muted) {
        this.ensureMusicPlaying();
      }
    };
    window.addEventListener('pointerdown', onUnlock, { passive: true });
    window.addEventListener('keydown', onUnlock, { passive: true });
  }

  onMusicChange(cb: () => void): () => void {
    this.bgmListeners.add(cb);
    return () => this.bgmListeners.delete(cb);
  }

  private notifyMusicChange() {
    this.bgmListeners.forEach((cb) => cb());
  }

  getCurrentTrack(): MusicTrackInfo {
    return SOUNDTRACK_TRACKS[this.currentTrackIdx % SOUNDTRACK_TRACKS.length];
  }

  isMusicPlaying(): boolean {
    return Boolean(this.bgmAudio && !this.bgmAudio.paused && !this.settings.muted && this.bgmEnabled);
  }

  private computeBgmVolume(): number {
    if (this.settings.muted || !this.bgmEnabled) return 0;
    const duckMult = this.bgmDucked ? 0.42 : 1;
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.ambientVolume * 0.78 * duckMult));
  }

  private ensureBgmElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.bgmAudio) {
      const track = this.getCurrentTrack();
      const audio = new Audio(track.src);
      audio.preload = 'auto';
      audio.loop = false;
      audio.volume = this.computeBgmVolume();
      audio.addEventListener('ended', () => {
        this.currentTrackIdx = (this.currentTrackIdx + 1) % SOUNDTRACK_TRACKS.length;
        const next = this.getCurrentTrack();
        audio.src = next.src;
        audio.volume = this.computeBgmVolume();
        audio.play().catch(() => {});
        this.notifyMusicChange();
      });
      this.bgmAudio = audio;
    }
    return this.bgmAudio;
  }

  ensureMusicPlaying() {
    if (!this.bgmEnabled || this.settings.muted) return;
    const audio = this.ensureBgmElement();
    if (!audio) return;
    audio.volume = this.computeBgmVolume();
    if (audio.paused) {
      audio
        .play()
        .then(() => this.notifyMusicChange())
        .catch(() => {});
    }
  }

  nextTrack() {
    this.currentTrackIdx = (this.currentTrackIdx + 1) % SOUNDTRACK_TRACKS.length;
    const audio = this.ensureBgmElement();
    if (!audio) return;
    const next = this.getCurrentTrack();
    audio.src = next.src;
    audio.currentTime = 0;
    audio.volume = this.computeBgmVolume();
    if (this.bgmEnabled && !this.settings.muted) {
      audio.play().catch(() => {});
    }
    this.notifyMusicChange();
  }

  selectTrack(trackId: string) {
    const idx = SOUNDTRACK_TRACKS.findIndex((t) => t.id === trackId);
    if (idx < 0) return;
    this.currentTrackIdx = idx;
    const audio = this.ensureBgmElement();
    if (!audio) return;
    audio.src = SOUNDTRACK_TRACKS[idx].src;
    audio.currentTime = 0;
    audio.volume = this.computeBgmVolume();
    if (this.bgmEnabled && !this.settings.muted) {
      audio.play().catch(() => {});
    }
    this.notifyMusicChange();
  }

  setMusicDucked(ducked: boolean) {
    this.bgmDucked = ducked;
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.computeBgmVolume();
    }
  }

  updateSettings(settings: GameSettings) {
    this.settings = { ...settings };
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.computeBgmVolume();
      if (this.settings.muted) {
        if (!this.bgmAudio.paused) this.bgmAudio.pause();
      } else if (this.bgmEnabled && this.bgmAudio.paused) {
        this.bgmAudio.play().catch(() => {});
      }
      this.notifyMusicChange();
    }
  }

  private ensureContext(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.settings.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();

      // Master compressor bus prevents clipping when 5 weapons & explosions overlap
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-14, this.ctx.currentTime);
      comp.knee.setValueAtTime(12, this.ctx.currentTime);
      comp.ratio.setValueAtTime(6, this.ctx.currentTime);
      comp.attack.setValueAtTime(0.004, this.ctx.currentTime);
      comp.release.setValueAtTime(0.14, this.ctx.currentTime);

      const master = this.ctx.createGain();
      master.gain.setValueAtTime(1.05, this.ctx.currentTime);
      master.connect(comp);
      comp.connect(this.ctx.destination);
      this.masterBus = master;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return { ctx: this.ctx, out: this.masterBus ?? this.ctx.destination };
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.85);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Warm pink-tinted noise gives much richer, heavier gunshots & explosions than harsh white static
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.95 * b2 + w * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.65) * 0.72));
    }
    this.noiseBuffer = buffer;
  }

  private sfxGain(scale = 1): number {
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.sfxVolume * scale));
  }

  private playNoise(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    dur: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    gainVal: number,
    q = 1.0
  ) {
    if (!this.noiseBuffer || gainVal <= 0.001) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(Math.max(40, freqStart), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    src.connect(filter).connect(g).connect(out);
    src.start(startTime);
    src.stop(startTime + dur + 0.02);
  }

  private playTone(
    ctx: AudioContext,
    out: AudioNode,
    type: OscillatorType,
    startTime: number,
    dur: number,
    freqStart: number,
    freqEnd: number,
    gainVal: number,
    attack = 0.003
  ) {
    if (gainVal <= 0.001) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(18, freqStart), startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(18, freqEnd), startTime + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(gainVal, startTime + attack);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    osc.connect(g).connect(out);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  /**
   * Bespoke, punchy, multi-layered Web Audio synthesis for ALL 22 weapon mechanics!
   */
  playWeaponFire(mechanic: WeaponMechanic) {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const minGap = mechanic === 'minigun' || mechanic === 'flamethrower' ? 0.032 : 0.04;
    if (now - this.lastShotTime < minGap) return;
    this.lastShotTime = now;

    const p = 0.93 + Math.random() * 0.14;
    const v = this.sfxGain(0.32);

    switch (mechanic) {
      case 'shotgun':
        // Thundering heavy double-barrel boom + gunpowder blast + iron breech click
        this.playTone(ctx, out, 'sine', now, 0.24, 138 * p, 28, v * 1.25);
        this.playTone(ctx, out, 'sawtooth', now, 0.14, 185 * p, 42, v * 0.55);
        this.playNoise(ctx, out, now, 0.24, 'lowpass', 2400 * p, 220, v * 1.15, 0.9);
        this.playTone(ctx, out, 'square', now + 0.015, 0.04, 1950 * p, 620, v * 0.24);
        break;

      case 'pressure_cannon':
        // Heavy steampunk iron piston slam + pressurized steam vent hiss + brass ring
        this.playTone(ctx, out, 'sine', now, 0.28, 108 * p, 24, v * 1.3);
        this.playNoise(ctx, out, now, 0.22, 'bandpass', 2600 * p, 650, v * 0.85, 1.8);
        this.playTone(ctx, out, 'triangle', now + 0.02, 0.14, 620 * p, 280, v * 0.42);
        break;

      case 'rapid_rifle':
        // Crisp tactical steampunk bolt-rifle snap + punchy mid-bark + metallic cycling click
        this.playTone(ctx, out, 'triangle', now, 0.095, 360 * p, 72, v * 0.9);
        this.playNoise(ctx, out, now, 0.09, 'bandpass', 1850 * p, 420, v * 0.72, 1.2);
        this.playTone(ctx, out, 'square', now + 0.025, 0.03, 2400 * p, 950, v * 0.18);
        break;

      case 'flamethrower':
        // Pressurized billowing fire jet roar + turbulent low combustion rumble
        this.playNoise(ctx, out, now, 0.19, 'bandpass', 580 * p, 1180 * p, v * 0.78, 1.4);
        this.playNoise(ctx, out, now, 0.16, 'lowpass', 420 * p, 180, v * 0.65, 0.7);
        this.playTone(ctx, out, 'sawtooth', now, 0.12, 92 * p, 58, v * 0.24);
        break;

      case 'revolver':
        // Thunderous demonic magnum whip-crack + hollow metallic barrel resonance
        this.playTone(ctx, out, 'sawtooth', now, 0.14, 260 * p, 46, v * 0.95);
        this.playNoise(ctx, out, now, 0.16, 'highpass', 1100 * p, 320, v * 0.9, 0.8);
        this.playTone(ctx, out, 'sine', now, 0.16, 155 * p, 38, v * 0.85);
        this.playTone(ctx, out, 'triangle', now + 0.01, 0.06, 2600 * p, 840, v * 0.28);
        break;

      case 'minigun':
        // Heavy rotary brass chaingun bark + fast metallic motor hum
        this.playTone(ctx, out, 'sawtooth', now, 0.065, 225 * p, 68, v * 0.68);
        this.playNoise(ctx, out, now, 0.055, 'bandpass', 1600 * p, 520, v * 0.62, 1.5);
        this.playTone(ctx, out, 'square', now, 0.04, 880 * p, 440, v * 0.16);
        break;

      case 'plasma':
        // Charged dark-plasma coil burst + sub-thump + ionized snap
        this.playTone(ctx, out, 'sawtooth', now, 0.2, 760 * p, 125, v * 0.72);
        this.playTone(ctx, out, 'sine', now, 0.22, 190 * p, 45, v * 0.82);
        this.playNoise(ctx, out, now, 0.14, 'highpass', 2400 * p, 900, v * 0.42, 1.6);
        break;

      case 'harpoon':
        // Heavy steel cable spring-twang + pneumatic iron launch
        this.playTone(ctx, out, 'triangle', now, 0.22, 290 * p, 540 * p, v * 0.62);
        this.playTone(ctx, out, 'sine', now, 0.16, 130 * p, 44, v * 0.88);
        this.playNoise(ctx, out, now, 0.13, 'bandpass', 2200 * p, 900, v * 0.55, 2.2);
        break;

      case 'stake':
        // Heavy crossbow/stake-driver dry thwack + aerodynamic iron bolt zip
        this.playTone(ctx, out, 'triangle', now, 0.11, 460 * p, 118, v * 0.82);
        this.playNoise(ctx, out, now, 0.12, 'bandpass', 2800 * p, 1100, v * 0.52, 2.4);
        break;

      case 'acid':
        // Pressurized caustic bile splash + resonant bubbling wet squelch
        this.playNoise(ctx, out, now, 0.18, 'bandpass', 540 * p, 1950 * p, v * 0.76, 3.2);
        this.playTone(ctx, out, 'sine', now, 0.15, 220 * p, 580 * p, v * 0.45);
        this.playTone(ctx, out, 'triangle', now + 0.04, 0.11, 440 * p, 180, v * 0.34);
        break;

      case 'mine':
        // Heavy iron canister clunk + crisp armed proximity-mine beep
        this.playTone(ctx, out, 'sine', now, 0.12, 160 * p, 48, v * 0.85);
        this.playTone(ctx, out, 'square', now + 0.06, 0.07, 1320 * p, 1480 * p, v * 0.28);
        break;

      case 'frag':
        // Iconic hollow grenade-launcher "THOOMP" tube pop + metallic pin click
        this.playTone(ctx, out, 'sine', now, 0.19, 210 * p, 58, v * 1.15);
        this.playNoise(ctx, out, now, 0.14, 'bandpass', 620 * p, 240, v * 0.7, 2.2);
        this.playTone(ctx, out, 'triangle', now, 0.06, 980 * p, 340, v * 0.3);
        break;

      case 'electric':
        // High-voltage Tesla arc crackle + multi-step discharge snap
        this.playTone(ctx, out, 'sawtooth', now, 0.13, 1680 * p, 220, v * 0.56);
        this.playTone(ctx, out, 'square', now + 0.02, 0.09, 980 * p, 140, v * 0.42);
        this.playNoise(ctx, out, now, 0.14, 'highpass', 3200 * p, 1200, v * 0.74, 1.4);
        break;

      case 'cryo':
        // Shimmering sub-zero ice crystal chime + crisp nitrogen frost blast
        this.playTone(ctx, out, 'sine', now, 0.18, 2450 * p, 1420 * p, v * 0.38);
        this.playTone(ctx, out, 'triangle', now + 0.015, 0.16, 3680 * p, 2100 * p, v * 0.24);
        this.playNoise(ctx, out, now, 0.19, 'highpass', 2800 * p, 1600, v * 0.62, 1.9);
        break;

      case 'fire_cannon':
        // Massive molten mortar cannon boom + fiery roar tail
        this.playTone(ctx, out, 'sine', now, 0.3, 118 * p, 24, v * 1.3);
        this.playTone(ctx, out, 'sawtooth', now, 0.22, 155 * p, 38, v * 0.6);
        this.playNoise(ctx, out, now, 0.3, 'lowpass', 1450 * p, 190, v * 1.05, 0.8);
        break;

      case 'bone_launcher':
        // Cursed skeletal dry clatter + eerie whistling bone spear
        this.playTone(ctx, out, 'triangle', now, 0.07, 740 * p, 320, v * 0.52);
        this.playTone(ctx, out, 'triangle', now + 0.045, 0.09, 1080 * p, 420, v * 0.44);
        this.playNoise(ctx, out, now, 0.16, 'bandpass', 1950 * p, 780, v * 0.54, 3.5);
        break;

      case 'blood_pistol':
        // Sharp cursed vampiric crack + dark harmonic siphon hum
        this.playTone(ctx, out, 'sawtooth', now, 0.11, 340 * p, 74, v * 0.76);
        this.playTone(ctx, out, 'sine', now + 0.01, 0.15, 780 * p, 290, v * 0.42);
        this.playNoise(ctx, out, now, 0.09, 'bandpass', 1650 * p, 500, v * 0.6, 1.3);
        break;

      case 'gravity':
        // Inverted sub-bass gravitational implosion + resonant vacuum pull
        this.playTone(ctx, out, 'sine', now, 0.28, 62 * p, 148 * p, v * 0.95, 0.04);
        this.playTone(ctx, out, 'sine', now + 0.14, 0.22, 148 * p, 26, v * 1.05);
        this.playNoise(ctx, out, now, 0.26, 'bandpass', 220, 740 * p, v * 0.55, 2.8);
        break;

      case 'dimensional':
        // Ethereal reality-tear harmonic phase sweep + crystalline rift shimmer
        this.playTone(ctx, out, 'triangle', now, 0.22, 620 * p, 1180 * p, v * 0.48);
        this.playTone(ctx, out, 'sawtooth', now, 0.22, 415 * p, 195, v * 0.44);
        this.playNoise(ctx, out, now, 0.16, 'bandpass', 2800 * p, 950, v * 0.42, 3.0);
        break;

      case 'apocalypse':
        // Cataclysmic infernal siege cannon detonation + demonic brass rumble
        this.playTone(ctx, out, 'sine', now, 0.42, 98 * p, 19, v * 1.45);
        this.playTone(ctx, out, 'sawtooth', now, 0.34, 130 * p, 32, v * 0.72);
        this.playNoise(ctx, out, now, 0.38, 'lowpass', 1900 * p, 140, v * 1.25, 0.7);
        break;

      case 'laser_prism':
        // Continuous multi-beam crimson prism lock: crystalline harmonic beam + ionized crackle
        this.playTone(ctx, out, 'sawtooth', now, 0.14, 640 * p, 480 * p, v * 0.42);
        this.playTone(ctx, out, 'sine', now, 0.15, 1280 * p, 960 * p, v * 0.32);
        this.playNoise(ctx, out, now, 0.11, 'highpass', 3400 * p, 2100, v * 0.34, 2.2);
        break;

      case 'laser_orbital':
        // Abyssal orbital death-ray pulse: deep bass beam hum + resonant cyan energy chime
        this.playTone(ctx, out, 'sawtooth', now, 0.18, 165 * p, 128 * p, v * 0.58);
        this.playTone(ctx, out, 'triangle', now, 0.17, 940 * p, 1320 * p, v * 0.36);
        this.playNoise(ctx, out, now, 0.14, 'bandpass', 2400 * p, 1200, v * 0.38, 2.0);
        break;

      case 'saw_launcher':
        this.playTone(ctx, out, 'sawtooth', now, 0.14, 520 * p, 180, v * 0.72);
        this.playNoise(ctx, out, now, 0.12, 'bandpass', 2800 * p, 1400, v * 0.6, 2.6);
        break;

      case 'heart_cannon':
        this.playTone(ctx, out, 'sine', now, 0.24, 96 * p, 34, v * 1.15);
        this.playTone(ctx, out, 'triangle', now + 0.04, 0.16, 480 * p, 180, v * 0.45);
        this.playNoise(ctx, out, now, 0.18, 'lowpass', 1200 * p, 240, v * 0.85, 1.1);
        break;

      case 'celestial_annihilator':
        this.playTone(ctx, out, 'sine', now, 0.32, 880 * p, 220, v * 0.65);
        this.playTone(ctx, out, 'sawtooth', now, 0.28, 220 * p, 52, v * 0.82);
        this.playNoise(ctx, out, now, 0.22, 'highpass', 2600 * p, 1100, v * 0.55, 1.5);
        break;

      case 'organic_minigun':
        this.playTone(ctx, out, 'sawtooth', now, 0.07, 195 * p, 58, v * 0.72);
        this.playNoise(ctx, out, now, 0.06, 'bandpass', 1250 * p, 420, v * 0.58, 1.8);
        break;

      default:
        this.playTone(ctx, out, 'triangle', now, 0.09, 290 * p, 64, v * 0.72);
        this.playNoise(ctx, out, now, 0.08, 'bandpass', 1400 * p, 420, v * 0.48, 1.2);
        break;
    }
  }

  playShotgunPump() {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const vol = this.sfxGain(0.28);
    // Tactile steel rack-clack double mechanical slide
    [0, 0.125].forEach((offset, idx) => {
      this.playTone(ctx, out, 'square', now + offset, 0.065, idx === 0 ? 520 : 690, 175, vol * 0.75);
      this.playNoise(ctx, out, now + offset, 0.055, 'bandpass', idx === 0 ? 2200 : 2800, 900, vol * 0.65, 2.5);
    });
  }

  playEnemyHit(isKill: boolean) {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    if (now - this.lastHitTime < 0.028) return;
    this.lastHitTime = now;

    const vol = this.sfxGain(isKill ? 0.26 : 0.13);
    const p = 0.9 + Math.random() * 0.2;
    this.playTone(ctx, out, 'sine', now, isKill ? 0.12 : 0.055, (isKill ? 155 : 210) * p, 44, vol);
    if (isKill) {
      // Visceral flesh/bone crunch finish
      this.playNoise(ctx, out, now, 0.095, 'bandpass', 1350 * p, 360, vol * 0.85, 1.4);
    }
  }

  playXpPickup(isDouble = false) {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    if (now - this.lastXpTime < 0.042) return;
    this.lastXpTime = now;

    const vol = this.sfxGain(isDouble ? 0.2 : 0.15);
    const base = (isDouble ? 680 : 540) + Math.random() * 140;
    this.playTone(ctx, out, 'sine', now, 0.085, base, base * 1.48, vol);
    if (isDouble) {
      this.playTone(ctx, out, 'triangle', now + 0.04, 0.11, base * 1.5, base * 2.0, vol * 0.75);
    }
  }

  playDodgeSteam() {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const vol = this.sfxGain(0.26);
    this.playNoise(ctx, out, now, 0.22, 'highpass', 1500, 3200, vol, 1.2);
    this.playTone(ctx, out, 'triangle', now, 0.11, 210, 72, vol * 0.52);
  }

  playPlayerHurt() {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const vol = this.sfxGain(0.36);
    this.playTone(ctx, out, 'sawtooth', now, 0.24, 140, 38, vol);
    this.playNoise(ctx, out, now, 0.16, 'lowpass', 950, 220, vol * 0.8, 1.0);
  }

  playLevelUp() {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((freq, i) => {
      this.playTone(ctx, out, 'triangle', now + i * 0.065, 0.36, freq, freq * 1.01, this.sfxGain(0.24), 0.01);
      this.playTone(ctx, out, 'sine', now + i * 0.065, 0.4, freq * 0.5, freq * 0.5, this.sfxGain(0.14), 0.01);
    });
  }

  playExplosion() {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const vol = this.sfxGain(0.4);
    this.playTone(ctx, out, 'sine', now, 0.44, 102, 20, vol * 1.2);
    this.playTone(ctx, out, 'sawtooth', now, 0.26, 130, 32, vol * 0.45);
    this.playNoise(ctx, out, now, 0.42, 'lowpass', 1200, 110, vol * 1.05, 0.8);
  }

  /**
   * Dramatic fast wing-whoosh & screech when flying creatures pass as a fast dark vulto across the screen!
   */
  playFlyingVultoWhoosh() {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const vol = this.sfxGain(0.32);

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.4, now);
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(1650, now + 0.16);
      filter.frequency.exponentialRampToValueAtTime(190, now + 0.42);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(vol, now + 0.14);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      src.connect(filter).connect(ng).connect(out);
      src.start(now);
      src.stop(now + 0.45);
    }

    this.playTone(ctx, out, 'sawtooth', now + 0.05, 0.34, 780, 340, vol * 0.28);
  }

  playCinematicDropSlam() {
    this.playExplosion();
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    this.playTone(ctx, out, 'sawtooth', now, 0.58, 68, 22, this.sfxGain(0.38));
  }

  playBossRoar() {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const vol = this.sfxGain(0.38);
    this.playTone(ctx, out, 'sawtooth', now, 0.78, 118, 46, vol, 0.04);
    this.playTone(ctx, out, 'sine', now, 0.82, 59, 26, vol * 0.85, 0.05);
    this.playNoise(ctx, out, now, 0.65, 'bandpass', 420, 140, vol * 0.62, 1.8);
  }

  playSawSlice() {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    if (now - this.lastHitTime < 0.045) return;
    this.lastHitTime = now;
    const vol = this.sfxGain(0.16);
    const p = 0.92 + Math.random() * 0.16;
    this.playTone(ctx, out, 'sawtooth', now, 0.075, 1180 * p, 420, vol * 0.65);
    this.playNoise(ctx, out, now, 0.06, 'highpass', 2600 * p, 980, vol * 0.55, 2.2);
  }

  playChestBeacon() {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const vol = this.sfxGain(0.24);
    this.playTone(ctx, out, 'triangle', now, 0.45, 523.25, 659.25, vol, 0.02);
    this.playTone(ctx, out, 'sine', now + 0.08, 0.52, 783.99, 1046.5, vol * 0.82, 0.02);
  }

  playBossEntranceRoar(isFlying = false) {
    this.playBossRoar();
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const vol = this.sfxGain(0.32);
    if (isFlying) {
      this.playNoise(ctx, out, now, 0.55, 'bandpass', 260, 1450, vol * 0.85, 2.0);
      this.playTone(ctx, out, 'sawtooth', now + 0.1, 0.52, 420, 160, vol * 0.45);
    } else {
      this.playTone(ctx, out, 'sine', now, 0.72, 72, 24, vol * 1.1, 0.02);
    }
  }
}

export const soundEngine = new SoundEngine();
