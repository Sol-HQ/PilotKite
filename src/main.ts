import * as THREE from 'three';
import { AudioEngine } from './audio';
import { MusicEngine } from './music';
import { KiteSimulation } from './physics/kiteSim';
import { getTerrainHeight } from './physics/terrain';
import {
  loadPersistentData,
  registerAutoSave,
  savePersistentData,
  updateTouchGamepad,
  type PersistentData,
} from './platform';
import { profileService, type FlightRunSnapshot } from './services/profileService';
import {
  PROGRESSIVE_STAGES,
  type ControlSettings,
  type GameHandle,
  type GameMode,
  type InputState,
  type LevelId,
  type LineLengthId,
  type LineWeightId,
  type QuickTrickTrigger,
} from './types';
import { HudOverlay } from './ui/HudOverlay';
import { PassWorld } from './world/PassWorld';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) throw new Error('Missing #game-canvas');

  const savedData: PersistentData = await loadPersistentData();
  const initialPilot = await profileService.init(savedData.bestScore, savedData.bestTimeSec);
  const audio = new AudioEngine();
  const music = new MusicEngine();
  audio.init(savedData.muted);
  music.prepare(savedData.music);
  music.setMuted(savedData.muted);
  audio.setUnlockListener(() => music.unlock());

  let hud: HudOverlay;
  let world: PassWorld;
  let paused = false;

  const getRunSnapshot = (): FlightRunSnapshot => ({
    score: Math.floor(sim.score),
    bestCombo: sim.bestCombo,
    bestComboMultiplier: sim.bestComboMultiplier,
    flightTimeSec: sim.flightTimeSec,
    tricksCount: sim.tricksCount,
    gatesCleared: sim.gatesCleared,
    landingsCount: sim.landingsCount,
    crashesCount: sim.crashesCount,
  });

  const refreshProfileUi = (): void => {
    const active = profileService.getActivePilot();
    sim.bestScore = active.stats.highScore;
    sim.bestTimeSec = active.stats.bestFlightTimeSec;
    const notice = profileService.consumeAuthNotice();
    if (notice) {
      hud?.setSignedIn(false);
      hud?.setAuthError(notice);
      hud?.showToast(notice, 'info');
    }
    hud?.syncPilotProfile(active, profileService.getLeaderboard(12), profileService.isLeaderboardOffline());
  };

  const sim = new KiteSimulation({
    onLineSnap: () => {
      audio.playSnap();
      world.spawnBurst(sim.kitePos, 0xe85a40, 18);
      void profileService.recordCompletedRun(getRunSnapshot()).then(({ isNewBest }) => {
        hud?.setNewBestFlag(isNewBest);
        refreshProfileUi();
      });
      persistRecords();
    },
    onLineSnag: (_side, severity, pivot) => {
      audio.playImpact(severity === 'deep' ? 5.5 : 2.6);
      world.spawnBurst(pivot, severity === 'deep' ? 0xd98a2b : 0x4ca65c, severity === 'deep' ? 12 : 8);
      pulseGamepadHaptic(severity === 'deep' ? 0.55 : 0.25, severity === 'deep' ? 0.4 : 0.15, 110);
    },
    onLineUnsnag: (_side, pulledLoose, pivot) => {
      audio.playClick();
      world.spawnBurst(pivot, pulledLoose ? 0x6ec97a : 0x9be6de, pulledLoose ? 9 : 7);
    },
    onPanelTear: () => {
      audio.playPanelTear();
      world.spawnBurst(sim.kitePos, 0xf2d9b1, 10);
    },
    onImpact: (severity) => {
      audio.playImpact(severity);
      world.spawnBurst(sim.kitePos, 0xd8c3a5, 12);
      pulseGamepadHaptic(0.45, Math.min(0.7, severity * 0.08), 120);
    },
    onWaterSplash: (pos) => {
      audio.playWaterSplash();
      world.spawnBurst(pos, 0x52e0eb, 24);
      world.spawnBurst(pos, 0xffffff, 14);
    },
    onTangle: () => {
      audio.playPanelTear();
      world.spawnBurst(sim.kitePos, 0x3b8c52, 14);
    },
    onRescueComplete: () => {
      audio.playSnip();
      world.spawnBurst(sim.kitePos, 0x6ce8dc, 22);
    },
    onBirdHit: () => {
      audio.playChirp();
      world.spawnBurst(sim.kitePos, 0xfff0d0, 12);
    },
    onGoldenBirdHit: (ev) => {
      audio.playGoldenBirdChime(sim.comboCount);
      world.spawnBurst(ev.position, 0xffd740, 26);
      world.spawnBurst(ev.position, 0xffffff, 12);
      pulseGamepadHaptic(0.22, 0.16, 85);
      void profileService.syncLiveRecords(getRunSnapshot()).then(() => refreshProfileUi());
      persistRecords();
    },
    onGateCleared: (ev) => {
      audio.playGateChime(ev.sequenceIndex, sim.comboCount, ev.patternComplete);
      world.spawnGateClearEffect(ev.position, ev.hue, ev.patternComplete);
      world.spawnBurst(sim.kitePos, ev.patternComplete ? 0xfff3a8 : 0xffe07d, ev.patternComplete ? 24 : 14);
      pulseGamepadHaptic(0.18, ev.patternComplete ? 0.25 : 0.08, 70);
      void profileService.syncLiveRecords(getRunSnapshot()).then(() => refreshProfileUi());
      persistRecords();
    },
    onTrick: (trick) => {
      audio.playTrickChime(sim.comboCount);
      world.spawnBurst(sim.kitePos, 0x8ae6d8, 12);
      pulseGamepadHaptic(0.16, 0.08, 60);
      if (trick.totalPoints >= 150) {
        void profileService.syncLiveRecords(getRunSnapshot()).then(() => refreshProfileUi());
        persistRecords();
      }
    },
    onLanding: () => {
      audio.playLandingChime();
      world.spawnBurst(sim.kitePos, 0xa8e08a, 14);
      void profileService.syncLiveRecords(getRunSnapshot()).then(() => refreshProfileUi());
      persistRecords();
    },
    onStageComplete: (_stageNumber, tourComplete) => {
      audio.playGateChime(7, 3, true);
      world.spawnBurst(sim.kitePos, tourComplete ? 0xffe875 : 0x56d99a, 32);
      pulseGamepadHaptic(0.3, 0.35, 160);
      void profileService.recordCompletedRun(getRunSnapshot()).then(({ isNewBest }) => {
        hud?.setNewBestFlag(isNewBest);
        refreshProfileUi();
      });
      persistRecords();
    },
    onStageFailed: () => {
      void profileService.recordCompletedRun(getRunSnapshot()).then(({ isNewBest }) => {
        hud?.setNewBestFlag(isNewBest);
        refreshProfileUi();
      });
      persistRecords();
    },
    onToast: (msg, tone) => {
      hud?.showToast(msg, tone);
    },
  });

  sim.bestScore = Math.max(savedData.bestScore, initialPilot.stats.highScore);
  sim.bestTimeSec = Math.max(savedData.bestTimeSec, initialPilot.stats.bestFlightTimeSec);
  sim.progressiveHighestUnlocked = savedData.progressiveHighestUnlocked;
  sim.progressiveTourCompleted = savedData.progressiveTourCompleted;
  sim.setLineSet(savedData.preferredLine, savedData.preferredLength);
  sim.applySettings(savedData.settings);
  if (savedData.preferredMode === 'progressive') {
    sim.setGameMode('progressive', savedData.progressiveStageIndex);
  } else {
    sim.setGameMode('regular', savedData.progressiveStageIndex);
    sim.setLevel(savedData.preferredLevel);
  }

  world = new PassWorld(canvas, sim);

  const persistRecords = (): void => {
    const active = profileService.getActivePilot();
    void savePersistentData({
      bestScore: Math.max(savedData.bestScore, active.stats.highScore, Math.floor(sim.score), sim.bestScore),
      bestTimeSec: Math.max(savedData.bestTimeSec, active.stats.bestFlightTimeSec, sim.flightTimeSec, sim.bestTimeSec),
      preferredMode: sim.gameMode,
      preferredLine: sim.lineWeight,
      preferredLength: sim.lineLengthId,
      preferredLevel: sim.levelId,
      progressiveStageIndex: sim.progressiveStageIndex,
      progressiveHighestUnlocked: sim.progressiveHighestUnlocked,
      progressiveTourCompleted: sim.progressiveTourCompleted,
      muted: audio.isMuted(),
      settings: sim.settings,
      music: music.getSettings(),
    });
  };

  const applyAllSound = (muted: boolean): void => {
    audio.setMuted(muted);
    music.setMuted(muted);
    audio.unlock();
    if (!muted) audio.playClick();
    hud.setAllSound(muted);
    persistRecords();
  };

  hud = new HudOverlay(
    sim.lineWeight,
    sim.lineLengthId,
    sim.levelId,
    sim.settings,
    {
      onSelectMode: (mode: GameMode, stageIndex: number) => {
        audio.unlock();
        audio.playClick();
        sim.setGameMode(mode, stageIndex);
        world.syncLevelVisuals(sim.levelId);
        persistRecords();
      },
      onSelectLine: (weight) => {
        audio.unlock();
        audio.playClick();
        sim.setLineSet(weight, sim.lineLengthId);
        persistRecords();
      },
      onSelectLength: (lengthId) => {
        audio.unlock();
        audio.playClick();
        sim.setLineSet(sim.lineWeight, lengthId);
        persistRecords();
      },
      onSelectLevel: (levelId) => {
        audio.unlock();
        audio.playClick();
        sim.setLevel(levelId);
        world.syncLevelVisuals(levelId);
        persistRecords();
      },
      onLaunch: (weight, lengthId, levelId) => {
        audio.unlock();
        audio.playClick();
        hud.setSettingsOpen(false);
        hud.setProfileOpen(false);
        hud.setNewBestFlag(false);
        sim.launch(weight, lengthId, levelId);
        world.syncLevelVisuals(sim.levelId);
        updateTouchGamepad(true, false, sim.settings.controlScheme);
        persistRecords();
      },
      onNextStage: () => {
        audio.unlock();
        audio.playClick();
        hud.setSettingsOpen(false);
        hud.setProfileOpen(false);
        hud.setNewBestFlag(false);
        const nextIdx = Math.min(PROGRESSIVE_STAGES.length - 1, sim.progressiveStageIndex + 1);
        sim.launchProgressive(nextIdx, sim.lineWeight, sim.lineLengthId);
        hud.setGameMode('progressive', nextIdx, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
        world.syncLevelVisuals(sim.levelId);
        updateTouchGamepad(true, false, sim.settings.controlScheme);
        persistRecords();
      },
      onRetryStage: () => {
        audio.unlock();
        audio.playClick();
        hud.setSettingsOpen(false);
        hud.setProfileOpen(false);
        hud.setNewBestFlag(false);
        sim.launchProgressive(sim.progressiveStageIndex, sim.lineWeight, sim.lineLengthId);
        world.syncLevelVisuals(sim.levelId);
        updateTouchGamepad(true, false, sim.settings.controlScheme);
        persistRecords();
      },
      onPlayTourAgain: () => {
        audio.unlock();
        audio.playClick();
        hud.setSettingsOpen(false);
        hud.setProfileOpen(false);
        hud.setNewBestFlag(false);
        sim.launchProgressive(0, sim.lineWeight, sim.lineLengthId);
        hud.setGameMode('progressive', 0, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
        world.syncLevelVisuals(sim.levelId);
        updateTouchGamepad(true, false, sim.settings.controlScheme);
        persistRecords();
      },
      onToggleMute: () => {
        applyAllSound(!audio.isMuted());
      },
      onSetAllSound: (muted) => {
        applyAllSound(muted);
      },
      onOpenSetup: () => {
        audio.unlock();
        audio.playClick();
        if (sim.screen === 'playing' && (sim.score > 0 || sim.flightTimeSec >= 2.0)) {
          void profileService.syncLiveRecords(getRunSnapshot()).then(() => refreshProfileUi());
        }
        sim.screen = 'title';
        hud.setGameMode(sim.gameMode, sim.progressiveStageIndex, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
        updateTouchGamepad(false, false, sim.settings.controlScheme);
      },
      onDeployDrone: () => {
        audio.unlock();
        audio.playClick();
        hud.setSettingsOpen(false);
        hud.setProfileOpen(false);
        sim.deployRescueDrone();
      },
      onResetLaunch: () => {
        audio.unlock();
        audio.playClick();
        hud.setSettingsOpen(false);
        hud.setProfileOpen(false);
        sim.resetToCleanLaunch();
        updateTouchGamepad(true, false, sim.settings.controlScheme);
      },
      onMusicChange: (choice) => {
        audio.unlock();
        music.setChoice(choice);
        persistRecords();
      },
      onMusicFile: (file) => {
        audio.unlock();
        void music.loadCustomFile(file).then((ok) => {
          if (!ok) {
            hud.showToast('That audio file could not be played. Choose an mp3, wav, or ogg.', 'info');
            return;
          }
          hud.setMusic(music.getSettings());
          persistRecords();
          hud.showToast(`Playing ${file.name}`, 'info');
        });
      },
      onSettingsChange: (nextSettings: ControlSettings) => {
        sim.applySettings(nextSettings);
        if (sim.screen === 'playing') {
          sim.bridlePitchDeg = nextSettings.bridlePresetDeg;
          const needsDrone = sim.kiteStatus === 'tangled' || sim.kiteStatus === 'crashed' || sim.kiteStatus === 'snapped';
          updateTouchGamepad(!hud.isAnyModalOpen(), needsDrone, nextSettings.controlScheme);
        }
        persistRecords();
      },
      onSettingsOpenChange: () => {
        paused = hud.isAnyModalOpen();
        music.setGamePaused(paused);
        if (sim.screen === 'playing') {
          const needsDrone = sim.kiteStatus === 'tangled' || sim.kiteStatus === 'crashed' || sim.kiteStatus === 'snapped';
          updateTouchGamepad(!paused, needsDrone, sim.settings.controlScheme);
        }
      },
      onPauseOpenChange: () => {
        paused = hud.isAnyModalOpen();
        music.setGamePaused(paused);
        if (sim.screen === 'playing') {
          const needsDrone = sim.kiteStatus === 'tangled' || sim.kiteStatus === 'crashed' || sim.kiteStatus === 'snapped';
          updateTouchGamepad(!paused, needsDrone, sim.settings.controlScheme);
        }
      },
      onControlsOpenChange: () => {
        paused = hud.isAnyModalOpen();
        music.setGamePaused(paused);
        if (sim.screen === 'playing') {
          const needsDrone = sim.kiteStatus === 'tangled' || sim.kiteStatus === 'crashed' || sim.kiteStatus === 'snapped';
          updateTouchGamepad(!paused, needsDrone, sim.settings.controlScheme);
        }
      },
      onProfileOpenChange: (open: boolean) => {
        paused = hud.isAnyModalOpen();
        music.setGamePaused(paused);
        if (open) {
          if (sim.screen === 'playing' && (sim.score > 0 || sim.flightTimeSec >= 1.0)) {
            void profileService.syncLiveRecords(getRunSnapshot()).then(() => refreshProfileUi());
          } else {
            refreshProfileUi();
          }
        }
        if (sim.screen === 'playing') {
          const needsDrone = sim.kiteStatus === 'tangled' || sim.kiteStatus === 'crashed' || sim.kiteStatus === 'snapped';
          updateTouchGamepad(!paused, needsDrone, sim.settings.controlScheme);
        }
      },
      onSignInPilot: (callsign: string, password: string) => {
        audio.unlock();
        audio.playClick();
        void profileService.signInAccount(callsign, password).then((res) => {
          if (!res.ok) {
            hud.setAuthError(res.message);
            return;
          }
          hud.setSignedIn(true, res.pilot.callsign);
          refreshProfileUi();
          hud.showToast(`Signed in as ${res.pilot.callsign}`, 'info');
        });
      },
      onCreatePilot: (callsign: string, password: string) => {
        audio.unlock();
        audio.playClick();
        void profileService.createAccount(callsign, password).then((res) => {
          if (!res.ok) {
            hud.setAuthError(res.message);
            return;
          }
          hud.setSignedIn(true, res.pilot.callsign);
          refreshProfileUi();
          hud.showToast(`Welcome, Pilot ${res.pilot.callsign}!`, 'info');
        });
      },
      onSignOutPilot: () => {
        audio.unlock();
        audio.playClick();
        void profileService.signOutAccount().then(() => {
          hud.setSignedIn(false);
          refreshProfileUi();
          hud.showToast('Signed out. Sign in again to save scores to the leaderboard.', 'info');
        });
      },
    },
    sim.gameMode,
    sim.progressiveStageIndex,
    sim.progressiveHighestUnlocked,
    sim.progressiveTourCompleted
  );
  hud.setMusic(savedData.music);
  hud.setAllSound(savedData.muted);
  refreshProfileUi();
  hud.setSignedIn(profileService.isSignedIn(), profileService.getActivePilot().callsign);
  window.setInterval(() => {
    void profileService.refreshLeaderboard().then(() => refreshProfileUi());
  }, 8000);
  const bootTelemetry = sim.getTelemetry();
  bootTelemetry.muted = savedData.muted;
  hud.update(bootTelemetry, 0);

  void world.loadModels();

  registerAutoSave(() => {
    const active = profileService.getActivePilot();
    return {
      bestScore: Math.max(savedData.bestScore, active.stats.highScore, Math.floor(sim.score), sim.bestScore),
      bestTimeSec: Math.max(savedData.bestTimeSec, active.stats.bestFlightTimeSec, sim.flightTimeSec, sim.bestTimeSec),
      preferredMode: sim.gameMode,
      preferredLine: sim.lineWeight,
      preferredLength: sim.lineLengthId,
      preferredLevel: sim.levelId,
      progressiveStageIndex: sim.progressiveStageIndex,
      progressiveHighestUnlocked: sim.progressiveHighestUnlocked,
      progressiveTourCompleted: sim.progressiveTourCompleted,
      muted: audio.isMuted(),
      settings: sim.settings,
      music: music.getSettings(),
    };
  });

  // Input state tracking (Standard + Two-Handed Symmetric Keyboard + PS5 DualSense + Mouse Flight)
  const keys = new Set<string>();
  const forcedInput: Partial<InputState> = {};
  const mouseReticle = document.getElementById('mouse-flight-reticle') as HTMLElement | null;
  let pointerDown = false;
  let pointerSteer = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let mouseActive = false;
  let mouseNdcX = 0;
  let mouseNdcY = 0;
  let mouseClientX = -100;
  let mouseClientY = -100;
  let mouseLeftHeld = false;
  let mouseLeftDownTime = 0;
  let mouseLeftDownX = 0;
  let mouseLeftDownY = 0;
  let mouseLeftDragged = false;
  let mouseRightHeld = false;
  let mouseSnapStallTimer = 0;
  let mousePopLaunchTimer = 0;
  let padSnapStallTimer = 0;
  let padPopLaunchTimer = 0;
  let reticlePulseTimer = 0;
  let smoothedMouseSteer = 0;
  let prevMouseHeadingPsi = 0;
  let smoothedHeadingRate = 0;
  let mouseTurnSign: -1 | 1 = 1;
  const kiteScreenProj = new THREE.Vector3();
  const mouseRaycaster = new THREE.Raycaster();
  const mouseNdcVec = new THREE.Vector2();
  const mouseOriginRel = new THREE.Vector3();
  const mouseTargetPos = new THREE.Vector3();
  const mouseRVec = new THREE.Vector3();
  const mouseERight = new THREE.Vector3();
  const mouseEUp = new THREE.Vector3();
  const mouseLastValidRight = new THREE.Vector3(1, 0, 0);
  const mouseToTarget = new THREE.Vector3();
  const mouseWorldUp = new THREE.Vector3(0, 1, 0);
  let popLatch = false;
  let quickTrickLatch: QuickTrickTrigger = 'none';
  let prevPadButtons: boolean[] = [];
  let lastHapticTime = 0;
  let lastWalkBackTapTime = 0;
  let walkBackBurstTimer = 0;
  let walkBackSprintHeld = false;

  const isWalkBackKey = (code: string): boolean => {
    if (sim.settings.controlScheme === 'symmetric') {
      return code === 'KeyX' || code === 'Period' || code === 'ArrowDown';
    }
    return code === 'KeyS' || code === 'ArrowDown' || code === 'S';
  };

  const hasAnyWalkBackKeyHeld = (): boolean => {
    if (sim.settings.controlScheme === 'symmetric') {
      return keys.has('KeyX') || keys.has('Period') || keys.has('ArrowDown');
    }
    return keys.has('KeyS') || keys.has('ArrowDown') || keys.has('S');
  };

  const pulseMouseReticle = (): void => {
    reticlePulseTimer = 0.22;
  };

  const updateMouseCoords = (clientX: number, clientY: number): void => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      mouseNdcX = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdcY = -(((clientY - rect.top) / rect.height) * 2 - 1);
      mouseClientX = clientX - rect.left;
      mouseClientY = clientY - rect.top;
      mouseActive = true;
    }
  };

  const pulseGamepadHaptic = (weak: number, strong: number, durationMs: number): void => {
    const now = performance.now();
    if (now - lastHapticTime < 90) return;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      const actuator = (pad as Gamepad & {
        vibrationActuator?: {
          playEffect?: (
            type: string,
            params: { duration: number; strongMagnitude: number; weakMagnitude: number }
          ) => Promise<void>;
        };
      }).vibrationActuator;
      if (actuator?.playEffect) {
        lastHapticTime = now;
        try {
          void actuator.playEffect('dual-rumble', {
            duration: durationMs,
            strongMagnitude: THREE.MathUtils.clamp(strong, 0, 1),
            weakMagnitude: THREE.MathUtils.clamp(weak, 0, 1),
          });
        } catch {
          // Ignore unsupported browser rumble implementations
        }
        break;
      }
    }
  };

  const syncConnectedGamepad = (autoSwitch = false): void => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let found: Gamepad | null = null;
    for (const p of pads) {
      if (p && p.connected) {
        found = p;
        break;
      }
    }
    sim.gamepadConnected = Boolean(found);
    sim.gamepadName = found ? found.id : null;
    hud.setGamepadStatus(sim.gamepadConnected, sim.gamepadName);

    if (found && autoSwitch && sim.settings.controlScheme !== 'dualsense') {
      sim.settings.controlScheme = 'dualsense';
      hud.setControlScheme('dualsense');
      const isDualSense = /dualsense|054c|playstation|wireless controller|sony/i.test(found.id);
      hud.showToast(
        isDualSense ? 'PS5 DualSense Connected — Control Map Active!' : 'Controller Connected — DualSense Map Active!',
        'info'
      );
      persistRecords();
    }
  };

  window.addEventListener('gamepadconnected', () => {
    syncConnectedGamepad(true);
  });
  window.addEventListener('gamepaddisconnected', () => {
    syncConnectedGamepad(false);
    hud.showToast('Controller disconnected — Keyboard active', 'info');
  });
  syncConnectedGamepad(false);

  const onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target;
    const isTextInput =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      (target instanceof HTMLElement && target.isContentEditable);

    if (e.code === 'Escape' && hud.isProfileOpen()) {
      e.preventDefault();
      audio.playClick();
      hud.setProfileOpen(false);
      return;
    }

    if (e.code === 'Escape' && hud.isControlsOpen()) {
      e.preventDefault();
      audio.playClick();
      hud.setControlsOpen(false);
      return;
    }

    if (isTextInput || hud.isProfileOpen() || hud.isControlsOpen()) {
      return;
    }

    audio.unlock();
    const wasDown = keys.has(e.code);
    keys.add(e.code);

    if (e.code === 'Escape') {
      e.preventDefault();
      audio.playClick();
      if (hud.isSettingsOpen()) {
        hud.setSettingsOpen(false);
      } else if (hud.isPauseOpen()) {
        hud.setPauseOpen(false);
      } else if (sim.screen === 'playing') {
        hud.setPauseOpen(true);
      } else {
        hud.toggleSettings();
      }
      return;
    }

    if (e.code === 'Tab') {
      e.preventDefault();
      audio.playClick();
      hud.toggleSettings();
      return;
    }

    if (hud.isSettingsOpen() || hud.isPauseOpen() || hud.isControlsOpen()) return;

    // Quick double-tap walk-back -> Power Run Backward burst (Standard S/↓, Symmetric X/./↓, Mouse S/↓)
    if (!e.repeat && !wasDown && sim.screen === 'playing' && isWalkBackKey(e.code)) {
      const nowMs = performance.now();
      if (nowMs - lastWalkBackTapTime <= 340) {
        walkBackBurstTimer = 0.85;
        walkBackSprintHeld = true;
        lastWalkBackTapTime = 0;
      } else {
        lastWalkBackTapTime = nowMs;
      }
    }

    if (e.code === 'KeyC' && sim.screen === 'playing') {
      audio.playClick();
      hud.toggleCombos();
    }
    if (e.code === 'KeyT') {
      sim.deployRescueDrone();
    }
    if (e.code === 'KeyR') {
      audio.playClick();
      sim.resetToCleanLaunch();
      updateTouchGamepad(true, false, sim.settings.controlScheme);
    }
    if (sim.settings.controlScheme === 'symmetric') {
      if (sim.screen === 'playing') {
        if (e.code === 'KeyQ') {
          quickTrickLatch = keys.has('Semicolon') ? 'axel-right' : 'axel-left';
        } else if (e.code === 'KeyE') {
          quickTrickLatch = 'fade';
        } else if (e.code === 'KeyF') {
          quickTrickLatch = 'turtle';
        }
      }
    } else if (e.code === 'KeyF') {
      popLatch = true;
    }
    // Secondary 1-key trick triggers (1=Axel Left, 2=Axel Right, 3=Turtle, 4=Fade, 5=Lazy Susan)
    if (sim.screen === 'playing') {
      if (e.code === 'Digit1') quickTrickLatch = 'axel-left';
      else if (e.code === 'Digit2') quickTrickLatch = 'axel-right';
      else if (e.code === 'Digit3') quickTrickLatch = 'turtle';
      else if (e.code === 'Digit4') quickTrickLatch = 'fade';
      else if (e.code === 'Digit5') quickTrickLatch = 'lazy-susan';
    }

    if (e.code === 'Enter') {
      if (sim.screen !== 'playing') {
        if (sim.gameMode === 'progressive' && sim.screen === 'gameover') {
          if (sim.progressiveStatus === 'stage_complete') {
            const nextIdx = Math.min(PROGRESSIVE_STAGES.length - 1, sim.progressiveStageIndex + 1);
            sim.launchProgressive(nextIdx, sim.lineWeight, sim.lineLengthId);
            hud.setGameMode('progressive', nextIdx, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
          } else if (sim.progressiveStatus === 'tour_complete') {
            sim.launchProgressive(0, sim.lineWeight, sim.lineLengthId);
            hud.setGameMode('progressive', 0, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
          } else {
            sim.launchProgressive(sim.progressiveStageIndex, sim.lineWeight, sim.lineLengthId);
          }
        } else {
          sim.launch(sim.lineWeight, sim.lineLengthId, sim.levelId);
        }
        world.syncLevelVisuals(sim.levelId);
        updateTouchGamepad(true, false, sim.settings.controlScheme);
      } else if (sim.kiteStatus === 'landed' || sim.kiteStatus === 'crashed' || sim.kiteStatus === 'tangled') {
        audio.playClick();
        sim.triggerQuickLaunch();
      }
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Quote', 'Semicolon', 'Period'].includes(e.code)) {
      if (sim.screen === 'playing') e.preventDefault();
    }
  };

  const onKeyUp = (e: KeyboardEvent): void => {
    keys.delete(e.code);
    if (!hasAnyWalkBackKeyHeld()) {
      walkBackSprintHeld = false;
    }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => {
    keys.clear();
    walkBackBurstTimer = 0;
    walkBackSprintHeld = false;
    lastWalkBackTapTime = 0;
    pointerDown = false;
    pointerSteer = 0;
    mouseLeftHeld = false;
    mouseLeftDragged = false;
    mouseRightHeld = false;
    mouseActive = false;
    smoothedMouseSteer = 0;
  });

  // Prevent browser context menu on canvas so Right-Click cleanly triggers Snap Stall
  canvas.addEventListener('contextmenu', (e) => {
    if (sim.settings.controlScheme === 'mouse' || sim.screen === 'playing') {
      e.preventDefault();
    }
  });

  // Pointer input: Mouse Flight smooth path/hold-LMB steering + quick-tap tricks vs legacy pointer drag
  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    updateMouseCoords(e.clientX, e.clientY);

    if (sim.settings.controlScheme === 'mouse' && sim.screen === 'playing' && !hud.isAnyModalOpen()) {
      if (e.button === 0) {
        // Shift+LMB = Fade, Ctrl+LMB = Turtle / Relaunch
        // Plain LMB: Hold/drag smoothly steers the kite toward the cursor; quick stationary tap triggers a single clean Axel
        if (e.shiftKey) {
          quickTrickLatch = 'fade';
          pulseMouseReticle();
        } else if (e.ctrlKey || e.metaKey) {
          if (sim.kiteStatus === 'landed' || sim.kiteStatus === 'crashed') {
            audio.playClick();
            sim.triggerQuickLaunch();
          } else {
            quickTrickLatch = 'turtle';
          }
          pulseMouseReticle();
        } else if (sim.kiteStatus === 'landed') {
          audio.playClick();
          sim.triggerQuickLaunch();
          pulseMouseReticle();
        } else {
          mouseLeftHeld = true;
          mouseLeftDownTime = performance.now();
          mouseLeftDownX = e.clientX;
          mouseLeftDownY = e.clientY;
          mouseLeftDragged = false;
          canvas.setPointerCapture?.(e.pointerId);
        }
      } else if (e.button === 2) {
        // Right Click: Snap Stall (hold or quick click)
        e.preventDefault();
        mouseRightHeld = true;
        mouseSnapStallTimer = 0.45;
        pulseMouseReticle();
      } else if (e.button === 1) {
        // Middle Click: Fade
        e.preventDefault();
        quickTrickLatch = 'fade';
        pulseMouseReticle();
      }
      return;
    }

    pointerDown = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    updateMouseCoords(e.clientX, e.clientY);
    if (mouseLeftHeld && !mouseLeftDragged) {
      if (Math.hypot(e.clientX - mouseLeftDownX, e.clientY - mouseLeftDownY) > 10) {
        mouseLeftDragged = true;
      }
    }
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    if (
      sim.settings.controlScheme !== 'mouse' &&
      pointerDown &&
      sim.screen === 'playing' &&
      !hud.isAnyModalOpen()
    ) {
      pointerSteer = THREE.MathUtils.clamp(pointerSteer + dx * 0.014, -1, 1);
      world.addLookDelta(dx * 0.35, dy * 0.35);
    }
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (sim.settings.controlScheme !== 'mouse' || sim.screen !== 'playing' || hud.isAnyModalOpen()) return;
      e.preventDefault();
      audio.unlock();
      if (e.deltaY > 0) {
        // Wheel Down: Turtle
        quickTrickLatch = 'turtle';
        pulseMouseReticle();
      } else if (e.deltaY < 0) {
        // Wheel Up: Pop Launch (relaunch if landed/crashed, else crisp slack pop + upward flare)
        if (sim.kiteStatus === 'landed' || sim.kiteStatus === 'crashed') {
          audio.playClick();
          sim.triggerQuickLaunch();
        } else {
          popLatch = true;
          mousePopLaunchTimer = 0.22;
        }
        pulseMouseReticle();
      }
    },
    { passive: false }
  );

  const endPointer = (e?: PointerEvent): void => {
    if (e && e.button === 0 && mouseLeftHeld) {
      const heldMs = performance.now() - mouseLeftDownTime;
      const isQuickTap = !mouseLeftDragged && heldMs < 210;
      mouseLeftHeld = false;
      mouseLeftDragged = false;
      if (
        isQuickTap &&
        sim.settings.controlScheme === 'mouse' &&
        sim.screen === 'playing' &&
        !hud.isAnyModalOpen() &&
        sim.kiteStatus === 'flying' &&
        sim.axelState === 'none' &&
        !sim.lazySusanActive
      ) {
        const inTurtle = sim.turtleState === 'active';
        if (inTurtle) {
          quickTrickLatch = 'lazy-susan';
        } else {
          kiteScreenProj.copy(sim.kitePos).project(world.camera);
          const kiteNdcX = kiteScreenProj.z >= -1 && kiteScreenProj.z <= 1 ? kiteScreenProj.x : 0;
          quickTrickLatch = mouseNdcX >= kiteNdcX ? 'axel-right' : 'axel-left';
        }
        pulseMouseReticle();
      }
    } else if (!e) {
      mouseLeftHeld = false;
      mouseLeftDragged = false;
    }
    if (!e || e.button === 2) {
      mouseRightHeld = false;
    }
    pointerDown = false;
    pointerSteer = 0;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', () => endPointer());
  canvas.addEventListener('pointerleave', () => {
    mouseRightHeld = false;
  });
  document.addEventListener('mouseleave', () => {
    if (!mouseLeftHeld) {
      mouseActive = false;
    }
    mouseRightHeld = false;
  });
  window.addEventListener('pointermove', (e) => {
    updateMouseCoords(e.clientX, e.clientY);
    if (mouseLeftHeld && !mouseLeftDragged) {
      if (Math.hypot(e.clientX - mouseLeftDownX, e.clientY - mouseLeftDownY) > 10) {
        mouseLeftDragged = true;
      }
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button === 0 && mouseLeftHeld) {
      mouseLeftHeld = false;
      mouseLeftDragged = false;
    }
    if (e.button === 2) mouseRightHeld = false;
  });

  const onResize = (): void => world.handleResize();
  window.addEventListener('resize', onResize);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  const gatherInput = (dtStep = 1 / 60): void => {
    if (mouseSnapStallTimer > 0) mouseSnapStallTimer = Math.max(0, mouseSnapStallTimer - dtStep);
    if (mousePopLaunchTimer > 0) mousePopLaunchTimer = Math.max(0, mousePopLaunchTimer - dtStep);
    if (padSnapStallTimer > 0) padSnapStallTimer = Math.max(0, padSnapStallTimer - dtStep);
    if (padPopLaunchTimer > 0) padPopLaunchTimer = Math.max(0, padPopLaunchTimer - dtStep);

    let steer = 0;
    let leftHandlePull = 0;
    let rightHandlePull = 0;
    let bridlePitchDelta = 0;
    let moveForward = 0;
    let moveStrafe = 0;
    let sprint = false;
    let pullFlare = false;
    let popSlack = popLatch;
    let quickTrick: QuickTrickTrigger = quickTrickLatch;
    let deployDrone = false;
    popLatch = false;
    quickTrickLatch = 'none';

    if (sim.settings.controlScheme === 'symmetric') {
      // Creator's Two-Handed Symmetric Keyboard Layout:
      // Kite Steering:  S (Pull Left Handle), ; (Pull Right Handle)
      // Pilot Movement: W / P / ArrowUp (Walk Forward / Give Ground),
      //                 X / . / ArrowDown (Walk Backward / Gain Ground),
      //                 A / ArrowLeft (Walk Left), ' / ArrowRight (Walk Right)
      // Tricks/Utility: Space (Snap Stall / Dual Pull), Q (Axel 360°), E (Fade), F (Turtle), T (Drone), R (Reset)
      if (keys.has('KeyW') || keys.has('KeyP') || keys.has('ArrowUp')) moveForward += 1;
      if (keys.has('KeyX') || keys.has('Period') || keys.has('ArrowDown')) moveForward -= 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveStrafe -= 1;
      if (keys.has('Quote') || keys.has('ArrowRight')) moveStrafe += 1;

      if (keys.has('KeyS') || keys.has('S')) leftHandlePull = 1;
      if (keys.has('Semicolon')) rightHandlePull = 1;

      // Both handles pulled together (S + ;) or Space = Dual Pull / Snap Stall / Flare / Launch
      if (leftHandlePull > 0.5 && rightHandlePull > 0.5) {
        pullFlare = true;
      } else {
        steer = rightHandlePull - leftHandlePull;
      }

      if (keys.has('Space') || keys.has(' ')) pullFlare = true;
    } else if (sim.settings.controlScheme === 'mouse') {
      // Mouse Flight Layout:
      // 3D Pilot Walking with one hand (WASD / Arrow Keys):
      if (keys.has('KeyW') || keys.has('ArrowUp') || keys.has('W')) moveForward += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown') || keys.has('S')) moveForward -= 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft') || keys.has('A')) moveStrafe -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight') || keys.has('D')) moveStrafe += 1;

      if (keys.has('Space') || keys.has(' ')) pullFlare = true;
      if (keys.has('KeyF') || keys.has('F')) popSlack = true;

      // Smooth 3D Tether-Sphere Path Steering toward cursor (critically damped, zero squiggle/wiggle)
      let dHeading = sim.headingPsi - prevMouseHeadingPsi;
      while (dHeading > Math.PI) dHeading -= Math.PI * 2;
      while (dHeading < -Math.PI) dHeading += Math.PI * 2;
      const instHeadingRate = dHeading / Math.max(1 / 240, dtStep);
      smoothedHeadingRate = THREE.MathUtils.lerp(
        smoothedHeadingRate,
        instHeadingRate,
        1 - Math.exp(-18.0 * dtStep)
      );
      prevMouseHeadingPsi = sim.headingPsi;

      const canMouseSteer =
        mouseActive &&
        sim.screen === 'playing' &&
        !hud.isAnyModalOpen() &&
        sim.kiteStatus !== 'landed' &&
        sim.kiteStatus !== 'tangled' &&
        sim.kiteStatus !== 'rescuing' &&
        sim.kiteStatus !== 'snapped' &&
        sim.axelState !== 'spinning' &&
        sim.turtleState !== 'active' &&
        !sim.lazySusanActive;

      if (canMouseSteer) {
        const radius = Math.max(4.0, sim.lineSnagged ? sim.actualDistM : sim.lineLengthM);
        mouseNdcVec.set(mouseNdcX, mouseNdcY);
        mouseRaycaster.setFromCamera(mouseNdcVec, world.camera);

        // Intersect cursor ray with the wind-window tether sphere centered at sim.hands
        mouseOriginRel.subVectors(mouseRaycaster.ray.origin, sim.hands);
        const rayDir = mouseRaycaster.ray.direction;
        const b = mouseOriginRel.dot(rayDir);
        const c = mouseOriginRel.lengthSq() - radius * radius;
        const disc = Math.max(0, b * b - c);
        const tHit = -b + Math.sqrt(disc);
        mouseTargetPos.copy(mouseRaycaster.ray.origin).addScaledVector(rayDir, Math.max(1.0, tHit));

        // Clamp cursor target inside the wider flyable wind window hemisphere (~86.5° max edge, ~83° zenith, above terrain)
        mouseToTarget.subVectors(mouseTargetPos, sim.hands);
        const targetLen = mouseToTarget.length();
        if (targetLen > 0.1) {
          mouseToTarget.divideScalar(targetLen);
        } else {
          mouseToTarget.set(0, 0.3, -0.95).normalize();
        }
        const winLen = Math.hypot(sim.windVector.x, sim.windVector.z);
        const winX = winLen > 0.05 ? sim.windVector.x / winLen : 0;
        const winZ = winLen > 0.05 ? sim.windVector.z / winLen : -1;
        const dotWin = mouseToTarget.x * winX + mouseToTarget.z * winZ;
        const minDotWin = 0.06; // ~86.5 deg max window angle matches widened wind window
        if (dotWin < minDotWin) {
          const push = minDotWin - dotWin;
          mouseToTarget.x += winX * push;
          mouseToTarget.z += winZ * push;
          mouseToTarget.normalize();
        }
        // Keep safely below zenith singularity (~83 deg max elevation)
        const maxZenithY = 0.9925;
        if (mouseToTarget.y > maxZenithY) {
          mouseToTarget.y = maxZenithY;
          const horizSq = mouseToTarget.x * mouseToTarget.x + mouseToTarget.z * mouseToTarget.z;
          const wantHoriz = Math.sqrt(Math.max(0.0001, 1 - maxZenithY * maxZenithY));
          if (horizSq > 1e-6) {
            const s = wantHoriz / Math.sqrt(horizSq);
            mouseToTarget.x *= s;
            mouseToTarget.z *= s;
          } else {
            mouseToTarget.x = winX * wantHoriz;
            mouseToTarget.z = winZ * wantHoriz;
          }
        }
        mouseTargetPos.copy(sim.hands).addScaledVector(mouseToTarget, radius);
        const minTargetY = getTerrainHeight(mouseTargetPos.x, mouseTargetPos.z) + 1.2;
        if (mouseTargetPos.y < minTargetY) {
          mouseTargetPos.y = minTargetY;
          mouseToTarget.subVectors(mouseTargetPos, sim.hands).normalize();
          mouseTargetPos.copy(sim.hands).addScaledVector(mouseToTarget, radius);
        }

        // Build exact local spherical tangent basis (eRight, eUp) at the kite's 3D position
        mouseRVec.subVectors(sim.kitePos, sim.hands);
        const rLen = mouseRVec.length();
        if (rLen > 0.1) {
          mouseRVec.divideScalar(rLen);
        } else {
          mouseRVec.set(0, 0, -1);
        }
        mouseERight.crossVectors(mouseRVec, mouseWorldUp);
        if (mouseERight.lengthSq() < 0.0025) {
          mouseERight.copy(mouseLastValidRight);
        } else {
          mouseERight.normalize();
          mouseLastValidRight.copy(mouseERight);
        }
        mouseEUp.crossVectors(mouseERight, mouseRVec).normalize();

        // Project 3D vector from kite to cursor target into tangent plane
        mouseToTarget.subVectors(mouseTargetPos, sim.kitePos);
        const tx = mouseToTarget.dot(mouseERight);
        const ty = mouseToTarget.dot(mouseEUp);
        const dist3D = Math.hypot(tx, ty);

        // Tight, smooth arrival deadzone so the kite tracks anywhere on screen and glides cleanly through the cursor
        const innerR = radius * (0.024 + sim.settings.deadzone * 0.10);
        const outerR = radius * 0.115;
        const u = THREE.MathUtils.clamp((dist3D - innerR) / Math.max(0.4, outerR - innerR), 0, 1);
        const distGain = u * u * (3 - 2 * u);

        let targetMouseSteer = 0;
        if (distGain > 0.001) {
          const desiredPsi = Math.atan2(tx, ty);
          let angleErr = desiredPsi - sim.headingPsi;
          while (angleErr > Math.PI) angleErr -= Math.PI * 2;
          while (angleErr < -Math.PI) angleErr += Math.PI * 2;

          // Hysteresis near 180 deg behind kite so 1px cursor jitter never flips left/right turn direction
          if (Math.abs(angleErr) > 2.65) {
            angleErr = mouseTurnSign * Math.abs(angleErr);
          } else if (Math.abs(angleErr) > 0.22 && Math.abs(angleErr) < 2.2) {
            mouseTurnSign = angleErr >= 0 ? 1 : -1;
          }

          // Responsive critically damped PD steering (smooth path tracking, zero squiggling even on heavy lines)
          const kp = mouseLeftHeld ? 1.92 : 1.68;
          const kd = 0.10;
          targetMouseSteer = THREE.MathUtils.clamp((angleErr * kp - smoothedHeadingRate * kd) * distGain, -1, 1);
        }

        smoothedMouseSteer = THREE.MathUtils.lerp(
          smoothedMouseSteer,
          targetMouseSteer,
          1 - Math.exp(-22.0 * dtStep)
        );
        steer = THREE.MathUtils.clamp(steer + smoothedMouseSteer, -1, 1);
        if (smoothedMouseSteer < 0) leftHandlePull = Math.max(leftHandlePull, -smoothedMouseSteer);
        if (smoothedMouseSteer > 0) rightHandlePull = Math.max(rightHandlePull, smoothedMouseSteer);
      } else {
        smoothedMouseSteer = THREE.MathUtils.lerp(smoothedMouseSteer, 0, 1 - Math.exp(-14.0 * dtStep));
      }

      if (mouseRightHeld || mouseSnapStallTimer > 0 || mousePopLaunchTimer > 0) {
        pullFlare = true;
      }
    } else {
      // Standard Keyboard Layout (also active as keyboard fallback when PS5 DualSense preset is selected):
      // Dual-Line Handle Steering: A / D or ArrowLeft / ArrowRight
      if (keys.has('KeyA') || keys.has('ArrowLeft') || keys.has('A')) {
        steer -= 1;
        leftHandlePull = 1;
      }
      if (keys.has('KeyD') || keys.has('ArrowRight') || keys.has('D')) {
        steer += 1;
        rightHandlePull = 1;
      }

      // 3D Pilot Movement: W / Up = Walk Forward (Give Ground / Slack), S / Down = Walk Back (Gain Ground / Pull)
      if (keys.has('KeyW') || keys.has('ArrowUp') || keys.has('W')) moveForward += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown') || keys.has('S')) moveForward -= 1;

      // 3D Pilot Sidestep: Q (Left) / E (Right)
      if (keys.has('KeyQ') || keys.has('Q')) moveStrafe -= 1;
      if (keys.has('KeyE') || keys.has('E')) moveStrafe += 1;

      if (keys.has('Space') || keys.has(' ')) pullFlare = true;
      if (keys.has('KeyF') || keys.has('F')) popSlack = true;
    }

    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Shift')) sprint = true;
    if (keys.has('KeyT') || keys.has('T')) deployDrone = true;

    if (pointerDown && sim.settings.controlScheme !== 'mouse') {
      steer = THREE.MathUtils.clamp(steer + pointerSteer, -1, 1);
    }

    // Full PS5 DualSense / Standard Gamepad API Support
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let activePad: Gamepad | null = null;
    for (const p of pads) {
      if (p && p.connected) {
        activePad = p;
        break;
      }
    }

    if (activePad) {
      if (!sim.gamepadConnected) {
        syncConnectedGamepad(true);
      }
      const dz = Math.max(0.04, sim.settings.deadzone);
      const scaleAxis = (raw: number): number => {
        if (Math.abs(raw) <= dz) return 0;
        return Math.sign(raw) * ((Math.abs(raw) - dz) / Math.max(0.01, 1 - dz));
      };

      const lx = scaleAxis(activePad.axes[0] ?? 0);
      const ly = scaleAxis(-(activePad.axes[1] ?? 0)); // Up = +1 (+Lift Pitch), Down = -1 (-Speed Pitch / Pull)
      const rx = scaleAxis(activePad.axes[2] ?? 0);
      const ry = scaleAxis(-(activePad.axes[3] ?? 0)); // Up = +1 (Walk Forward / Give Ground), Down = -1 (Walk Back / Gain Ground)

      const btnPressed = (idx: number): boolean => Boolean(activePad?.buttons[idx]?.pressed);
      const btnEdge = (idx: number): boolean => btnPressed(idx) && !prevPadButtons[idx];
      const btnValue = (idx: number): number =>
        activePad?.buttons[idx]?.value ?? (activePad?.buttons[idx]?.pressed ? 1 : 0);

      // Left Stick: Controls the Kite (X-axis steers left/right, Y-axis controls bridle pitch/pull)
      if (Math.abs(lx) > 0) {
        steer = THREE.MathUtils.clamp(steer + lx, -1, 1);
        if (lx < 0) leftHandlePull = Math.max(leftHandlePull, -lx);
        if (lx > 0) rightHandlePull = Math.max(rightHandlePull, lx);
      }
      if (Math.abs(ly) > 0) {
        const pitchSign = sim.settings.invertPitch ? -1 : 1;
        bridlePitchDelta = THREE.MathUtils.clamp(bridlePitchDelta + ly * pitchSign, -1, 1);
      }

      // Right Stick: Controls 3D Pilot Walking/Movement (Up/Down = Give/Gain Ground, Left/Right = Strafe)
      // R3 (buttons[11]) or L3 (buttons[10]): Sprint Walk
      moveStrafe = THREE.MathUtils.clamp(moveStrafe + rx, -1, 1);
      moveForward = THREE.MathUtils.clamp(moveForward + ry, -1, 1);
      if (btnPressed(11) || btnPressed(10)) sprint = true;

      // L2 (buttons[6]) / R2 (buttons[7]): Optional smooth analog Left / Right handle pull
      const rawL2 = btnValue(6);
      const rawR2 = btnValue(7);
      const l2 = rawL2 > 0.05 ? Math.pow((rawL2 - 0.05) / 0.95, 1.25) : 0;
      const r2 = rawR2 > 0.05 ? Math.pow((rawR2 - 0.05) / 0.95, 1.25) : 0;
      if (l2 > 0.01 || r2 > 0.01) {
        leftHandlePull = Math.max(leftHandlePull, l2);
        rightHandlePull = Math.max(rightHandlePull, r2);
        if (l2 > 0.55 && r2 > 0.55) {
          pullFlare = true;
          steer = THREE.MathUtils.clamp(steer + (r2 - l2) * 0.5, -1, 1);
        } else {
          steer = THREE.MathUtils.clamp(steer + (r2 - l2), -1, 1);
        }
      }

      // D-Pad Up (12) / Down (13): Fine Bridle Pitch trim; D-Pad Left (14) / Right (15): Dedicated Lazy Susan
      if (btnPressed(12)) bridlePitchDelta = Math.min(1, bridlePitchDelta + 0.75);
      if (btnPressed(13)) bridlePitchDelta = Math.max(-1, bridlePitchDelta - 0.75);

      // L1 (buttons[4]): Pop Launch / Recovery (relaunch if landed/crashed, else crisp slack pop + recovery pulse)
      if (btnEdge(4)) {
        audio.unlock();
        if (sim.screen === 'playing' && (sim.kiteStatus === 'landed' || sim.kiteStatus === 'crashed')) {
          audio.playClick();
          sim.triggerQuickLaunch();
        } else {
          popSlack = true;
          padPopLaunchTimer = 0.22;
        }
      } else if (btnPressed(4)) {
        popSlack = true;
      }

      // R1 (buttons[5]): Rescue Drone
      if (btnEdge(5)) {
        audio.unlock();
        deployDrone = true;
      }

      // Dedicated Solid Face Trick Buttons:
      // Cross (0): Axel 360° (or Lazy Susan when in Turtle; also launches from Title/GameOver)
      // Circle (1): Snap Stall (solid timed pulse + hold brake)
      // Square (2): Fade Glide
      // Triangle (3): Turtle / Backflip
      if (btnEdge(0)) {
        audio.unlock();
        if (sim.screen !== 'playing') {
          if (sim.gameMode === 'progressive' && sim.screen === 'gameover') {
            if (sim.progressiveStatus === 'stage_complete') {
              const nextIdx = Math.min(PROGRESSIVE_STAGES.length - 1, sim.progressiveStageIndex + 1);
              sim.launchProgressive(nextIdx, sim.lineWeight, sim.lineLengthId);
              hud.setGameMode('progressive', nextIdx, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
            } else if (sim.progressiveStatus === 'tour_complete') {
              sim.launchProgressive(0, sim.lineWeight, sim.lineLengthId);
              hud.setGameMode('progressive', 0, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
            } else {
              sim.launchProgressive(sim.progressiveStageIndex, sim.lineWeight, sim.lineLengthId);
            }
          } else {
            sim.launch(sim.lineWeight, sim.lineLengthId, sim.levelId);
          }
          world.syncLevelVisuals(sim.levelId);
          updateTouchGamepad(true, false, sim.settings.controlScheme);
        } else if (!hud.isSettingsOpen() && quickTrick === 'none') {
          const inTurtle = sim.turtleState === 'active';
          quickTrick = inTurtle ? 'lazy-susan' : steer > 0.15 ? 'axel-right' : 'axel-left';
        }
      }

      if (sim.screen === 'playing' && !hud.isSettingsOpen()) {
        // Circle (1): Solid Snap Stall
        if (btnEdge(1)) {
          audio.unlock();
          padSnapStallTimer = 0.42;
        }
        if (btnPressed(1) || padSnapStallTimer > 0 || padPopLaunchTimer > 0) {
          pullFlare = true;
        }
        // Square (2): Fade
        if (btnEdge(2) && quickTrick === 'none') {
          audio.unlock();
          quickTrick = 'fade';
        }
        // Triangle (3): Turtle / Backflip
        if (btnEdge(3) && quickTrick === 'none') {
          audio.unlock();
          quickTrick = 'turtle';
        }
        // D-Pad Left (14) / Right (15): Dedicated Lazy Susan trigger
        if ((btnEdge(14) || btnEdge(15)) && quickTrick === 'none') {
          audio.unlock();
          quickTrick = 'lazy-susan';
        }
      }

      // Utility Buttons:
      // Options / Start (9): Pause / Settings
      // Touchpad (17) or Create / Share (8): Reset Clean Launch
      if (btnEdge(9)) {
        audio.unlock();
        audio.playClick();
        hud.toggleSettings();
      }
      if (btnEdge(17) || btnEdge(8)) {
        audio.unlock();
        audio.playClick();
        sim.resetToCleanLaunch();
        updateTouchGamepad(true, false, sim.settings.controlScheme);
      }

      // Save button snapshot for next-frame edge detection
      prevPadButtons = activePad.buttons.map((b) => Boolean(b?.pressed));

      // Gentle DualSense haptic rumble for high line tension
      if (sim.screen === 'playing' && sim.tensionRatio > 0.72) {
        const intensity = THREE.MathUtils.clamp((sim.tensionRatio - 0.72) / 0.28, 0, 1);
        pulseGamepadHaptic(intensity * 0.35, intensity * 0.22, 100);
      }
    } else if (sim.gamepadConnected) {
      syncConnectedGamepad(false);
      prevPadButtons = [];
    }

    if (walkBackBurstTimer > 0) walkBackBurstTimer = Math.max(0, walkBackBurstTimer - dtStep);
    const backSprintBurst = walkBackBurstTimer > 0 || (walkBackSprintHeld && hasAnyWalkBackKeyHeld());
    if (backSprintBurst) {
      moveForward = -1;
      sprint = true;
    }

    sim.input.steer = forcedInput.steer ?? steer;
    sim.input.leftHandlePull = forcedInput.leftHandlePull ?? leftHandlePull;
    sim.input.rightHandlePull = forcedInput.rightHandlePull ?? rightHandlePull;
    sim.input.bridlePitchDelta = forcedInput.bridlePitchDelta ?? bridlePitchDelta;
    sim.input.moveForward = forcedInput.moveForward ?? moveForward;
    sim.input.moveStrafe = forcedInput.moveStrafe ?? moveStrafe;
    sim.input.sprint = forcedInput.sprint ?? sprint;
    sim.input.backSprintBurst = forcedInput.backSprintBurst ?? backSprintBurst;
    sim.input.pullFlare = forcedInput.pullFlare ?? pullFlare;
    sim.input.popSlack = forcedInput.popSlack ?? popSlack;
    sim.input.quickTrick = forcedInput.quickTrick ?? quickTrick;
    sim.input.deployDrone = forcedInput.deployDrone ?? deployDrone;
  };

  let lastDroneNeeded = false;
  let lastScreen = sim.screen;
  let lastControlScheme = sim.settings.controlScheme;

  const gameHandle: GameHandle = {
    state: {
      screen: sim.screen,
      gameMode: sim.gameMode,
      levelId: sim.levelId,
      controlScheme: sim.settings.controlScheme,
      progressiveStageIndex: sim.progressiveStageIndex,
      progressiveStatus: sim.progressiveStatus,
      score: 0,
      lives: 1,
      player: {
        x: sim.kitePos.x,
        y: sim.kitePos.y,
        z: sim.kitePos.z,
        pilotX: sim.pilotPos.x,
        pilotY: sim.pilotPos.y,
        pilotZ: sim.pilotPos.z,
        pilotSpeed: 0,
        pilotMotionLabel: sim.pilotMotionLabel,
        airspeed: sim.airspeed,
        airspeedKts: sim.airspeed * 1.943844,
        sinkRateMs: sim.sinkRateMs,
        tensionN: sim.tensionN,
        leftTensionN: sim.leftTensionN,
        rightTensionN: sim.rightTensionN,
        tensionRatio: sim.tensionRatio,
        effectiveMaxTensionN: sim.effectiveMaxTensionN,
        bridlePitchDeg: sim.bridlePitchDeg,
        aoaDeg: sim.aoaDeg,
        lineLengthId: sim.lineLengthId,
        lineLengthM: sim.lineLengthM,
        actualDistM: sim.actualDistM,
        wrapCount: sim.wrapCount,
        lineSnagged: sim.lineSnagged,
        leftLineSnagged: sim.leftSnag.active,
        rightLineSnagged: sim.rightSnag.active,
        snagSeverity: 'none',
        snagFreeLengthM: sim.lineLengthM,
        snagWrapDeg: 0,
        windZone: sim.windZone,
        windowAngleDeg: sim.windowAngleDeg,
        slackAmount: sim.slackAmount,
        landingReady: sim.landingReady,
        kiteStatus: sim.kiteStatus,
        crashAttitude: sim.crashAttitude,
        lineWeight: sim.lineWeight,
        leftLineHealth: sim.leftLineHealth,
        rightLineHealth: sim.rightLineHealth,
        sparHealth: sim.sparHealth,
        kiteCondition: 1.0,
        axelState: sim.axelState,
        turtleState: sim.turtleState,
        pitchTipRad: sim.pitchTipRad,
        flatSpinVel: 0,
      },
      telemetry: sim.getTelemetry(),
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = 1 / 60;
      for (let i = 0; i < steps; i++) {
        gatherInput();
        sim.step(dt);
      }
      world.update(dt);
      syncWindowState();
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
    launch(weight?: LineWeightId, lengthId?: LineLengthId, levelId?: LevelId) {
      const targetWeight = weight ?? sim.lineWeight;
      const targetLength = lengthId ?? sim.lineLengthId;
      const targetLevel = levelId ?? sim.levelId;
      hud.setSelectedLine(targetWeight);
      hud.setSelectedLength(targetLength);
      hud.setSelectedLevel(targetLevel);
      hud.setSettingsOpen(false);
      sim.launch(targetWeight, targetLength, targetLevel);
      world.syncLevelVisuals(sim.levelId);
      updateTouchGamepad(true, false, sim.settings.controlScheme);
      syncWindowState();
    },
    launchProgressive(stageIndex?: number, weight?: LineWeightId, lengthId?: LineLengthId) {
      const idx = stageIndex ?? sim.progressiveStageIndex;
      const targetWeight = weight ?? sim.lineWeight;
      const targetLength = lengthId ?? sim.lineLengthId;
      hud.setSelectedLine(targetWeight);
      hud.setSelectedLength(targetLength);
      hud.setSettingsOpen(false);
      sim.launchProgressive(idx, targetWeight, targetLength);
      hud.setGameMode('progressive', sim.progressiveStageIndex, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
      world.syncLevelVisuals(sim.levelId);
      updateTouchGamepad(true, false, sim.settings.controlScheme);
      syncWindowState();
    },
    setGameMode(mode: GameMode, stageIndex?: number) {
      sim.setGameMode(mode, stageIndex);
      hud.setGameMode(mode, sim.progressiveStageIndex, sim.progressiveHighestUnlocked, sim.progressiveTourCompleted);
      world.syncLevelVisuals(sim.levelId);
      syncWindowState();
    },
    setLevel(levelId: LevelId) {
      hud.setSelectedLevel(levelId);
      sim.setLevel(levelId);
      world.syncLevelVisuals(levelId);
      syncWindowState();
    },
    setControlScheme(scheme) {
      sim.settings.controlScheme = scheme;
      hud.setControlScheme(scheme);
      updateTouchGamepad(sim.screen === 'playing' && !hud.isSettingsOpen(), false, scheme);
      syncWindowState();
    },
    resetCleanLaunch() {
      hud.setSettingsOpen(false);
      sim.resetToCleanLaunch();
      updateTouchGamepad(true, false, sim.settings.controlScheme);
      syncWindowState();
    },
    setInput(partial: Partial<InputState>) {
      Object.assign(forcedInput, partial);
    },
    setLineSet(weight: LineWeightId, lengthId: LineLengthId) {
      hud.setSelectedLine(weight);
      hud.setSelectedLength(lengthId);
      sim.setLineSet(weight, lengthId);
      syncWindowState();
    },
    setWrapsTest(turns: number) {
      sim.setWrapsTest(turns);
      syncWindowState();
    },
    triggerAxelTest(dir: -1 | 1 = 1) {
      sim.triggerAxelTest(dir);
      syncWindowState();
    },
    triggerTurtleTest() {
      sim.triggerTurtleTest();
      syncWindowState();
    },
    spawnGoldenBirdTest() {
      sim.spawnGoldenBirdTest();
      syncWindowState();
    },
    inflictLineWearTest(amount: number) {
      sim.inflictLineWearTest(amount);
      syncWindowState();
    },
    triggerTangleTest() {
      sim.setTangleTest();
      syncWindowState();
    },
    triggerSnapTest() {
      sim.triggerSnapTest();
      syncWindowState();
    },
    deployDrone() {
      sim.deployRescueDrone();
      syncWindowState();
    },
  };

  const syncWindowState = (): void => {
    const tel = sim.getTelemetry();
    tel.muted = audio.isMuted();
    gameHandle.state.screen = tel.screen;
    gameHandle.state.gameMode = tel.gameMode;
    gameHandle.state.levelId = tel.levelId;
    gameHandle.state.controlScheme = tel.controlScheme;
    gameHandle.state.progressiveStageIndex = tel.progressiveStageIndex;
    gameHandle.state.progressiveStatus = tel.progressiveStatus;
    gameHandle.state.score = tel.score;
    gameHandle.state.lives = tel.kiteStatus === 'snapped' ? 0 : 1;
    gameHandle.state.player.x = tel.kitePos[0];
    gameHandle.state.player.y = tel.kitePos[1];
    gameHandle.state.player.z = tel.kitePos[2];
    gameHandle.state.player.pilotX = tel.pilotPos[0];
    gameHandle.state.player.pilotY = tel.pilotPos[1];
    gameHandle.state.player.pilotZ = tel.pilotPos[2];
    gameHandle.state.player.pilotSpeed = tel.pilotSpeed;
    gameHandle.state.player.pilotMotionLabel = tel.pilotMotionLabel;
    gameHandle.state.player.airspeed = tel.airspeed;
    gameHandle.state.player.airspeedKts = tel.airspeedKts;
    gameHandle.state.player.sinkRateMs = tel.sinkRateMs;
    gameHandle.state.player.tensionN = tel.tensionN;
    gameHandle.state.player.leftTensionN = tel.leftTensionN;
    gameHandle.state.player.rightTensionN = tel.rightTensionN;
    gameHandle.state.player.tensionRatio = tel.tensionRatio;
    gameHandle.state.player.effectiveMaxTensionN = tel.effectiveMaxTensionN;
    gameHandle.state.player.bridlePitchDeg = tel.bridlePitchDeg;
    gameHandle.state.player.aoaDeg = tel.aoaDeg;
    gameHandle.state.player.lineLengthId = tel.lineLengthId;
    gameHandle.state.player.lineLengthM = tel.lineLengthM;
    gameHandle.state.player.actualDistM = tel.actualDistM;
    gameHandle.state.player.wrapCount = tel.wrapCount;
    gameHandle.state.player.lineSnagged = tel.lineSnagged;
    gameHandle.state.player.leftLineSnagged = tel.leftLineSnagged;
    gameHandle.state.player.rightLineSnagged = tel.rightLineSnagged;
    gameHandle.state.player.snagSeverity = tel.snagSeverity;
    gameHandle.state.player.snagFreeLengthM = tel.snagFreeLengthM;
    gameHandle.state.player.snagWrapDeg = tel.snagWrapDeg;
    gameHandle.state.player.windZone = tel.windZone;
    gameHandle.state.player.windowAngleDeg = tel.windowAngleDeg;
    gameHandle.state.player.slackAmount = tel.slackAmount;
    gameHandle.state.player.landingReady = tel.landingReady;
    gameHandle.state.player.kiteStatus = tel.kiteStatus;
    gameHandle.state.player.crashAttitude = tel.crashAttitude;
    gameHandle.state.player.lineWeight = tel.lineWeight;
    gameHandle.state.player.leftLineHealth = tel.leftLineHealth;
    gameHandle.state.player.rightLineHealth = tel.rightLineHealth;
    gameHandle.state.player.sparHealth = tel.sparHealth;
    gameHandle.state.player.kiteCondition = tel.kiteCondition;
    gameHandle.state.player.axelState = tel.axelState;
    gameHandle.state.player.turtleState = tel.turtleState;
    gameHandle.state.player.pitchTipRad = tel.pitchTipRad;
    gameHandle.state.player.flatSpinVel = tel.flatSpinVel;
    gameHandle.state.telemetry = tel;
  };

  window.game = gameHandle;

  const timer = new THREE.Timer();
  let accumulator = 0;
  const FIXED_DT = 1 / 60;

  const frame = (now: number): void => {
    requestAnimationFrame(frame);
    timer.update(now);
    const dt = Math.min(0.05, timer.getDelta());

    if (!paused) {
      gatherInput(dt);
      accumulator += dt;
      while (accumulator >= FIXED_DT) {
        sim.step(FIXED_DT);
        accumulator -= FIXED_DT;
      }
      world.update(dt);
    } else {
      // Allow Options (buttons[9]) on DualSense to unpause / close Settings while paused
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let activePad: Gamepad | null = null;
      for (const p of pads) {
        if (p && p.connected) {
          activePad = p;
          break;
        }
      }
      if (activePad) {
        const optPressed = Boolean(activePad.buttons[9]?.pressed);
        if (optPressed && !prevPadButtons[9]) {
          audio.unlock();
          audio.playClick();
          if (hud.isSettingsOpen()) {
            hud.setSettingsOpen(false);
          } else if (hud.isPauseOpen()) {
            hud.setPauseOpen(false);
          } else if (hud.isProfileOpen()) {
            hud.setProfileOpen(false);
          } else if (sim.screen === 'playing') {
            hud.setPauseOpen(true);
          }
        }
        prevPadButtons = activePad.buttons.map((b) => Boolean(b?.pressed));
      }
    }

    const isMouseFlightActive =
      sim.settings.controlScheme === 'mouse' && sim.screen === 'playing' && !hud.isAnyModalOpen();
    canvas.classList.toggle('mouse-flight-active', isMouseFlightActive);
    if (reticlePulseTimer > 0) reticlePulseTimer = Math.max(0, reticlePulseTimer - dt);
    if (mouseReticle) {
      const showReticle = isMouseFlightActive && mouseActive;
      mouseReticle.classList.toggle('visible', showReticle);
      mouseReticle.classList.toggle('trick-pulse', reticlePulseTimer > 0);
      mouseReticle.classList.toggle('holding', showReticle && mouseLeftHeld);
      if (showReticle) {
        const scale = reticlePulseTimer > 0 ? 1.28 : mouseLeftHeld ? 0.9 : 1.0;
        mouseReticle.style.transform = `translate3d(${mouseClientX}px, ${mouseClientY}px, 0) scale(${scale})`;
      }
    }

    const tel = sim.getTelemetry();
    tel.muted = audio.isMuted();
    hud.update(tel, dt);
    syncWindowState();

    const needsDrone =
      tel.kiteStatus === 'tangled' ||
      tel.kiteStatus === 'crashed' ||
      tel.kiteStatus === 'snapped' ||
      (tel.lineSnagged && tel.snagSeverity === 'deep');
    if (tel.screen !== lastScreen || needsDrone !== lastDroneNeeded || tel.controlScheme !== lastControlScheme) {
      updateTouchGamepad(tel.screen === 'playing' && !hud.isSettingsOpen(), needsDrone, tel.controlScheme);
      lastScreen = tel.screen;
      lastDroneNeeded = needsDrone;
      lastControlScheme = tel.controlScheme;
    }

    audio.updateContinuous({
      playing: tel.screen === 'playing' && !paused,
      windSpeed: tel.windSpeed,
      airspeed: tel.airspeed,
      tensionRatio: tel.tensionRatio,
      stalled: tel.kiteStatus === 'stalled',
      tearTotal: tel.leftTear + tel.rightTear,
      droneActive: sim.droneActive,
      wrapCount: tel.wrapCount,
      levelId: tel.levelId,
      musicTrackActive: music.isTrackActive(),
    });

    world.render();
  };

  syncWindowState();
  requestAnimationFrame(frame);
}

void bootstrap();
