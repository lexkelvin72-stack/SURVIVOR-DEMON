import { useCallback, useEffect, useRef, useState } from 'react';
import { ArsenalModal } from './components/modals/ArsenalModal';
import { BestiaryModal } from './components/BestiaryModal';
import { ChestRewardModal } from './components/ChestRewardModal';
import { GameHud } from './components/GameHud';
import { BossCutsceneOverlay } from './components/hud/BossCutsceneOverlay';
import { LevelUpModal } from './components/LevelUpModal';
import { OutcomeModal, PauseModal } from './components/PauseAndOutcomeModals';
import { StudioModal } from './components/StudioModal';
import { SuitsModal } from './components/SuitsModal';
import { MenuModalId, TitleScreen } from './components/TitleScreen';
import { ExitModal, SettingsModal, UpgradesModal } from './components/UpgradesAndSettingsModals';
import { soundEngine } from './game/audio';
import { META_UPGRADES } from './game/data/powers';
import { SUITS } from './game/data/suits';
import { HellfallEngine } from './game/engine';
import { canUnlockSuit, getMetaUpgradeCost, TOTAL_WAVES } from './game/rules';
import { loadSaveData, resetSaveData, saveSaveData } from './game/storage';
import {
  BiomeId,
  DifficultyId,
  GameSettings,
  HudSnapshot,
  MetaUpgradeDefinition,
  RunSummary,
  SaveData,
} from './game/types';

function createInitialHud(save: SaveData): HudSnapshot {
  return {
    phase: 'title',
    hp: 140,
    maxHp: 140,
    shield: 0,
    xp: 0,
    xpToNext: 55,
    level: 1,
    wave: 1,
    totalWaves: TOTAL_WAVES,
    elapsedSeconds: 0,
    waveBossCountdownSec: 60,
    activeChestCount: 0,
    kills: 0,
    soulsCollected: 0,
    orbsOnGround: 0,
    combo: 0,
    score: 0,
    objectiveText: 'Chefe da Onda 1 em 60s · Colete esferas de XP',
    activeWeaponIndex: 0,
    weapons: [],
    powers: [],
    boss: null,
    bossCutscene: null,
    flyingWarningTimer: 0,
    dodgeCooldownPct: 1,
    introProgress: 0,
    introCaption: '',
    levelUpChoices: [],
    chestReward: null,
    runSummary: null,
    biomeName: '',
    difficultyName: '',
    suitId: save.selectedSuitId,
    cameraZoom: save.settings.cameraZoom ?? 1,
    damageBloodAlpha: 0,
    lowHpDesat: 0,
    rainIntensity: 0,
  };
}

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [hud, setHud] = useState<HudSnapshot>(() => createInitialHud(loadSaveData()));
  const [activeModal, setActiveModal] = useState<MenuModalId>(null);
  const [startingWeaponId, setStartingWeaponId] = useState<string>('espingarda_infernal');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<HellfallEngine | null>(null);
  const saveRef = useRef<SaveData>(save);

  useEffect(() => {
    saveRef.current = save;
    saveSaveData(save);
    soundEngine.updateSettings(save.settings);
    engineRef.current?.updateSave(save);
  }, [save]);

  // Mount Canvas & Simulation Engine ONCE (decoupled from React HUD re-renders!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new HellfallEngine(canvas, saveRef.current, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onCreatureDiscovered: (creatureId) => {
        setSave((prev) => {
          if (prev.discoveredCreatureIds.includes(creatureId)) return prev;
          return {
            ...prev,
            discoveredCreatureIds: [...prev.discoveredCreatureIds, creatureId],
          };
        });
      },
      onRunFinished: (summary: RunSummary) => {
        setSave((prev) => ({
          ...prev,
          souls: prev.souls + summary.soulsEarned,
          bestScore: Math.max(prev.bestScore, summary.score),
          bestWave: Math.max(prev.bestWave, summary.waveReached),
          totalKills: prev.totalKills + summary.kills,
          totalRuns: prev.totalRuns + 1,
        }));
      },
      onZoomChanged: (zoom: number) => {
        setSave((prev) => {
          if (Math.abs((prev.settings.cameraZoom ?? 1) - zoom) < 0.001) return prev;
          return {
            ...prev,
            settings: { ...prev.settings, cameraZoom: zoom },
          };
        });
      },
    });

    engineRef.current = engine;
    engine.startLoop();

    // Support ?autostart=1, ?biome=<id>, and ?weapon=<id> for direct arena entry and testing
    const params = new URLSearchParams(window.location.search);
    const paramBiome = params.get('biome') as BiomeId | null;
    const paramWeapon = params.get('weapon') ?? undefined;
    if (paramBiome) {
      const nextSave = { ...saveRef.current, selectedBiomeId: paramBiome };
      saveRef.current = nextSave;
      engine.updateSave(nextSave);
      setSave(nextSave);
    }
    if (paramWeapon) {
      setStartingWeaponId(paramWeapon);
    }
    if (params.get('autostart') === '1') {
      engine.startRun(true, paramWeapon);
      if (params.get('boss') === '1') {
        const bw = Number(params.get('bossWave') ?? '1');
        engine.spawnWaveBossNow(Number.isFinite(bw) ? bw : 1);
      }
    }

    // Mute shortcut [M]
    const onMuteKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && (e.target as HTMLElement)?.tagName !== 'INPUT') {
        setSave((prev) => ({
          ...prev,
          settings: { ...prev.settings, muted: !prev.settings.muted },
        }));
      }
    };
    window.addEventListener('keydown', onMuteKey);

    return () => {
      window.removeEventListener('keydown', onMuteKey);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    soundEngine.setMusicDucked(
      hud.phase === 'paused' || hud.phase === 'levelup' || hud.phase === 'chest_reward'
    );
  }, [hud.phase]);

  const handleStartGame = useCallback(
    (skipIntro = false) => {
      setActiveModal(null);
      soundEngine.ensureMusicPlaying();
      engineRef.current?.startRun(skipIntro, startingWeaponId);
      canvasRef.current?.focus();
    },
    [startingWeaponId]
  );

  const handleSelectBiome = useCallback((biomeId: BiomeId) => {
    setSave((prev) => ({ ...prev, selectedBiomeId: biomeId }));
  }, []);

  const handleSelectDifficulty = useCallback((diffId: DifficultyId) => {
    setSave((prev) => ({ ...prev, selectedDifficultyId: diffId }));
  }, []);

  const handleEquipSuit = useCallback((suitId: string) => {
    setSave((prev) => ({ ...prev, selectedSuitId: suitId }));
  }, []);

  const handleUnlockSuit = useCallback((suitId: string) => {
    setSave((prev) => {
      if (!canUnlockSuit(prev, suitId)) return prev;
      const suit = SUITS.find((s) => s.id === suitId);
      if (!suit) return prev;
      return {
        ...prev,
        souls: prev.souls - suit.costSouls,
        unlockedSuitIds: [...prev.unlockedSuitIds, suitId],
        selectedSuitId: suitId,
      };
    });
  }, []);

  const handleBuyMetaUpgrade = useCallback((id: MetaUpgradeDefinition['id']) => {
    setSave((prev) => {
      const def = META_UPGRADES.find((u) => u.id === id);
      if (!def) return prev;
      const curRank = prev.metaRanks[id] ?? 0;
      if (curRank >= def.maxRank) return prev;
      const cost = getMetaUpgradeCost(def, curRank);
      if (prev.souls < cost) return prev;
      return {
        ...prev,
        souls: prev.souls - cost,
        metaRanks: {
          ...prev.metaRanks,
          [id]: curRank + 1,
        },
      };
    });
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSave((prev) => ({ ...prev, settings: next }));
  }, []);

  const handleToggleMute = useCallback(() => {
    setSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, muted: !prev.settings.muted },
    }));
  }, []);

  const handleResetSave = useCallback(() => {
    setSave(resetSaveData());
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#09080a]">
      {/* Isolated Full-Viewport 2.5D Canvas (progressive grayscale drain as Hunter nears death!) */}
      <canvas
        ref={canvasRef}
        tabIndex={0}
        data-testid="hellfall-canvas"
        style={{
          filter:
            hud.phase === 'playing' && (hud.lowHpDesat ?? 0) > 0.01
              ? `grayscale(${hud.lowHpDesat.toFixed(2)}) contrast(${(1 + hud.lowHpDesat * 0.14).toFixed(2)})`
              : undefined,
          transition: 'filter 220ms linear',
        }}
        className="block w-full h-full pixel-canvas outline-none cursor-crosshair"
      />

      {/* Title Screen & Sub-Menus */}
      {hud.phase === 'title' && (
        <>
          <TitleScreen
            save={save}
            activeModal={activeModal}
            startingWeaponId={startingWeaponId}
            onStartGame={() => handleStartGame(false)}
            onOpenModal={setActiveModal}
            onSelectBiome={handleSelectBiome}
            onSelectDifficulty={handleSelectDifficulty}
            onSelectStartingWeapon={setStartingWeaponId}
          />

          {activeModal === 'suits' && (
            <SuitsModal
              save={save}
              onClose={() => setActiveModal(null)}
              onEquipSuit={handleEquipSuit}
              onUnlockSuit={handleUnlockSuit}
            />
          )}

          {activeModal === 'arsenal' && (
            <ArsenalModal
              startingWeaponId={startingWeaponId}
              onSelectStartingWeapon={setStartingWeaponId}
              onClose={() => setActiveModal(null)}
            />
          )}

          {activeModal === 'bestiary' && (
            <BestiaryModal save={save} onClose={() => setActiveModal(null)} />
          )}

          {activeModal === 'upgrades' && (
            <UpgradesModal
              save={save}
              onClose={() => setActiveModal(null)}
              onBuyUpgrade={handleBuyMetaUpgrade}
            />
          )}

          {activeModal === 'studio' && (
            <StudioModal
              initialSuitId={save.selectedSuitId}
              onSelectSuit={handleEquipSuit}
              onClose={() => setActiveModal(null)}
            />
          )}

          {activeModal === 'settings' && (
            <SettingsModal
              settings={save.settings}
              onUpdate={handleUpdateSettings}
              onResetSave={handleResetSave}
              onClose={() => setActiveModal(null)}
            />
          )}

          {activeModal === 'exit_confirm' && (
            <ExitModal onClose={() => setActiveModal(null)} />
          )}
        </>
      )}

      {/* Active Gameplay & Intro HUD */}
      {(hud.phase === 'playing' ||
        hud.phase === 'intro' ||
        hud.phase === 'levelup' ||
        hud.phase === 'chest_reward' ||
        hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          muted={save.settings.muted}
          onToggleMute={handleToggleMute}
          onTogglePause={() => engineRef.current?.togglePause()}
          onAdjustZoom={(delta) => engineRef.current?.adjustCameraZoom(delta)}
          onResetZoom={() => engineRef.current?.setCameraZoom(1)}
          onSelectWeapon={(idx) => engineRef.current?.selectWeaponSlot(idx)}
          onTriggerPower={(key) => engineRef.current?.triggerPowerSlot(key)}
          onSkipIntro={() => engineRef.current?.skipIntro()}
          onVirtualStick={(x, y) => engineRef.current?.setVirtualStick(x, y)}
          onMobileDodge={() => engineRef.current?.triggerMobileDodge()}
        />
      )}

      {/* Cinematic Wave Boss Entrance Cutscene Overlay */}
      {hud.phase === 'boss_cutscene' && hud.bossCutscene && (
        <BossCutsceneOverlay
          cutscene={hud.bossCutscene}
          onSkip={() => engineRef.current?.skipBossCutscene()}
        />
      )}

      {/* Level-Up Evolution Modal */}
      {hud.phase === 'levelup' && (
        <LevelUpModal
          level={hud.level}
          choices={hud.levelUpChoices}
          onSelect={(choiceId) => engineRef.current?.applyLevelUpChoice(choiceId)}
        />
      )}

      {/* Epic Treasure Chest Quick Reward Modal */}
      {hud.phase === 'chest_reward' && hud.chestReward && (
        <ChestRewardModal
          chest={hud.chestReward}
          onSelect={(choiceId) => engineRef.current?.applyChestReward(choiceId)}
        />
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && (
        <PauseModal
          wave={hud.wave}
          kills={hud.kills}
          elapsedSeconds={hud.elapsedSeconds}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => handleStartGame(true)}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Victory / Game Over Modal */}
      {(hud.phase === 'gameover' || hud.phase === 'victory') && hud.runSummary && (
        <OutcomeModal
          summary={hud.runSummary}
          onPlayAgain={() => handleStartGame(true)}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </div>
  );
}
