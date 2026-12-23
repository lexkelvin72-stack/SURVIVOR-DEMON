export type GamePhase =
  | 'title'
  | 'intro'
  | 'playing'
  | 'boss_cutscene'
  | 'levelup'
  | 'chest_reward'
  | 'paused'
  | 'gameover'
  | 'victory';

export type CreatureRarityTier = 'normal' | 'mystic' | 'legendary' | 'celestial';

export type Rarity = 'COMUM' | 'RARO' | 'ÉPICO' | 'LENDÁRIO';

export type CreatureCategory = 'small' | 'medium' | 'large' | 'flying';

export type CreatureAI =
  | 'swarmer'
  | 'flanker'
  | 'charger'
  | 'ranged'
  | 'bomber'
  | 'summoner'
  | 'swooper'
  | 'juggernaut'
  | 'toxic_spitter'
  | 'stalker';

export type CreatureFamilyId =
  | 'crawler'
  | 'parasite'
  | 'imp'
  | 'ghoul'
  | 'swarmling'
  | 'skinwalker'
  | 'hell_soldier'
  | 'mutant'
  | 'quadruped'
  | 'corrupted_hunter'
  | 'flesh_giant'
  | 'armored_demon'
  | 'arachnid'
  | 'abomination'
  | 'broodmother'
  | 'winged_demon'
  | 'sky_parasite'
  | 'hell_bat'
  | 'harpy_diver'
  | 'wraith_spitter';

export type BiomeId =
  | 'bio_forest'
  | 'blood_swamp'
  | 'demon_graveyard'
  | 'steampunk_ruins'
  | 'flesh_woods'
  | 'corpse_plains'
  | 'infernal_lava'
  | 'infestation_craters';

export type DifficultyId =
  | 'easy'
  | 'medium'
  | 'hard'
  | 'hardcore'
  | 'ultra'
  | 'extreme'
  | 'inferno'
  | 'abyss'
  | 'apocalypse';

export type HunterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'shoot'
  | 'recoil'
  | 'reload'
  | 'swap'
  | 'hurt'
  | 'dodge'
  | 'death'
  | 'power';

export type CreatureAnimState = 'idle' | 'walk' | 'run' | 'attack' | 'hurt' | 'death';

export type WeaponMechanic =
  | 'shotgun'
  | 'pressure_cannon'
  | 'rapid_rifle'
  | 'flamethrower'
  | 'revolver'
  | 'minigun'
  | 'plasma'
  | 'harpoon'
  | 'stake'
  | 'acid'
  | 'mine'
  | 'frag'
  | 'electric'
  | 'cryo'
  | 'fire_cannon'
  | 'bone_launcher'
  | 'blood_pistol'
  | 'gravity'
  | 'dimensional'
  | 'apocalypse'
  | 'laser_prism'
  | 'laser_orbital'
  | 'saw_launcher'
  | 'heart_cannon'
  | 'celestial_annihilator'
  | 'organic_minigun';

export type BiomeTerrainStyle =
  | 'mossy_loam'
  | 'blood_bog'
  | 'gothic_cobble'
  | 'iron_plating'
  | 'flesh_membrane'
  | 'ash_trench'
  | 'basalt_lava'
  | 'void_slate';

export interface BiomeDefinition {
  id: BiomeId;
  name: string;
  subtitle: string;
  terrainStyle: BiomeTerrainStyle;
  groundBase: string;
  groundAlt: string;
  groundPatch: string;
  puddleColor: string;
  waterTint: string;
  waterReflectTint: string;
  rainDefault: number; // 0 = ash/dry, 0.3..1.0 = rain intensity
  rainColor: string;
  fissureColor: string;
  fogColor: string;
  ambientLight: string;
  treeBark: string;
  treeFlesh: string;
  rockColor: string;
  mossColor: string;
  propStyle: 'organic' | 'swamp' | 'crypt' | 'industrial' | 'flesh' | 'bones' | 'lava' | 'crater';
  nativeFamilies: CreatureFamilyId[];
  hazardType: 'toxic_pool' | 'blood_geyser' | 'lava_fissure' | 'steam_vent' | 'spore_burst';
  bossName: string;
  bossTitle: string;
}

export interface DifficultyDefinition {
  id: DifficultyId;
  name: string;
  tier: number;
  enemyCountMult: number;
  hpMult: number;
  damageMult: number;
  speedMult: number;
  attackRateMult: number;
  resistance: number;
  specialChance: number;
  bossFrequency: number;
  soulRewardMult: number;
  accentColor: string;
}

export interface SuitPalette {
  armor: string;
  armorLight: string;
  armorDark: string;
  rust: string;
  cloak: string;
  visor: string;
  accent: string;
  headgear: 'hat' | 'hood' | 'helm' | 'skull' | 'horns' | 'plague' | 'halo' | 'crown';
  wings?: boolean;
  bulky?: boolean;
}

export interface SuitDefinition {
  id: string;
  name: string;
  rarity: Rarity;
  description: string;
  bonusText: string;
  unlockRequirement: string;
  costSouls: number;
  stats: {
    maxHpBonus: number;
    moveSpeedMult: number;
    damageMult: number;
    armorBonus: number;
    critBonus: number;
    reloadMult: number;
  };
  palette: SuitPalette;
}

export interface WeaponEvolutionStage {
  level: number;
  title: string;
  description: string;
  damageMult: number;
  fireRateMult: number;
  projectileDelta: number;
  pierceDelta: number;
  areaMult: number;
}

export interface WeaponDefinition {
  id: string;
  name: string;
  mechanic: WeaponMechanic;
  rarity: Rarity;
  description: string;
  baseDamage: number;
  fireRate: number; // shots per second
  reloadTime: number;
  magazineSize: number;
  projectileSpeed: number;
  projectileCount: number;
  spreadDeg: number;
  pierce: number;
  range: number;
  areaRadius: number;
  critChance: number;
  knockback: number;
  lifesteal: number;
  palette: {
    body: string;
    metal: string;
    trim: string;
    wood: string;
    vfxPrimary: string;
    vfxSecondary: string;
  };
  silhouette: 'shotgun' | 'rifle' | 'heavy' | 'pistol' | 'launcher' | 'organic';
  evolutions: WeaponEvolutionStage[];
}

export type PowerId =
  | 'fire_nova'
  | 'electric_aura'
  | 'meteor_rain'
  | 'blood_burst'
  | 'mech_shield'
  | 'hunter_drones'
  | 'auto_turret'
  | 'land_mines'
  | 'gravity_field'
  | 'mech_summon'
  | 'spinning_saws'
  | 'orbital_skulls'
  | 'blade_sentinel';

export interface PowerDefinition {
  id: PowerId;
  name: string;
  shortRole: string;
  description: string;
  cooldown: number;
  baseDamage: number;
  radius: number;
  maxLevel: number;
  accentColor: string;
  passiveAuto: boolean;
}

export interface CreatureDefinition {
  id: number;
  code: string;
  name: string;
  family: CreatureFamilyId;
  category: CreatureCategory;
  ai: CreatureAI;
  hp: number;
  damage: number;
  speed: number;
  radius: number;
  xpValue: number;
  biomeAffinity: BiomeId;
  traits: {
    limbs: number;
    hasWings: boolean;
    hasHorns: boolean;
    hasSpines: boolean;
    hasTentacles: boolean;
    armored: boolean;
    scale: number;
  };
  palette: {
    skin: string;
    skinDark: string;
    bone: string;
    accent: string;
    eye: string;
  };
  description: string;
}

export interface MetaUpgradeDefinition {
  id:
    | 'damage'
    | 'maxHp'
    | 'moveSpeed'
    | 'reloadSpeed'
    | 'magnet'
    | 'armor'
    | 'critChance'
    | 'soulGreed';
  name: string;
  description: string;
  maxRank: number;
  baseCost: number;
  costStep: number;
  perRankLabel: string;
}

export interface GameSettings {
  masterVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  muted: boolean;
  screenShake: boolean;
  damageNumbers: boolean;
  qualityMode: 'high' | 'balanced' | 'performance';
  cameraZoom: number;
}

export interface SaveData {
  souls: number;
  bestScore: number;
  bestWave: number;
  totalKills: number;
  totalRuns: number;
  selectedSuitId: string;
  selectedBiomeId: BiomeId;
  selectedDifficultyId: DifficultyId;
  unlockedSuitIds: string[];
  discoveredCreatureIds: number[];
  metaRanks: Record<MetaUpgradeDefinition['id'], number>;
  settings: GameSettings;
}

export interface EquippedWeaponState {
  weaponId: string;
  level: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  cooldown: number;
}

export interface EquippedPowerState {
  powerId: PowerId;
  level: number;
  cooldownRemaining: number;
  maxCooldown: number;
  activeSlotKey: 'Q' | 'E' | 'R' | 'T';
}

export interface LevelUpChoice {
  id: string;
  kind: 'weapon_new' | 'weapon_upgrade' | 'power_new' | 'power_upgrade' | 'stat';
  title: string;
  subtitle: string;
  description: string;
  rarity: Rarity;
  weaponId?: string;
  powerId?: PowerId;
  statKey?:
    | 'damage'
    | 'fireRate'
    | 'reload'
    | 'projectiles'
    | 'pierce'
    | 'range'
    | 'area'
    | 'crit'
    | 'lifesteal'
    | 'armor'
    | 'speed'
    | 'maxHp';
  nextLevel?: number;
}

export interface ChestRewardChoice {
  id: string;
  kind: 'weapon_evolve' | 'power_boost' | 'souls_heal' | 'magnet_xp';
  title: string;
  subtitle: string;
  description: string;
  rarity: Rarity;
  weaponId?: string;
  powerId?: PowerId;
  soulsAmount?: number;
  healPct?: number;
  xpAmount?: number;
}

export interface ChestRewardModalState {
  tier: 'demonic' | 'legendary';
  title: string;
  choices: ChestRewardChoice[];
}

export interface BossHudInfo {
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  phase: number;
}

export interface BossCutsceneInfo {
  bossName: string;
  bossTitle: string;
  epithet: string;
  quote: string;
  wave: number;
  accentColor: string;
  archetype: string;
  progress: number;
}

export interface RunSummary {
  victory: boolean;
  score: number;
  bestScore: number;
  waveReached: number;
  totalWaves: number;
  kills: number;
  levelReached: number;
  elapsedSeconds: number;
  soulsEarned: number;
  biomeName: string;
  difficultyName: string;
  suitName: string;
  bossHpRemainingPct?: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  shield: number;
  xp: number;
  xpToNext: number;
  level: number;
  wave: number;
  totalWaves: number;
  elapsedSeconds: number;
  waveBossCountdownSec: number;
  activeChestCount: number;
  kills: number;
  soulsCollected: number;
  orbsOnGround: number;
  combo: number;
  score: number;
  objectiveText: string;
  activeWeaponIndex: number;
  weapons: EquippedWeaponState[];
  powers: EquippedPowerState[];
  boss: BossHudInfo | null;
  bossCutscene: BossCutsceneInfo | null;
  flyingWarningTimer: number;
  dodgeCooldownPct: number;
  introProgress: number;
  introCaption: string;
  levelUpChoices: LevelUpChoice[];
  chestReward: ChestRewardModalState | null;
  runSummary: RunSummary | null;
  biomeName: string;
  difficultyName: string;
  suitId: string;
  cameraZoom: number;
  damageBloodAlpha: number;
  lowHpDesat: number;
  rainIntensity: number;
}
