export type BossArchetype =
  | 'glutton'
  | 'seraphim'
  | 'dragon'
  | 'colossus'
  | 'broodqueen'
  | 'reaper'
  | 'dragon_inferno'
  | 'glutton_abyssal'
  | 'reaper_cosmic'
  | 'dragon_supreme';

export type BossAttackKind =
  | 'belly_slam'
  | 'bile_barrage'
  | 'devour_pull'
  | 'radiant_cross'
  | 'feather_fan'
  | 'dragon_orb_volley'
  | 'dragon_flame_sweep'
  | 'dragon_dive_bomb'
  | 'steam_mortar'
  | 'swarm_summon'
  | 'void_singularity'
  | 'shadow_blink';

export interface WaveBossDefinition {
  wave: number;
  id: string;
  name: string;
  title: string;
  epithet: string;
  archetype: BossArchetype;
  isFlying: boolean;
  orbitingOrbs: number;
  orbColor: string;
  orbGlow: string;
  tintHex?: string;
  hpMult: number;
  damageMult: number;
  speedMult: number;
  scale: number;
  radius: number;
  attackIntervalSec: number;
  attacks: BossAttackKind[];
  cutsceneQuote: string;
  cutsceneColor: string;
}

export const WAVE_BOSS_TRIGGER_SEC = 60;

export const WAVE_BOSSES: WaveBossDefinition[] = [
  {
    wave: 1,
    id: 'gulgoth_obeso',
    name: 'GULGOTH, O DEVORADOR OBESO',
    title: 'Criatura Gordona Profana · Onda 1',
    epithet: 'MONSTRO DA GULA ABISSAL',
    archetype: 'glutton',
    isFlying: false,
    orbitingOrbs: 0,
    orbColor: '#84cc16',
    orbGlow: '#65a30d',
    hpMult: 11,
    damageMult: 1.0,
    speedMult: 0.72,
    scale: 1.45,
    radius: 50,
    attackIntervalSec: 3.1,
    attacks: ['belly_slam', 'bile_barrage', 'devour_pull'],
    cutsceneQuote: 'A terra afunda sob o peso putrefato do Devorador...',
    cutsceneColor: '#84cc16',
  },
  {
    wave: 2,
    id: 'azazel_serafim',
    name: 'AZAZEL, O SERAFIM CAÍDO',
    title: 'Arcanjo Profano · Onda 2',
    epithet: 'ASAS CINZENTAS DA HERESIA',
    archetype: 'seraphim',
    isFlying: true,
    orbitingOrbs: 2,
    orbColor: '#f59e0b',
    orbGlow: '#ef4444',
    hpMult: 13.5,
    damageMult: 1.15,
    speedMult: 0.96,
    scale: 1.38,
    radius: 44,
    attackIntervalSec: 2.8,
    attacks: ['radiant_cross', 'feather_fan', 'shadow_blink'],
    cutsceneQuote: 'Dos céus partidos desce o julgamento profano em chamas.',
    cutsceneColor: '#f59e0b',
  },
  {
    wave: 3,
    id: 'malakor_dragao',
    name: 'MALAKOR, DRAGÃO DOS ABISMOS',
    title: 'Dragão Profano Voador · Onda 3',
    epithet: 'SENHOR DAS ESFERAS INFERNAIS',
    archetype: 'dragon',
    isFlying: true,
    orbitingOrbs: 4,
    orbColor: '#f97316',
    orbGlow: '#dc2626',
    hpMult: 16.5,
    damageMult: 1.28,
    speedMult: 1.02,
    scale: 1.62,
    radius: 54,
    attackIntervalSec: 2.5,
    attacks: ['dragon_orb_volley', 'dragon_flame_sweep', 'dragon_dive_bomb'],
    cutsceneQuote: 'O bater das asas profanas apaga a luz e acende esferas de fogo!',
    cutsceneColor: '#ef4444',
  },
  {
    wave: 4,
    id: 'karnex_colosso',
    name: 'KARNEX, COLOSSO DE VAPOR',
    title: 'Titã Biomecânico · Onda 4',
    epithet: 'FORNALHA DE CARNE E BRONZE',
    archetype: 'colossus',
    isFlying: false,
    orbitingOrbs: 0,
    orbColor: '#fb923c',
    orbGlow: '#b91c1c',
    hpMult: 19.5,
    damageMult: 1.38,
    speedMult: 0.84,
    scale: 1.52,
    radius: 52,
    attackIntervalSec: 2.5,
    attacks: ['steam_mortar', 'belly_slam', 'devour_pull'],
    cutsceneQuote: 'Pistões incandescentes rugem enquanto o Colosso esmaga o aço.',
    cutsceneColor: '#fb923c',
  },
  {
    wave: 5,
    id: 'vexora_matriarca',
    name: 'VEXORA, MATRIARCA PROFANA',
    title: 'Rainha da Peste e Ninhadas · Onda 5',
    epithet: 'MÃE DOS ENXAMES MALDITOS',
    archetype: 'broodqueen',
    isFlying: false,
    orbitingOrbs: 3,
    orbColor: '#a855f7',
    orbGlow: '#7e22ce',
    tintHex: '#7e22ce',
    hpMult: 22,
    damageMult: 1.48,
    speedMult: 0.92,
    scale: 1.55,
    radius: 52,
    attackIntervalSec: 2.4,
    attacks: ['swarm_summon', 'bile_barrage', 'void_singularity'],
    cutsceneQuote: 'O chão se abre em casulos pulsantes diante da Matriarca.',
    cutsceneColor: '#c084fc',
  },
  {
    wave: 6,
    id: 'morvath_ceifador',
    name: 'MORVATH, CARRASCO DO VAZIO',
    title: 'Lorde Necrófago · Onda 6',
    epithet: 'FOICES DA ESCURIDÃO ETERNA',
    archetype: 'reaper',
    isFlying: true,
    orbitingOrbs: 3,
    orbColor: '#c084fc',
    orbGlow: '#9333ea',
    hpMult: 25,
    damageMult: 1.6,
    speedMult: 1.08,
    scale: 1.45,
    radius: 46,
    attackIntervalSec: 2.2,
    attacks: ['void_singularity', 'feather_fan', 'shadow_blink'],
    cutsceneQuote: 'As sombras se dobram ao comando das foices do Carrasco.',
    cutsceneColor: '#a855f7',
  },
  {
    wave: 7,
    id: 'ignis_rex_dragao',
    name: 'IGNIS-REX, DRAGÃO VULCÂNICO',
    title: 'Dragão Incandescente Voador · Onda 7',
    epithet: 'FÚRIA DE MAGMA E CINZAS',
    archetype: 'dragon_inferno',
    isFlying: true,
    orbitingOrbs: 5,
    orbColor: '#fde047',
    orbGlow: '#ea580c',
    tintHex: '#ea580c',
    hpMult: 28,
    damageMult: 1.72,
    speedMult: 1.12,
    scale: 1.72,
    radius: 58,
    attackIntervalSec: 2.1,
    attacks: ['dragon_orb_volley', 'dragon_flame_sweep', 'steam_mortar', 'dragon_dive_bomb'],
    cutsceneQuote: 'O céu ferve em brasas com a chegada de Ignis-Rex!',
    cutsceneColor: '#f97316',
  },
  {
    wave: 8,
    id: 'belial_gula_eterna',
    name: 'BELIAL, OBESO DA GULA ETERNA',
    title: 'Arquidemônio Gordona Suprema · Onda 8',
    epithet: 'ABISMO DE CARNE INSACIÁVEL',
    archetype: 'glutton_abyssal',
    isFlying: false,
    orbitingOrbs: 4,
    orbColor: '#ef4444',
    orbGlow: '#991b1b',
    tintHex: '#991b1b',
    hpMult: 31.5,
    damageMult: 1.85,
    speedMult: 0.86,
    scale: 1.72,
    radius: 58,
    attackIntervalSec: 2.0,
    attacks: ['belly_slam', 'bile_barrage', 'devour_pull', 'swarm_summon'],
    cutsceneQuote: 'O gigante obeso dilacera o terreno com sua fome profana!',
    cutsceneColor: '#dc2626',
  },
  {
    wave: 9,
    id: 'nyxaroth_cosmico',
    name: 'NYXAROTH, ARCANO DO FIM',
    title: 'Entidade Cósmica Profana · Onda 9',
    epithet: 'SINGULARIDADE DEVORADORA',
    archetype: 'reaper_cosmic',
    isFlying: true,
    orbitingOrbs: 5,
    orbColor: '#e879f9',
    orbGlow: '#7e22ce',
    tintHex: '#6b21a8',
    hpMult: 34.5,
    damageMult: 1.98,
    speedMult: 1.16,
    scale: 1.58,
    radius: 50,
    attackIntervalSec: 1.9,
    attacks: ['void_singularity', 'radiant_cross', 'shadow_blink', 'feather_fan'],
    cutsceneQuote: 'A realidade se estilhaça diante do Arcano do Fim.',
    cutsceneColor: '#e879f9',
  },
  {
    wave: 10,
    id: 'draconis_abyssalis',
    name: 'DRACONIS ABYSSALIS',
    title: 'Imperador Dracônico Profano · CHEFE FINAL',
    epithet: 'SOBERANO DO INFERNO E DAS ESFERAS NEGRAS',
    archetype: 'dragon_supreme',
    isFlying: true,
    orbitingOrbs: 6,
    orbColor: '#ff2e55',
    orbGlow: '#f59e0b',
    tintHex: '#9f1239',
    hpMult: 40,
    damageMult: 2.15,
    speedMult: 1.18,
    scale: 1.88,
    radius: 62,
    attackIntervalSec: 1.8,
    attacks: ['dragon_orb_volley', 'dragon_flame_sweep', 'dragon_dive_bomb', 'void_singularity'],
    cutsceneQuote: 'O céu inteiro sangra — o Dragão Profano Supremo despertou!',
    cutsceneColor: '#ff2e55',
  },
];

export function getBossForWave(wave: number): WaveBossDefinition {
  const idx = Math.max(0, Math.min(WAVE_BOSSES.length - 1, Math.floor(wave) - 1));
  return WAVE_BOSSES[idx] ?? WAVE_BOSSES[0];
}
