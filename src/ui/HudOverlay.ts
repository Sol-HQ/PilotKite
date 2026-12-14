import { DEFAULT_MUSIC_SETTINGS, type MusicMode, type MusicSettings, type TranceTrackId } from '../music';
import type { LeaderboardEntry, PilotProfile } from '../services/profileService';
import {
  DEFAULT_CONTROL_SETTINGS,
  LEVEL_SPECS,
  LINE_LENGTH_SPECS,
  LINE_SPECS,
  PROGRESSIVE_STAGES,
  evaluateLineWindMatch,
  type ControlSchemeId,
  type ControlSettings,
  type GameMode,
  type LevelId,
  type LineLengthId,
  type LineWeightId,
  type TelemetryState,
} from '../types';

export interface HudCallbacks {
  onSelectMode: (mode: GameMode, stageIndex: number) => void;
  onSelectLine: (weight: LineWeightId) => void;
  onSelectLength: (lengthId: LineLengthId) => void;
  onSelectLevel: (levelId: LevelId) => void;
  onLaunch: (weight: LineWeightId, lengthId: LineLengthId, levelId: LevelId) => void;
  onNextStage: () => void;
  onRetryStage: () => void;
  onPlayTourAgain: () => void;
  onToggleMute: () => void;
  onSetAllSound: (muted: boolean) => void;
  onOpenSetup: () => void;
  onDeployDrone: () => void;
  onResetLaunch: () => void;
  onSettingsChange: (settings: ControlSettings) => void;
  onMusicChange: (music: MusicSettings) => void;
  onMusicFile: (file: File) => void;
  onSettingsOpenChange: (open: boolean) => void;
  onProfileOpenChange: (open: boolean) => void;
  onPauseOpenChange: (open: boolean) => void;
  onControlsOpenChange: (open: boolean) => void;
  onSignInPilot: (callsign: string, password: string) => void;
  onCreatePilot: (callsign: string, password: string) => void;
  onSignOutPilot: () => void;
}

export class HudOverlay {
  private gameMode: GameMode = 'regular';
  private progressiveStageIndex = 0;
  private progressiveHighestUnlocked = 0;
  private progressiveTourCompleted = false;
  private lastProgressiveStatus: TelemetryState['progressiveStatus'] = 'none';
  private selectedLine: LineWeightId = 'medium';
  private selectedLength: LineLengthId = 'standard';
  private selectedLevel: LevelId = 'summit';
  private settings: ControlSettings;
  private music: MusicSettings = { ...DEFAULT_MUSIC_SETTINGS };
  private allSoundOff = false;
  private settingsOpen = false;
  private profileOpen = false;
  private pauseOpen = false;
  private controlsOpen = false;
  private profileTab: 'account' | 'leaderboard' = 'account';
  private reopenPauseAfterModal = false;
  private closingForSwitch = false;
  private hudChromeHidden = false;
  private combosOpen: boolean;
  private activePilotCallsign = 'SkyPilot';
  private lastRunWasNewBest = false;
  private callbacks: HudCallbacks;
  private readonly hudChromeStorageKey = 'pilotkite-hud-chrome-hidden';
  private uiLayer = document.getElementById('ui-layer') as HTMLElement;
  private hudFlyChrome = document.getElementById('hud-fly-chrome') as HTMLElement;
  private btnUiChrome = document.getElementById('btn-ui-chrome') as HTMLButtonElement;
  private btnUiChromeLabel = document.getElementById('btn-ui-chrome-label') as HTMLElement;
  private btnHideUi = document.getElementById('btn-hide-ui') as HTMLButtonElement;

  private titleOverlay = document.getElementById('title-overlay') as HTMLElement;
  private gameoverOverlay = document.getElementById('gameover-overlay') as HTMLElement;
  private settingsOverlay = document.getElementById('settings-overlay') as HTMLElement;
  private profileOverlay = document.getElementById('profile-overlay') as HTMLElement;
  private pauseOverlay = document.getElementById('pause-overlay') as HTMLElement;
  private controlsOverlay = document.getElementById('controls-overlay') as HTMLElement;
  private btnModeRegular = document.getElementById('btn-mode-regular') as HTMLButtonElement;
  private btnModeProgressive = document.getElementById('btn-mode-progressive') as HTMLButtonElement;
  private titleLocationLabel = document.getElementById('title-location-label') as HTMLElement;
  private titleLevelGrid = document.getElementById('title-level-grid') as HTMLElement;
  private titleLineGrid = document.getElementById('title-line-grid') as HTMLElement;
  private titleLengthGrid = document.getElementById('title-length-grid') as HTMLElement;
  private titleLineAdvisor = document.getElementById('title-line-advisor') as HTMLElement;
  private titleAdvisorBadge = document.getElementById('title-advisor-badge') as HTMLElement;
  private titleAdvisorText = document.getElementById('title-advisor-text') as HTMLElement;
  private gameoverLineGrid = document.getElementById('gameover-line-grid') as HTMLElement;
  private gameoverLengthGrid = document.getElementById('gameover-length-grid') as HTMLElement;
  private gameoverLineAdvisor = document.getElementById('gameover-line-advisor') as HTMLElement;
  private gameoverAdvisorBadge = document.getElementById('gameover-advisor-badge') as HTMLElement;
  private gameoverAdvisorText = document.getElementById('gameover-advisor-text') as HTMLElement;
  private gameoverStageBadge = document.getElementById('gameover-stage-badge') as HTMLElement;
  private gameoverHintBox = document.getElementById('gameover-hint-box') as HTMLElement;
  private gameoverSwapLabel = document.getElementById('gameover-swap-label') as HTMLElement;
  private summaryBestLabel = document.getElementById('summary-best-label') as HTMLElement;
  private btnNextStage = document.getElementById('btn-next-stage') as HTMLButtonElement;
  private btnGameoverSetup = document.getElementById('btn-gameover-setup') as HTMLButtonElement;

  private hudProgressiveBar = document.getElementById('hud-progressive-bar') as HTMLElement;
  private progStageTitle = document.getElementById('prog-stage-title') as HTMLElement;
  private progWindTag = document.getElementById('prog-wind-tag') as HTMLElement;
  private progScoreText = document.getElementById('prog-score-text') as HTMLElement;
  private progTimerText = document.getElementById('prog-timer-text') as HTMLElement;
  private progFill = document.getElementById('prog-fill') as HTMLElement;

  private combosPanel = document.getElementById('hud-combos-panel') as HTMLElement;
  private combosBodyControls = document.getElementById('combos-body-controls') as HTMLElement;
  private comboKeyAxel = document.getElementById('combo-key-axel') as HTMLElement;
  private comboKeyTurtle = document.getElementById('combo-key-turtle') as HTMLElement;
  private comboKeyLazy = document.getElementById('combo-key-lazy') as HTMLElement;
  private comboKeyFade = document.getElementById('combo-key-fade') as HTMLElement;
  private comboKeyStall = document.getElementById('combo-key-stall') as HTMLElement;
  private hudControlsHint = document.getElementById('hud-controls-hint') as HTMLElement;
  private titleControlsLegend = document.getElementById('title-controls-legend') as HTMLElement;

  private btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private btnTitleSettings = document.getElementById('btn-title-settings') as HTMLButtonElement;
  private btnTitleControls = document.getElementById('btn-title-controls') as HTMLButtonElement;
  private btnTitleProfile = document.getElementById('btn-title-profile') as HTMLButtonElement;
  private btnTitleLeaderboard = document.getElementById('btn-title-leaderboard') as HTMLButtonElement;
  private btnTitleLeaderboard2 = document.getElementById('btn-title-leaderboard-2') as HTMLButtonElement;
  private btnPilotTop = document.getElementById('btn-pilot-top') as HTMLButtonElement;
  private btnLeaderboardTop = document.getElementById('btn-leaderboard-top') as HTMLButtonElement;
  private btnControlsTop = document.getElementById('btn-controls-top') as HTMLButtonElement;
  private btnGameoverProfile = document.getElementById('btn-gameover-profile') as HTMLButtonElement;
  private btnProfileClose = document.getElementById('btn-profile-close') as HTMLButtonElement;
  private btnProfileX = document.getElementById('btn-profile-x') as HTMLButtonElement;
  private btnProfileTabAccount = document.getElementById('btn-profile-tab-account') as HTMLButtonElement;
  private btnProfileTabLeaderboard = document.getElementById('btn-profile-tab-leaderboard') as HTMLButtonElement;
  private profileTabAccount = document.getElementById('profile-tab-account') as HTMLElement;
  private profileTabLeaderboard = document.getElementById('profile-tab-leaderboard') as HTMLElement;
  private profileOverlayTitle = document.getElementById('profile-overlay-title') as HTMLElement;
  private profileOverlaySub = document.getElementById('profile-overlay-sub') as HTMLElement;
  private controlsOverlaySub = document.getElementById('controls-overlay-sub') as HTMLElement;
  private controlsFlightList = document.getElementById('controls-flight-list') as HTMLElement;
  private controlsTricksList = document.getElementById('controls-tricks-list') as HTMLElement;
  private btnControlsClose = document.getElementById('btn-controls-close') as HTMLButtonElement;
  private btnControlsX = document.getElementById('btn-controls-x') as HTMLButtonElement;
  private btnControlsOpenSettings = document.getElementById('btn-controls-open-settings') as HTMLButtonElement;
  private btnPauseFab = document.getElementById('btn-pause-fab') as HTMLButtonElement;
  private btnPauseControls = document.getElementById('btn-pause-controls') as HTMLButtonElement;
  private btnPauseLeaderboard = document.getElementById('btn-pause-leaderboard') as HTMLButtonElement;
  private pilotAuthSignedOut = document.getElementById('pilot-auth-signed-out') as HTMLElement;
  private pilotAuthSignedIn = document.getElementById('pilot-auth-signed-in') as HTMLElement;
  private pilotSessionName = document.getElementById('pilot-session-name') as HTMLElement;
  private btnAuthModeSignIn = document.getElementById('btn-auth-mode-signin') as HTMLButtonElement;
  private btnAuthModeCreate = document.getElementById('btn-auth-mode-create') as HTMLButtonElement;
  private pilotSigninForm = document.getElementById('pilot-signin-form') as HTMLFormElement;
  private pilotCallsignInput = document.getElementById('pilot-callsign-input') as HTMLInputElement;
  private pilotPasswordInput = document.getElementById('pilot-password-input') as HTMLInputElement;
  private pilotPasswordConfirm = document.getElementById('pilot-password-confirm') as HTMLInputElement;
  private pilotConfirmWrap = document.getElementById('pilot-confirm-wrap') as HTMLElement;
  private btnPilotSignIn = document.getElementById('btn-pilot-signin') as HTMLButtonElement;
  private btnPilotSignOut = document.getElementById('btn-pilot-signout') as HTMLButtonElement;
  private pilotSigninNote = document.getElementById('pilot-signin-note') as HTMLElement;
  private pilotSigninError = document.getElementById('pilot-signin-error') as HTMLElement;
  private authMode: 'signin' | 'create' = 'signin';
  private authPending = false;
  private titlePilotCallsign = document.getElementById('title-pilot-callsign') as HTMLElement;
  private titlePilotMeta = document.getElementById('title-pilot-meta') as HTMLElement;
  private profileActiveName = document.getElementById('profile-active-name') as HTMLElement;
  private profileStatBest = document.getElementById('profile-stat-best') as HTMLElement;
  private profileStatCombo = document.getElementById('profile-stat-combo') as HTMLElement;
  private profileStatTime = document.getElementById('profile-stat-time') as HTMLElement;
  private profileStatFlights = document.getElementById('profile-stat-flights') as HTMLElement;
  private profileLeaderboardList = document.getElementById('profile-leaderboard-list') as HTMLElement;
  private summaryPilotName = document.getElementById('summary-pilot-name') as HTMLElement;
  private gameoverNewBest = document.getElementById('gameover-new-best') as HTMLElement;

  private btnRelaunch = document.getElementById('btn-relaunch') as HTMLButtonElement;
  private btnDroneGameover = document.getElementById('btn-drone-gameover') as HTMLButtonElement;
  private btnResetLaunch = document.getElementById('btn-reset-launch') as HTMLButtonElement;
  private btnDroneTop = document.getElementById('btn-drone-top') as HTMLButtonElement;
  private btnLocation = document.getElementById('btn-location') as HTMLButtonElement;
  private btnCombos = document.getElementById('btn-combos') as HTMLButtonElement;
  private btnCombosClose = document.getElementById('btn-combos-close') as HTMLButtonElement;
  private btnSetup = document.getElementById('btn-setup') as HTMLButtonElement;
  private btnPause = document.getElementById('btn-pause') as HTMLButtonElement | null;
  private btnSettings = document.getElementById('btn-settings') as HTMLButtonElement;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
  private btnPauseResume = document.getElementById('btn-pause-resume') as HTMLButtonElement;
  private btnPauseSettings = document.getElementById('btn-pause-settings') as HTMLButtonElement;
  private btnRescueInline = document.getElementById('btn-rescue-inline') as HTMLButtonElement;
  private btnResetInline = document.getElementById('btn-reset-inline') as HTMLButtonElement;

  private btnSettingsClose = document.getElementById('btn-settings-close') as HTMLButtonElement;
  private btnSettingsReset = document.getElementById('btn-settings-reset') as HTMLButtonElement;
  private setLevelVal = document.getElementById('set-level-val') as HTMLElement;
  private setWindSlider = document.getElementById('set-wind') as HTMLInputElement;
  private setWindVal = document.getElementById('set-wind-val') as HTMLElement;
  private setSchemeVal = document.getElementById('set-scheme-val') as HTMLElement;
  private setSchemeDesc = document.getElementById('set-scheme-desc') as HTMLElement;
  private setLengthVal = document.getElementById('set-length-val') as HTMLElement;
  private setWeightVal = document.getElementById('set-weight-val') as HTMLElement;
  private setSensSlider = document.getElementById('set-sens') as HTMLInputElement;
  private setSensVal = document.getElementById('set-sens-val') as HTMLElement;
  private setDeadzoneSlider = document.getElementById('set-deadzone') as HTMLInputElement;
  private setDeadzoneVal = document.getElementById('set-deadzone-val') as HTMLElement;
  private setInvertBtn = document.getElementById('set-invert-btn') as HTMLButtonElement;
  private setBridleSlider = document.getElementById('set-bridle') as HTMLInputElement;
  private setBridleVal = document.getElementById('set-bridle-val') as HTMLElement;

  private hudScore = document.getElementById('hud-score') as HTMLElement;
  private hudCombo = document.getElementById('hud-combo') as HTMLElement;
  private hudBest = document.getElementById('hud-best') as HTMLElement;
  private hudAirspeed = document.getElementById('hud-airspeed') as HTMLElement;
  private hudAltitude = document.getElementById('hud-altitude') as HTMLElement;
  private hudWindArrow = document.getElementById('hud-wind-arrow') as HTMLElement;
  private hudWindSpeed = document.getElementById('hud-wind-speed') as HTMLElement;
  private hudWindDesc = document.getElementById('hud-wind-desc') as HTMLElement;

  private hudAlert = document.getElementById('hud-alert') as HTMLElement;
  private hudAlertText = document.getElementById('hud-alert-text') as HTMLElement;
  private hudToast = document.getElementById('hud-toast') as HTMLElement;
  private hudToastText = document.getElementById('hud-toast-text') as HTMLElement;

  private hudLineLabel = document.getElementById('hud-line-label') as HTMLElement;
  private hudTensionVal = document.getElementById('hud-tension-val') as HTMLElement;
  private hudTensionFill = document.getElementById('hud-tension-fill') as HTMLElement;
  private hudLrTension = document.getElementById('hud-lr-tension') as HTMLElement;
  private hudPilotStance = document.getElementById('hud-pilot-stance') as HTMLElement;
  private hudPitch = document.getElementById('hud-pitch') as HTMLElement;
  private hudLength = document.getElementById('hud-length') as HTMLElement;
  private hudWraps = document.getElementById('hud-wraps') as HTMLElement;
  private hudLineHealth = document.getElementById('hud-line-health') as HTMLElement;
  private hudIntegrity = document.getElementById('hud-integrity') as HTMLElement;

  private hudTelemetry = document.getElementById('hud-telemetry') as HTMLElement;
  private hudBottom = document.getElementById('hud-bottom') as HTMLElement;

  private gameoverTitle = document.getElementById('gameover-title') as HTMLElement;
  private gameoverReason = document.getElementById('gameover-reason') as HTMLElement;
  private summaryScore = document.getElementById('summary-score') as HTMLElement;
  private summaryBest = document.getElementById('summary-best') as HTMLElement;
  private summaryTime = document.getElementById('summary-time') as HTMLElement;
  private summaryFeats = document.getElementById('summary-feats') as HTMLElement;

  private toastTimer = 0;

  constructor(
    initialLine: LineWeightId,
    initialLength: LineLengthId,
    initialLevel: LevelId,
    initialSettings: ControlSettings,
    callbacks: HudCallbacks,
    initialMode: GameMode = 'regular',
    initialStageIndex = 0,
    initialHighestUnlocked = 0,
    initialTourCompleted = false
  ) {
    this.gameMode = initialMode;
    this.progressiveStageIndex = initialStageIndex;
    this.progressiveHighestUnlocked = initialHighestUnlocked;
    this.progressiveTourCompleted = initialTourCompleted;
    this.selectedLine = initialLine;
    this.selectedLength = initialLength;
    this.selectedLevel = initialLevel;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;
    this.combosOpen = window.innerWidth >= 600;
    this.hudChromeHidden = this.loadHudChromePreference();

    this.renderLevelCards(this.titleLevelGrid);
    this.renderLengthCards(this.titleLengthGrid);
    this.renderLengthCards(this.gameoverLengthGrid);
    this.renderLineCards(this.titleLineGrid);
    this.renderLineCards(this.gameoverLineGrid);
    this.syncModeUi();
    this.syncSettingsControls();
    this.syncControlsGuide();
    this.syncCombosButton();
    this.syncHudChrome();
    this.bindMusicControls();
    this.bindAllSoundControls();

    this.btnModeRegular.addEventListener('click', () => {
      if (this.gameMode === 'regular') return;
      this.setGameMode('regular', this.progressiveStageIndex);
      this.callbacks.onSelectMode('regular', this.progressiveStageIndex);
    });
    this.btnModeProgressive.addEventListener('click', () => {
      if (this.gameMode === 'progressive') return;
      this.setGameMode('progressive', this.progressiveStageIndex);
      this.callbacks.onSelectMode('progressive', this.progressiveStageIndex);
    });

    this.btnStart.addEventListener('click', () =>
      this.callbacks.onLaunch(this.selectedLine, this.selectedLength, this.selectedLevel)
    );
    this.btnTitleSettings.addEventListener('click', () => this.setSettingsOpen(true));
    this.btnTitleControls?.addEventListener('click', () => this.setControlsOpen(true));
    this.btnTitleProfile.addEventListener('click', () => this.openAccount());
    this.btnTitleLeaderboard?.addEventListener('click', () => this.openLeaderboard());
    this.btnTitleLeaderboard2?.addEventListener('click', () => this.openLeaderboard());
    this.btnPilotTop.addEventListener('click', () => this.openAccount());
    this.btnLeaderboardTop?.addEventListener('click', () => this.openLeaderboard());
    this.btnControlsTop?.addEventListener('click', () => this.setControlsOpen(true));
    this.btnGameoverProfile.addEventListener('click', () => this.openLeaderboard());
    this.btnProfileClose.addEventListener('click', () => this.setProfileOpen(false));
    this.btnProfileX.addEventListener('click', () => this.setProfileOpen(false));
    this.btnProfileTabAccount?.addEventListener('click', () => this.setProfileTab('account'));
    this.btnProfileTabLeaderboard?.addEventListener('click', () => this.setProfileTab('leaderboard'));
    this.profileOverlay.addEventListener('click', (e) => {
      if (e.target === this.profileOverlay) {
        this.setProfileOpen(false);
      }
    });
    this.btnControlsClose?.addEventListener('click', () => this.setControlsOpen(false));
    this.btnControlsX?.addEventListener('click', () => this.setControlsOpen(false));
    this.btnControlsOpenSettings?.addEventListener('click', () => {
      this.setControlsOpen(false);
      this.setSettingsOpen(true);
    });
    this.controlsOverlay?.addEventListener('click', (e) => {
      if (e.target === this.controlsOverlay) {
        this.setControlsOpen(false);
      }
    });
    this.controlsOverlay?.querySelectorAll<HTMLButtonElement>('#controls-scheme-row [data-scheme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const scheme = btn.dataset.scheme as ControlSchemeId;
        if (!scheme || scheme === this.settings.controlScheme) return;
        this.settings = { ...this.settings, controlScheme: scheme };
        this.syncSettingsControls();
        this.syncControlsGuide();
        this.syncControlsOverlay();
        this.callbacks.onSettingsChange({ ...this.settings });
      });
    });
    this.btnPauseFab?.addEventListener('click', () => this.togglePause());
    this.btnUiChrome?.addEventListener('click', () => this.toggleHudChrome());
    this.btnHideUi?.addEventListener('click', () => this.setHudChromeHidden(true));
    this.btnPauseControls?.addEventListener('click', () => {
      this.reopenPauseAfterModal = true;
      this.setControlsOpen(true);
    });
    this.btnPauseLeaderboard?.addEventListener('click', () => {
      this.reopenPauseAfterModal = true;
      this.openLeaderboard();
    });
    this.btnAuthModeSignIn.addEventListener('click', () => this.setAuthMode('signin'));
    this.btnAuthModeCreate.addEventListener('click', () => this.setAuthMode('create'));
    this.btnPilotSignOut.addEventListener('click', () => {
      this.pilotSigninError.textContent = '';
      this.callbacks.onSignOutPilot();
    });
    this.pilotSigninForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.authPending) return;
      const callsign = this.pilotCallsignInput.value.trim();
      const password = this.pilotPasswordInput.value;
      if (callsign.length < 2) {
        this.pilotSigninError.textContent = 'Callsign must be at least 2 characters.';
        return;
      }
      if (this.authMode === 'create') {
        if (password.length < 8) {
          this.pilotSigninError.textContent = 'Password must be at least 8 characters.';
          return;
        }
        if (password !== this.pilotPasswordConfirm.value) {
          this.pilotSigninError.textContent = 'Those passwords do not match.';
          return;
        }
        this.pilotSigninError.textContent = '';
        this.setAuthPending(true);
        this.callbacks.onCreatePilot(callsign, password);
        return;
      }
      if (!password) {
        this.pilotSigninError.textContent = 'Enter the password for this callsign.';
        return;
      }
      this.pilotSigninError.textContent = '';
      this.setAuthPending(true);
      this.callbacks.onSignInPilot(callsign, password);
    });
    this.setAuthMode('signin');

    this.btnNextStage.addEventListener('click', () => this.callbacks.onNextStage());
    this.btnGameoverSetup.addEventListener('click', () => {
      this.setSettingsOpen(false);
      this.setProfileOpen(false);
      this.callbacks.onOpenSetup();
    });
    this.btnRelaunch.addEventListener('click', () => {
      if (this.gameMode === 'progressive') {
        if (this.lastProgressiveStatus === 'tour_complete') {
          this.callbacks.onPlayTourAgain();
        } else {
          this.callbacks.onRetryStage();
        }
      } else {
        this.callbacks.onLaunch(this.selectedLine, this.selectedLength, this.selectedLevel);
      }
    });
    this.btnDroneGameover.addEventListener('click', () => this.callbacks.onDeployDrone());
    this.btnDroneTop.addEventListener('click', () => this.callbacks.onDeployDrone());
    this.btnResetLaunch.addEventListener('click', () => this.callbacks.onResetLaunch());
    this.btnResetInline.addEventListener('click', () => this.callbacks.onResetLaunch());
    this.btnLocation.addEventListener('click', () => {
      if (this.gameMode === 'progressive') return;
      const order: LevelId[] = ['summit', 'pass', 'beach'];
      const next = order[(order.indexOf(this.selectedLevel) + 1) % order.length];
      this.setSelectedLevel(next);
      this.callbacks.onSelectLevel(next);
      this.showToast(`Switched to ${LEVEL_SPECS[next].name}`, 'info');
    });
    this.btnCombos.addEventListener('click', () => this.toggleCombos());
    this.btnCombosClose.addEventListener('click', () => this.setCombosOpen(false));
    this.btnSetup.addEventListener('click', () => {
      this.setSettingsOpen(false);
      this.setProfileOpen(false);
      this.callbacks.onOpenSetup();
    });
    this.btnPause?.addEventListener('click', () => this.togglePause());
    this.btnSettings.addEventListener('click', () => this.toggleSettings());
    this.btnMute.addEventListener('click', () => this.callbacks.onToggleMute());
    this.btnRescueInline.addEventListener('click', () => this.callbacks.onDeployDrone());
    this.btnPauseResume.addEventListener('click', () => this.setPauseOpen(false));
    this.btnPauseSettings.addEventListener('click', () => {
      this.reopenPauseAfterModal = true;
      this.setSettingsOpen(true);
    });
    this.pauseOverlay.addEventListener('click', (e) => {
      if (e.target === this.pauseOverlay) {
        this.setPauseOpen(false);
      }
    });

    this.btnSettingsClose.addEventListener('click', () => this.setSettingsOpen(false));
    document.getElementById('btn-settings-x')?.addEventListener('click', () => this.setSettingsOpen(false));
    this.settingsOverlay.addEventListener('click', (e) => {
      if (e.target === this.settingsOverlay) {
        this.setSettingsOpen(false);
      }
    });
    this.btnSettingsReset.addEventListener('click', () => {
      this.settings = { ...DEFAULT_CONTROL_SETTINGS };
      this.syncSettingsControls();
      this.syncControlsGuide();
      this.callbacks.onSettingsChange({ ...this.settings });
    });

    this.setWindSlider.addEventListener('input', () => {
      this.settings.practiceWindMph = parseInt(this.setWindSlider.value, 10);
      this.syncSettingsControls();
      this.syncLineAdvisor();
      this.callbacks.onSettingsChange({ ...this.settings });
    });

    this.setSensSlider.addEventListener('input', () => {
      this.settings.steerSensitivity = parseFloat(this.setSensSlider.value);
      this.syncSettingsControls();
      this.callbacks.onSettingsChange({ ...this.settings });
    });

    this.setDeadzoneSlider.addEventListener('input', () => {
      this.settings.deadzone = parseFloat(this.setDeadzoneSlider.value);
      this.syncSettingsControls();
      this.callbacks.onSettingsChange({ ...this.settings });
    });

    this.setInvertBtn.addEventListener('click', () => {
      this.settings.invertPitch = !this.settings.invertPitch;
      this.syncSettingsControls();
      this.callbacks.onSettingsChange({ ...this.settings });
    });

    this.setBridleSlider.addEventListener('input', () => {
      this.settings.bridlePresetDeg = parseInt(this.setBridleSlider.value, 10);
      this.syncSettingsControls();
      this.callbacks.onSettingsChange({ ...this.settings });
    });

    document.querySelectorAll<HTMLButtonElement>('.preset-btn[data-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lvl = (btn.dataset.level ?? 'pass') as LevelId;
        this.setSelectedLevel(lvl);
        this.callbacks.onSelectLevel(lvl);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-scheme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const scheme = (btn.dataset.scheme ?? 'standard') as ControlSchemeId;
        if (this.settings.controlScheme !== scheme) {
          this.settings.controlScheme = scheme;
          this.syncSettingsControls();
          this.syncControlsGuide();
          this.callbacks.onSettingsChange({ ...this.settings });
          const label =
            scheme === 'dualsense'
              ? 'Controls: PS5 DualSense'
              : scheme === 'symmetric'
                ? 'Controls: Symmetric Two-Handed'
                : scheme === 'mouse'
                  ? 'Controls: Mouse Flight'
                  : 'Controls: Standard Keyboard';
          this.showToast(label, 'info');
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('.preset-btn[data-bridle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const deg = parseInt(btn.dataset.bridle ?? '24', 10);
        this.settings.bridlePresetDeg = deg;
        this.syncSettingsControls();
        this.callbacks.onSettingsChange({ ...this.settings });
      });
    });

    document.querySelectorAll<HTMLButtonElement>('.preset-btn[data-length]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const len = (btn.dataset.length ?? 'standard') as LineLengthId;
        this.setSelectedLength(len);
        this.callbacks.onSelectLength(len);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('.preset-btn[data-weight]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = (btn.dataset.weight ?? 'medium') as LineWeightId;
        this.setSelectedLine(w);
        this.callbacks.onSelectLine(w);
      });
    });
  }

  public setControlScheme(scheme: ControlSchemeId): void {
    this.settings.controlScheme = scheme;
    this.syncSettingsControls();
    this.syncControlsGuide();
  }

  public setGamepadStatus(connected: boolean, name: string | null): void {
    const titlePill = document.getElementById('title-gamepad-pill');
    const settingsPill = document.getElementById('settings-gamepad-pill');
    const isDualSense = Boolean(name && /dualsense|054c|playstation|wireless controller|sony/i.test(name));
    if (titlePill) {
      titlePill.textContent = connected ? (isDualSense ? 'Connected' : 'Pad Ready') : 'USB / BT';
      titlePill.classList.toggle('connected', connected);
    }
    if (settingsPill) {
      settingsPill.textContent = connected
        ? isDualSense
          ? 'DualSense Connected'
          : 'Controller Connected'
        : 'No Controller';
      settingsPill.classList.toggle('connected', connected);
    }
  }

  public isSettingsOpen(): boolean {
    return this.settingsOpen;
  }

  public isPauseOpen(): boolean {
    return this.pauseOpen;
  }

  public isProfileOpen(): boolean {
    return this.profileOpen;
  }

  public isControlsOpen(): boolean {
    return this.controlsOpen;
  }

  public isAnyModalOpen(): boolean {
    return this.settingsOpen || this.profileOpen || this.pauseOpen || this.controlsOpen;
  }

  private loadHudChromePreference(): boolean {
    try {
      const saved = localStorage.getItem(this.hudChromeStorageKey);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      /* ignore */
    }
    // First visit on phone / narrow screen: start clean so the kite is visible.
    return window.innerWidth <= 900 || ('ontouchstart' in window && window.innerWidth <= 1100);
  }

  private persistHudChromePreference(): void {
    try {
      localStorage.setItem(this.hudChromeStorageKey, this.hudChromeHidden ? '1' : '0');
    } catch {
      /* ignore */
    }
  }

  public setHudChromeHidden(hidden: boolean): void {
    this.hudChromeHidden = hidden;
    this.persistHudChromePreference();
    this.syncHudChrome();
    if (hidden) {
      this.setCombosOpen(false);
      this.showToast('Clean view on — tap Show UI anytime', 'info');
    } else {
      this.showToast('All flight buttons restored', 'info');
    }
  }

  public toggleHudChrome(): void {
    this.setHudChromeHidden(!this.hudChromeHidden);
  }

  private syncHudChrome(): void {
    this.uiLayer?.classList.toggle('hud-clean', this.hudChromeHidden);
    this.btnUiChrome?.classList.toggle('is-clean', this.hudChromeHidden);
    if (this.btnUiChromeLabel) {
      this.btnUiChromeLabel.textContent = this.hudChromeHidden ? 'Show UI' : 'Hide UI';
    }
    if (this.btnUiChrome) {
      this.btnUiChrome.title = this.hudChromeHidden
        ? 'Bring all flight buttons back'
        : 'Clear buttons for a clean flight view';
      this.btnUiChrome.setAttribute('aria-label', this.hudChromeHidden ? 'Show UI' : 'Hide UI');
    }
    if (this.btnHideUi) {
      this.btnHideUi.textContent = 'Hide UI';
    }
  }

  private syncPauseButtons(): void {
    const open = this.pauseOpen;
    if (this.btnPause) {
      this.btnPause.textContent = open ? '▶ Resume' : '⏸ Pause';
      this.btnPause.classList.toggle('is-paused', open);
    }
    if (this.btnPauseFab) {
      this.btnPauseFab.classList.toggle('is-paused', open);
      const label = this.btnPauseFab.querySelector('span:not(.pause-fab-esc)');
      if (label) label.textContent = open ? '▶ Resume' : '⏸ Pause';
    }
  }

  public setProfileTab(tab: 'account' | 'leaderboard'): void {
    this.profileTab = tab;
    const onBoard = tab === 'leaderboard';
    this.btnProfileTabAccount?.classList.toggle('active', !onBoard);
    this.btnProfileTabLeaderboard?.classList.toggle('active', onBoard);
    this.btnProfileTabAccount?.setAttribute('aria-selected', String(!onBoard));
    this.btnProfileTabLeaderboard?.setAttribute('aria-selected', String(onBoard));
    this.profileTabAccount?.classList.toggle('hidden', onBoard);
    this.profileTabLeaderboard?.classList.toggle('hidden', !onBoard);
    if (this.profileOverlayTitle) {
      this.profileOverlayTitle.textContent = onBoard ? 'Shared Leaderboard' : 'Pilot Logbook';
    }
    if (this.profileOverlaySub) {
      this.profileOverlaySub.textContent = onBoard
        ? 'View every pilot score. Sign in on the Account tab to save your flights.'
        : 'Create a password so only you can sign in with your callsign. Scores stay on the shared leaderboard.';
    }
  }

  public openLeaderboard(): void {
    this.setProfileTab('leaderboard');
    this.setProfileOpen(true);
  }

  public openAccount(): void {
    this.setProfileTab('account');
    this.setProfileOpen(true);
  }

  private maybeReopenPause(): void {
    if (this.closingForSwitch || !this.reopenPauseAfterModal) return;
    if (this.settingsOpen || this.profileOpen || this.controlsOpen || this.pauseOpen) return;
    this.reopenPauseAfterModal = false;
    this.setPauseOpen(true);
  }

  private closeModalsForSwitch(keep: 'settings' | 'controls' | 'profile' | 'pause'): void {
    this.closingForSwitch = true;
    if (keep !== 'pause' && this.pauseOpen) {
      this.reopenPauseAfterModal = true;
      this.setPauseOpen(false);
    }
    if (keep !== 'settings' && this.settingsOpen) this.setSettingsOpen(false);
    if (keep !== 'controls' && this.controlsOpen) this.setControlsOpen(false);
    if (keep !== 'profile' && this.profileOpen) this.setProfileOpen(false);
    this.closingForSwitch = false;
  }

  public setSettingsOpen(open: boolean): void {
    if (this.settingsOpen === open) return;
    if (open) this.closeModalsForSwitch('settings');
    this.settingsOpen = open;
    this.settingsOverlay.classList.toggle('hidden', !open);
    this.callbacks.onSettingsOpenChange(open);
    if (!open) this.maybeReopenPause();
  }

  public setControlsOpen(open: boolean): void {
    if (this.controlsOpen === open) return;
    if (open) {
      this.closeModalsForSwitch('controls');
      this.syncControlsOverlay();
    }
    this.controlsOpen = open;
    this.controlsOverlay?.classList.toggle('hidden', !open);
    this.callbacks.onControlsOpenChange(open);
    if (!open) this.maybeReopenPause();
  }

  public setPauseOpen(open: boolean): void {
    if (this.pauseOpen === open) return;
    if (open) {
      this.reopenPauseAfterModal = false;
      this.closeModalsForSwitch('pause');
    }
    this.pauseOpen = open;
    this.pauseOverlay.classList.toggle('hidden', !open);
    this.syncPauseButtons();
    this.callbacks.onPauseOpenChange(open);
  }

  public togglePause(): void {
    this.setPauseOpen(!this.pauseOpen);
  }

  public setProfileOpen(open: boolean): void {
    if (this.profileOpen === open) return;
    if (open) this.closeModalsForSwitch('profile');
    this.profileOpen = open;
    this.profileOverlay.classList.toggle('hidden', !open);
    this.pilotSigninError.textContent = '';
    if (open && this.profileTab === 'account' && this.pilotAuthSignedIn.classList.contains('auth-hidden')) {
      setTimeout(() => this.pilotCallsignInput.focus(), 40);
    } else if (!open) {
      this.pilotCallsignInput.blur();
      this.pilotPasswordInput.blur();
    }
    this.callbacks.onProfileOpenChange(open);
    if (!open) this.maybeReopenPause();
  }

  public setAuthMode(mode: 'signin' | 'create'): void {
    this.authMode = mode;
    const creating = mode === 'create';
    this.btnAuthModeSignIn.classList.toggle('active', !creating);
    this.btnAuthModeCreate.classList.toggle('active', creating);
    this.pilotConfirmWrap.classList.toggle('auth-hidden', !creating);
    this.pilotPasswordInput.autocomplete = creating ? 'new-password' : 'current-password';
    this.btnPilotSignIn.textContent = creating ? 'Create account' : 'Sign in';
    this.pilotSigninNote.textContent = creating
      ? 'A password locks this callsign. Nobody else can sign in with it, and your scores are saved to the shared leaderboard.'
      : 'Sign in with the password you created for this callsign. Scores save to the shared leaderboard while you are signed in.';
    this.pilotSigninError.textContent = '';
  }

  public setAuthPending(pending: boolean): void {
    this.authPending = pending;
    this.btnPilotSignIn.disabled = pending;
    this.btnPilotSignIn.textContent = pending
      ? 'Please wait...'
      : this.authMode === 'create'
        ? 'Create account'
        : 'Sign in';
  }

  public setAuthError(message: string): void {
    this.setAuthPending(false);
    this.pilotSigninError.textContent = message;
  }

  public setSignedIn(signedIn: boolean, callsign = ''): void {
    this.setAuthPending(false);
    this.pilotAuthSignedOut.classList.toggle('auth-hidden', signedIn);
    this.pilotAuthSignedIn.classList.toggle('auth-hidden', !signedIn);
    this.pilotSessionName.textContent = callsign;
    if (signedIn) {
      this.pilotCallsignInput.value = '';
      this.pilotPasswordInput.value = '';
      this.pilotPasswordConfirm.value = '';
      this.pilotSigninError.textContent = '';
    }
  }

  public setMusic(music: MusicSettings): void {
    this.music = { ...music };
    this.syncMusicControls();
  }

  public setAllSound(muted: boolean): void {
    if (this.allSoundOff === muted) return;
    this.allSoundOff = muted;
    document.querySelectorAll<HTMLButtonElement>('[data-all-sound]').forEach((btn) => {
      const active = (btn.dataset.allSound === 'off') === muted;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const label = document.getElementById('set-all-sound-val');
    if (label) label.textContent = muted ? 'Off' : 'On';
    this.btnMute.textContent = muted ? 'All Sound: Off' : 'All Sound: On';
  }

  private bindAllSoundControls(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-all-sound]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const muted = btn.dataset.allSound === 'off';
        if (muted === this.allSoundOff) return;
        this.setAllSound(muted);
        this.callbacks.onSetAllSound(muted);
      });
    });
  }

  private bindMusicControls(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-music-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.musicMode as MusicMode;
        if (mode !== 'off' && mode !== 'ambient' && mode !== 'trance' && mode !== 'custom') return;
        this.music.mode = mode;
        this.syncMusicControls();
        this.callbacks.onMusicChange({ ...this.music });
      });
    });
    document.querySelectorAll<HTMLButtonElement>('[data-music-track]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const track = btn.dataset.musicTrack === 'glide' ? 'glide' : 'lift';
        this.music.mode = 'trance';
        this.music.track = track as TranceTrackId;
        this.syncMusicControls();
        this.callbacks.onMusicChange({ ...this.music });
      });
    });
    document.querySelectorAll<HTMLInputElement>('.music-volume').forEach((slider) => {
      slider.addEventListener('input', () => {
        this.music.volume = Number(slider.value) / 100;
        this.syncMusicControls();
        this.callbacks.onMusicChange({ ...this.music });
      });
    });
    const fileInput = document.getElementById('music-file-input') as HTMLInputElement | null;
    document.querySelectorAll<HTMLButtonElement>('.music-file-btn').forEach((btn) => {
      btn.addEventListener('click', () => fileInput?.click());
    });
    fileInput?.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (!file) return;
      const allowed = /\.(mp3|wav|ogg)$/i.test(file.name);
      if (!allowed) {
        this.showToast('Choose an mp3, wav, or ogg file.', 'info');
        return;
      }
      this.music.mode = 'custom';
      this.music.fileName = file.name;
      this.syncMusicControls();
      this.callbacks.onMusicFile(file);
    });
    this.syncMusicControls();
  }

  private syncMusicControls(): void {
    const modeLabel =
      this.music.mode === 'off'
        ? 'Off'
        : this.music.mode === 'ambient'
          ? 'Ambient'
          : this.music.mode === 'custom'
            ? 'Custom File'
            : this.music.track === 'glide'
              ? 'Trance · Glide'
              : 'Trance · Lift';
    const label = document.getElementById('set-music-val');
    if (label) label.textContent = modeLabel;
    document.querySelectorAll<HTMLButtonElement>('[data-music-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.musicMode === this.music.mode);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-music-track]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.musicTrack === this.music.track);
    });
    document.getElementById('title-music-tracks')?.classList.toggle('music-collapsed', this.music.mode !== 'trance');
    document.getElementById('set-music-tracks')?.classList.toggle('music-collapsed', this.music.mode !== 'trance');
    document.getElementById('title-music-file-row')?.classList.toggle('music-collapsed', this.music.mode !== 'custom');
    document.getElementById('set-music-file-row')?.classList.toggle('music-collapsed', this.music.mode !== 'custom');
    const fileLabel = this.music.fileName || 'Choose the track again — it stays on this device';
    const titleFile = document.getElementById('title-music-file-name');
    const settingsFile = document.getElementById('set-music-file-name');
    if (titleFile) titleFile.textContent = this.music.fileName || 'No track chosen yet';
    if (settingsFile) settingsFile.textContent = this.music.mode === 'custom' ? fileLabel : 'No track chosen yet';
    const percent = String(Math.round(this.music.volume * 100));
    document.querySelectorAll<HTMLElement>('.music-volume-val').forEach((el) => {
      el.textContent = `${percent}%`;
    });
    document.querySelectorAll<HTMLInputElement>('.music-volume').forEach((slider) => {
      if (document.activeElement === slider) return;
      slider.value = percent;
    });
  }

  public setNewBestFlag(isNewBest: boolean): void {
    this.lastRunWasNewBest = isNewBest;
  }

  public syncPilotProfile(pilot: PilotProfile, leaderboard: LeaderboardEntry[], leaderboardOffline = false): void {
    this.activePilotCallsign = pilot.callsign;
    this.titlePilotCallsign.textContent = `Pilot: ${pilot.callsign}`;
    this.titlePilotMeta.textContent = `Best ${pilot.stats.highScore} • Max Combo ${pilot.stats.bestCombo} (${pilot.stats.bestComboMultiplier.toFixed(1)}x) • ${pilot.stats.totalFlights} Flights`;
    this.btnPilotTop.textContent = `Pilot: ${pilot.callsign}`;
    this.summaryPilotName.textContent = pilot.callsign;

    this.profileActiveName.textContent = pilot.callsign;
    this.profileStatBest.textContent = String(pilot.stats.highScore);
    this.profileStatCombo.textContent = `${pilot.stats.bestCombo} (${pilot.stats.bestComboMultiplier.toFixed(1)}x)`;
    this.profileStatTime.textContent = formatTime(pilot.stats.bestFlightTimeSec);
    this.profileStatFlights.textContent = String(pilot.stats.totalFlights);

    this.profileLeaderboardList.innerHTML = '';
    if (leaderboard.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'signin-note';
      empty.textContent = leaderboardOffline
        ? 'The leaderboard could not be loaded. Check your connection and open this logbook again.'
        : 'No scores yet. Create an account and fly to claim the first spot.';
      this.profileLeaderboardList.appendChild(empty);
      return;
    }
    for (const entry of leaderboard) {
      const row = document.createElement('div');
      row.className = `lb-row${entry.isCurrent ? ' active-pilot' : ''}`;

      const left = document.createElement('div');
      left.className = 'lb-left';

      const rank = document.createElement('span');
      rank.className = 'lb-rank';
      rank.textContent = `#${entry.rank}`;

      const nameWrap = document.createElement('div');
      nameWrap.className = 'lb-name-wrap';

      const nameEl = document.createElement('div');
      nameEl.className = 'lb-name';
      nameEl.textContent = entry.callsign;
      if (entry.isCurrent) {
        const tag = document.createElement('span');
        tag.className = 'lb-active-tag';
        tag.textContent = 'Active';
        nameEl.appendChild(tag);
      }

      const subEl = document.createElement('div');
      subEl.className = 'lb-sub';
      subEl.textContent = `Best Combo ${entry.bestCombo} (${entry.bestComboMultiplier.toFixed(1)}x) • ${formatTime(entry.bestFlightTimeSec)} • ${entry.totalFlights} flights`;

      nameWrap.appendChild(nameEl);
      nameWrap.appendChild(subEl);
      left.appendChild(rank);
      left.appendChild(nameWrap);

      const right = document.createElement('div');
      right.className = 'lb-right';

      const scoreEl = document.createElement('span');
      scoreEl.className = 'lb-score';
      scoreEl.textContent = String(entry.highScore);
      right.appendChild(scoreEl);

      row.appendChild(left);
      row.appendChild(right);
      this.profileLeaderboardList.appendChild(row);
    }
  }

  public toggleSettings(): void {
    this.setSettingsOpen(!this.settingsOpen);
  }

  public setCombosOpen(open: boolean): void {
    this.combosOpen = open;
    this.syncCombosButton();
  }

  public toggleCombos(): void {
    this.setCombosOpen(!this.combosOpen);
  }

  private syncCombosButton(): void {
    this.btnCombos.classList.toggle('active', this.combosOpen);
  }

  private syncControlsGuide(): void {
    if (this.settings.controlScheme === 'dualsense') {
      this.combosBodyControls.innerHTML = `
        <div class="combos-section">PS5 DualSense Controller</div>
        <div class="combo-row"><span class="combo-name">Kite Steer / Pitch</span><span class="combo-keys"><kbd>L-Stick</kbd> (X Steer / Y Pitch)</span></div>
        <div class="combo-row"><span class="combo-name">3D Pilot Walk / Strafe</span><span class="combo-keys"><kbd>R-Stick</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Sprint Walk</span><span class="combo-keys">Hold <kbd>R3</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Analog Line Pull</span><span class="combo-keys"><kbd>L2</kbd> / <kbd>R2</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Pop Launch / Recovery</span><span class="combo-keys"><kbd>L1</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Rescue Drone</span><span class="combo-keys"><kbd>R1</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Pause / Settings</span><span class="combo-keys"><kbd>Options</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Reset Launch</span><span class="combo-keys"><kbd>Touchpad</kbd> / <kbd>Create</kbd></span></div>
      `;
      this.comboKeyAxel.innerHTML = `<kbd>✕</kbd> Cross`;
      this.comboKeyTurtle.innerHTML = `<kbd>△</kbd> Triangle`;
      this.comboKeyLazy.innerHTML = `Turtle → <kbd>✕</kbd> • <kbd>D-Pad ◄►</kbd>`;
      this.comboKeyFade.innerHTML = `<kbd>□</kbd> Square`;
      this.comboKeyStall.innerHTML = `<kbd>○</kbd> Circle`;
      this.hudControlsHint.textContent =
        'L-Stick: Kite (Steer/Pitch)  •  R-Stick: Walk (R3 Sprint)  •  ✕: Axel  •  ○: Snap Stall  •  □: Fade  •  △: Turtle  •  L1: Pop/Launch  •  R1: Drone  •  Options: Pause';
      this.titleControlsLegend.innerHTML =
        '<strong>Active Controls (PS5 DualSense):</strong> <strong>L-Stick</strong> Kite Steer &amp; Pitch • <strong>R-Stick</strong> 3D Walk (<strong>R3</strong> Sprint) • <strong>✕</strong> Axel • <strong>○</strong> Snap Stall • <strong>□</strong> Fade • <strong>△</strong> Turtle • <strong>L1</strong> Pop/Launch • <strong>R1</strong> Drone • <strong>Options</strong> Pause';
    } else if (this.settings.controlScheme === 'symmetric') {
      this.combosBodyControls.innerHTML = `
        <div class="combos-section">Symmetric Two-Handed (Kite &amp; Walk)</div>
        <div class="combo-row"><span class="combo-name">Turn Kite Left / Right</span><span class="combo-keys"><kbd>S</kbd> / <kbd>;</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Walk Fwd (Give)</span><span class="combo-keys"><kbd>W</kbd> / <kbd>P</kbd> / <kbd>↑</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Walk Back / 2× Run</span><span class="combo-keys"><kbd>X</kbd> / <kbd>.</kbd> / <kbd>↓</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Walk Left / Right</span><span class="combo-keys"><kbd>A</kbd> / <kbd>'</kbd> • <kbd>←</kbd><kbd>→</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Sprint Walk</span><span class="combo-keys">Hold <kbd>Shift</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Snap Stall / Pop Lines</span><span class="combo-keys"><kbd>Space</kbd> / <kbd>S</kbd>+<kbd>;</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Drone / Reset / Settings</span><span class="combo-keys"><kbd>T</kbd> / <kbd>R</kbd> / <kbd>Tab</kbd></span></div>
      `;
      this.comboKeyAxel.innerHTML = `<kbd>Q</kbd>`;
      this.comboKeyTurtle.innerHTML = `<kbd>F</kbd>`;
      this.comboKeyLazy.innerHTML = `Turtle → <kbd>S</kbd> or <kbd>;</kbd>`;
      this.comboKeyFade.innerHTML = `<kbd>E</kbd>`;
      this.comboKeyStall.innerHTML = `<kbd>Space</kbd>`;
      this.hudControlsHint.textContent =
        "Steer: S / ;  •  Walk: W/P Fwd, X/. Back (2× Power Run), A/' Strafe  •  Space: Stall/Pop  •  Q: Axel  •  E: Fade  •  F: Turtle  •  T: Drone";
      this.titleControlsLegend.innerHTML =
        "<strong>Active Controls (Symmetric Two-Handed):</strong> <strong>Steer</strong> S / ; • <strong>Walk</strong> W/P Fwd, X/. Back (<strong>2×</strong> Power Run), A/' Strafe • <strong>Space</strong> Stall/Pop • <strong>Q</strong> Axel • <strong>E</strong> Fade • <strong>F</strong> Turtle • <strong>T</strong> Drone";
    } else if (this.settings.controlScheme === 'mouse') {
      this.combosBodyControls.innerHTML = `
        <div class="combos-section">Mouse Flight (Smooth Path &amp; Tricks)</div>
        <div class="combo-row"><span class="combo-name">Steer Kite Path</span><span class="combo-keys"><kbd>Move / Hold LMB</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Walk Fwd / Back (2× Run)</span><span class="combo-keys"><kbd>W</kbd>/<kbd>S</kbd> • <kbd>↑</kbd>/<kbd>↓</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Sidestep L / R</span><span class="combo-keys"><kbd>A</kbd>/<kbd>D</kbd> • <kbd>←</kbd>/<kbd>→</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Sprint Walk</span><span class="combo-keys">Hold <kbd>Shift</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Pop Launch</span><span class="combo-keys"><kbd>Wheel ↑</kbd> • <kbd>Ctrl+Click</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Drone / Reset / Settings</span><span class="combo-keys"><kbd>T</kbd> / <kbd>R</kbd> / <kbd>Tab</kbd></span></div>
      `;
      this.comboKeyAxel.innerHTML = `<kbd>Tap LMB</kbd>`;
      this.comboKeyTurtle.innerHTML = `<kbd>Wheel ↓</kbd> • <kbd>Ctrl+Click</kbd>`;
      this.comboKeyLazy.innerHTML = `Turtle → <kbd>Tap LMB</kbd>`;
      this.comboKeyFade.innerHTML = `<kbd>Mid-Click</kbd> • <kbd>Shift+LMB</kbd>`;
      this.comboKeyStall.innerHTML = `<kbd>Right-Click</kbd>`;
      this.hudControlsHint.textContent =
        'Move/Hold LMB: Steer  •  Tap LMB: Axel  •  RMB: Stall  •  MMB/Shift+LMB: Fade  •  Wheel ↓/↑: Turtle/Launch  •  WASD: Walk (2× S Power Run)  •  T: Drone';
      this.titleControlsLegend.innerHTML =
        '<strong>Active Controls (Mouse Flight):</strong> <strong>Move / Hold LMB</strong> Steer • <strong>Tap LMB</strong> Axel • <strong>RMB</strong> Stall • <strong>MMB / Shift+LMB</strong> Fade • <strong>Wheel ↓/↑</strong> Turtle / Launch • <strong>WASD</strong> Walk (<strong>2× S</strong> Power Run)';
    } else {
      this.combosBodyControls.innerHTML = `
        <div class="combos-section">Pilot Walk &amp; Dual-Line Handles</div>
        <div class="combo-row"><span class="combo-name">Steer Left / Right</span><span class="combo-keys"><kbd>A</kbd> or <kbd>D</kbd> • <kbd>←</kbd>/<kbd>→</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Walk Fwd / Back (2× Run)</span><span class="combo-keys"><kbd>W</kbd> / <kbd>S</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Sidestep Left / Right</span><span class="combo-keys"><kbd>Q</kbd> / <kbd>E</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Sprint Walk</span><span class="combo-keys">Hold <kbd>Shift</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Dual Pull / Flare / Launch</span><span class="combo-keys"><kbd>Space</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Slack Wrist Pop</span><span class="combo-keys"><kbd>F</kbd></span></div>
        <div class="combo-row"><span class="combo-name">Drone / Reset / Settings</span><span class="combo-keys"><kbd>T</kbd> / <kbd>R</kbd> / <kbd>Tab</kbd></span></div>
      `;
      this.comboKeyAxel.innerHTML = `<kbd>F</kbd>+<kbd>A</kbd> or <kbd>D</kbd> • <kbd>1</kbd>/<kbd>2</kbd>`;
      this.comboKeyTurtle.innerHTML = `Tap <kbd>F</kbd> • <kbd>3</kbd>`;
      this.comboKeyLazy.innerHTML = `Turtle → <kbd>A</kbd> or <kbd>D</kbd> • <kbd>5</kbd>`;
      this.comboKeyFade.innerHTML = `<kbd>4</kbd>`;
      this.comboKeyStall.innerHTML = `Fast → <kbd>Space</kbd>`;
      this.hudControlsHint.textContent =
        'A/D: Steer  •  W/S: Walk (2× S Power Run)  •  Q/E: Sidestep  •  Space: Pull/Flare  •  F+A/D: Axel  •  1–5: Tricks  •  T: Drone  •  R: Reset';
      this.titleControlsLegend.innerHTML =
        '<strong>Active Controls (Standard):</strong> <strong>A/D</strong> Steer • <strong>W/S</strong> Walk (<strong>2× S</strong> Power Run) • <strong>Q/E</strong> Sidestep • <strong>Space</strong> Pull/Flare • <strong>F + A/D</strong> Axel (<strong>1–5</strong> Tricks) • <strong>Esc</strong> Pause • <strong>Tab</strong> Settings';
    }
    this.syncControlsOverlay();
  }

  private syncControlsOverlay(): void {
    if (!this.controlsFlightList || !this.controlsTricksList) return;
    const scheme = this.settings.controlScheme;
    const schemeLabel =
      scheme === 'dualsense'
        ? 'PS5 DualSense'
        : scheme === 'symmetric'
          ? 'Symmetric Two-Handed'
          : scheme === 'mouse'
            ? 'Mouse Flight'
            : 'Standard Keyboard';
    if (this.controlsOverlaySub) {
      this.controlsOverlaySub.textContent = `Active preset: ${schemeLabel}. Switch presets below or in Settings.`;
    }

    this.controlsOverlay?.querySelectorAll<HTMLButtonElement>('#controls-scheme-row [data-scheme]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.scheme === scheme);
    });

    type Row = { name: string; desc: string; keys: string };
    let flight: Row[] = [];
    let tricks: Row[] = [];

    if (scheme === 'dualsense') {
      flight = [
        { name: 'Steer / Pitch', desc: 'Fly the kite across the wind window.', keys: '<kbd>L-Stick</kbd>' },
        { name: 'Walk / Strafe', desc: 'Move the pilot on the ground.', keys: '<kbd>R-Stick</kbd> • <kbd>R3</kbd> Sprint' },
        { name: 'Line Pull', desc: 'Analog tension on each handle.', keys: '<kbd>L2</kbd> / <kbd>R2</kbd>' },
        { name: 'Pop / Launch', desc: 'Recover or pop the kite up.', keys: '<kbd>L1</kbd>' },
        { name: 'Rescue Drone', desc: 'Untangle or recover a crash.', keys: '<kbd>R1</kbd>' },
        { name: 'Reset Launch', desc: 'Fresh kite at the launch spot.', keys: '<kbd>Touchpad</kbd>' },
      ];
      tricks = [
        { name: 'Axel 360°', desc: 'Flat belly spin after a stall.', keys: '<kbd>✕</kbd> Cross' },
        { name: 'Snap Stall', desc: 'Dump air and park nose up.', keys: '<kbd>○</kbd> Circle' },
        { name: 'Fade', desc: 'Belly up, nose toward you.', keys: '<kbd>□</kbd> Square' },
        { name: 'Turtle', desc: 'Belly up, nose away — hold.', keys: '<kbd>△</kbd> Triangle' },
        { name: 'Lazy Susan', desc: 'Full spin while turtled.', keys: 'Turtle → <kbd>✕</kbd> or <kbd>D-Pad</kbd>' },
        { name: 'Power Dive / 360', desc: 'Carve hard through the power zone.', keys: 'Center window + carve' },
      ];
    } else if (scheme === 'symmetric') {
      flight = [
        { name: 'Turn Kite', desc: 'Left / right handle turns.', keys: '<kbd>S</kbd> / <kbd>;</kbd>' },
        { name: 'Walk Forward', desc: 'Give ground toward the kite.', keys: '<kbd>W</kbd> / <kbd>P</kbd> / <kbd>↑</kbd>' },
        { name: 'Walk Back / Power Run', desc: 'Gain ground; double-tap for a burst.', keys: '<kbd>X</kbd> / <kbd>.</kbd> / <kbd>↓</kbd>' },
        { name: 'Strafe', desc: 'Sidestep left / right.', keys: `<kbd>A</kbd> / <kbd>'</kbd> • <kbd>←</kbd><kbd>→</kbd>` },
        { name: 'Sprint', desc: 'Hold to walk faster.', keys: 'Hold <kbd>Shift</kbd>' },
        { name: 'Drone / Reset', desc: 'Rescue or relaunch.', keys: '<kbd>T</kbd> / <kbd>R</kbd>' },
      ];
      tricks = [
        { name: 'Axel 360°', desc: 'Flat belly spin after a stall.', keys: '<kbd>Q</kbd>' },
        { name: 'Snap Stall', desc: 'Dump air and park nose up.', keys: '<kbd>Space</kbd> / <kbd>S</kbd>+<kbd>;</kbd>' },
        { name: 'Fade', desc: 'Belly up, nose toward you.', keys: '<kbd>E</kbd>' },
        { name: 'Turtle', desc: 'Belly up, nose away — hold.', keys: '<kbd>F</kbd>' },
        { name: 'Lazy Susan', desc: 'Full spin while turtled.', keys: 'Turtle → <kbd>S</kbd> or <kbd>;</kbd>' },
        { name: 'Power Dive / 360', desc: 'Carve hard through the power zone.', keys: 'Center window + carve' },
      ];
    } else if (scheme === 'mouse') {
      flight = [
        { name: 'Steer Path', desc: 'Guide the kite with the pointer.', keys: '<kbd>Move</kbd> / Hold <kbd>LMB</kbd>' },
        { name: 'Walk', desc: 'Give / gain ground; double-tap S for power run.', keys: '<kbd>W</kbd>/<kbd>S</kbd> • <kbd>↑</kbd>/<kbd>↓</kbd>' },
        { name: 'Sidestep', desc: 'Strafe left / right.', keys: '<kbd>A</kbd>/<kbd>D</kbd> • <kbd>←</kbd>/<kbd>→</kbd>' },
        { name: 'Sprint', desc: 'Hold to walk faster.', keys: 'Hold <kbd>Shift</kbd>' },
        { name: 'Pop Launch', desc: 'Pop the kite into flight.', keys: '<kbd>Wheel ↑</kbd> • <kbd>Ctrl+Click</kbd>' },
        { name: 'Drone / Reset', desc: 'Rescue or relaunch.', keys: '<kbd>T</kbd> / <kbd>R</kbd>' },
      ];
      tricks = [
        { name: 'Axel 360°', desc: 'Flat belly spin after a stall.', keys: '<kbd>Tap LMB</kbd>' },
        { name: 'Snap Stall', desc: 'Dump air and park nose up.', keys: '<kbd>Right-Click</kbd>' },
        { name: 'Fade', desc: 'Belly up, nose toward you.', keys: '<kbd>Mid-Click</kbd> • <kbd>Shift+LMB</kbd>' },
        { name: 'Turtle', desc: 'Belly up, nose away — hold.', keys: '<kbd>Wheel ↓</kbd> • <kbd>Ctrl+Click</kbd>' },
        { name: 'Lazy Susan', desc: 'Full spin while turtled.', keys: 'Turtle → <kbd>Tap LMB</kbd>' },
        { name: 'Power Dive / 360', desc: 'Carve hard through the power zone.', keys: 'Center window + carve' },
      ];
    } else {
      flight = [
        { name: 'Steer', desc: 'Turn the kite left / right.', keys: '<kbd>A</kbd> / <kbd>D</kbd> • <kbd>←</kbd>/<kbd>→</kbd>' },
        { name: 'Walk', desc: 'Give / gain ground; double-tap S for power run.', keys: '<kbd>W</kbd> / <kbd>S</kbd>' },
        { name: 'Sidestep', desc: 'Strafe left / right.', keys: '<kbd>Q</kbd> / <kbd>E</kbd>' },
        { name: 'Sprint', desc: 'Hold to walk faster.', keys: 'Hold <kbd>Shift</kbd>' },
        { name: 'Pull / Flare / Launch', desc: 'Dual-line pull and recoveries.', keys: '<kbd>Space</kbd>' },
        { name: 'Slack Wrist Pop', desc: 'Pop slack into the lines.', keys: '<kbd>F</kbd>' },
        { name: 'Drone / Reset', desc: 'Rescue or relaunch.', keys: '<kbd>T</kbd> / <kbd>R</kbd>' },
      ];
      tricks = [
        { name: 'Axel 360°', desc: 'Flat belly spin after a stall.', keys: '<kbd>F</kbd>+<kbd>A</kbd> or <kbd>D</kbd> • <kbd>1</kbd>/<kbd>2</kbd>' },
        { name: 'Snap Stall', desc: 'Dump air and park nose up.', keys: 'Fast flight → <kbd>Space</kbd>' },
        { name: 'Fade', desc: 'Belly up, nose toward you.', keys: '<kbd>4</kbd>' },
        { name: 'Turtle', desc: 'Belly up, nose away — hold ≥2s.', keys: 'Tap <kbd>F</kbd> • <kbd>3</kbd>' },
        { name: 'Lazy Susan', desc: 'Full spin while turtled.', keys: 'Turtle → <kbd>A</kbd> or <kbd>D</kbd> • <kbd>5</kbd>' },
        { name: 'Power Dive / 360', desc: 'Carve hard through the power zone.', keys: 'Center window + carve' },
      ];
    }

    const renderRows = (rows: Row[]) =>
      rows
        .map(
          (r) => `<div class="controls-trick-row">
            <div><span class="controls-trick-name">${r.name}</span><span class="controls-trick-desc">${r.desc}</span></div>
            <div class="controls-trick-keys">${r.keys}</div>
          </div>`
        )
        .join('');

    this.controlsFlightList.innerHTML = renderRows(flight);
    this.controlsTricksList.innerHTML = renderRows(tricks);
  }

  private syncSettingsControls(): void {
    this.setLevelVal.textContent = LEVEL_SPECS[this.selectedLevel].name;
    this.btnLocation.textContent =
      this.selectedLevel === 'beach' ? 'Beach' : this.selectedLevel === 'summit' ? 'Summit' : 'Pass';
    this.btnLocation.classList.toggle('active', this.selectedLevel !== 'pass');

    this.setWindSlider.value = String(this.settings.practiceWindMph);
    this.setWindVal.textContent = `${Math.round(this.settings.practiceWindMph)} mph`;

    const scheme = this.settings.controlScheme;
    this.setSchemeVal.textContent =
      scheme === 'dualsense'
        ? 'PS5 DualSense'
        : scheme === 'symmetric'
          ? 'Symmetric Two-Handed'
          : scheme === 'mouse'
            ? 'Mouse Flight'
            : 'Standard Keyboard';

    if (scheme === 'dualsense') {
      this.setSchemeDesc.innerHTML = `<div class="scheme-bindings-box">
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Dual Sticks &amp; Triggers</div>
            <div><kbd>L-Stick</kbd> Kite Steer (X) &amp; Pitch/Pull (Y)</div>
            <div><kbd>R-Stick</kbd> 3D Pilot Walk / Strafe • <kbd>R3</kbd> Sprint</div>
            <div><kbd>L2</kbd>/<kbd>R2</kbd> Analog Handle Pull • <kbd>D-Pad U/D</kbd> Pitch Trim</div>
          </div>
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Dedicated Trick &amp; Action Buttons</div>
            <div><kbd>✕</kbd> Axel • <kbd>○</kbd> Snap Stall • <kbd>□</kbd> Fade • <kbd>△</kbd> Turtle</div>
            <div><kbd>L1</kbd> Pop Launch / Recovery • <kbd>R1</kbd> Rescue Drone</div>
            <div><kbd>Options</kbd> Pause / Settings • <kbd>Touchpad</kbd> Reset Launch</div>
          </div>
        </div>
        <div class="stat-sub" style="margin-top:4px;">Connect your PS5 DualSense via USB-C or Bluetooth — Left Stick flies the kite, Right Stick walks your pilot, and every trick has a dedicated button. Keyboard fallback remains active.</div>`;
    } else if (scheme === 'symmetric') {
      this.setSchemeDesc.innerHTML = `<div class="scheme-bindings-box">
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Left Hand</div>
            <div><kbd>W</kbd> / <kbd>X</kbd> Walk Fwd / Back</div>
            <div><kbd>A</kbd> Walk Left • <kbd>S</kbd> Turn Kite Left</div>
          </div>
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Right Hand</div>
            <div><kbd>P</kbd> / <kbd>.</kbd> Walk Fwd / Back</div>
            <div><kbd>'</kbd> Walk Right • <kbd>;</kbd> Turn Kite Right</div>
          </div>
        </div>
        <div class="stat-sub" style="margin-top:4px;"><strong>Arrows:</strong> Walk Only (<kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd>) • <kbd>Shift</kbd> Sprint • <strong>Tricks:</strong> <kbd>Space</kbd> Snap Stall/Pop • <kbd>Q</kbd> Axel 360° • <kbd>E</kbd> Fade • <kbd>F</kbd> Turtle • <kbd>T</kbd> Drone • <kbd>R</kbd> Reset</div>`;
    } else if (scheme === 'mouse') {
      this.setSchemeDesc.innerHTML = `<div class="scheme-bindings-box">
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Mouse Path &amp; Click Tricks</div>
            <div><kbd>Move / Hold LMB</kbd> Smooth Kite Steering</div>
            <div><kbd>Tap LMB</kbd> Axel • <kbd>RMB</kbd> Snap Stall • <kbd>MMB</kbd>/<kbd>Shift+LMB</kbd> Fade</div>
            <div><kbd>Wheel ↓</kbd>/<kbd>↑</kbd> (or <kbd>Ctrl+Click</kbd>) Turtle / Pop Launch</div>
          </div>
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">One-Hand 3D Pilot Walk</div>
            <div><kbd>W</kbd>/<kbd>S</kbd> or <kbd>↑</kbd>/<kbd>↓</kbd> Give / Gain Ground</div>
            <div><kbd>A</kbd>/<kbd>D</kbd> or <kbd>←</kbd>/<kbd>→</kbd> Sidestep • <kbd>Shift</kbd> Sprint</div>
            <div><kbd>T</kbd> Drone • <kbd>R</kbd> Reset • <kbd>Space</kbd> Flare</div>
          </div>
        </div>
        <div class="stat-sub" style="margin-top:4px;">Move or hold Left-Click to smoothly guide the kite across the wind window — quick-tap Left-Click for a clean Axel, while walking with WASD or Arrow keys.</div>`;
    } else {
      this.setSchemeDesc.innerHTML = `<div class="scheme-bindings-box">
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Kite Handles</div>
            <div><kbd>A</kbd> / <kbd>D</kbd> or <kbd>←</kbd>/<kbd>→</kbd> Steer</div>
            <div><kbd>Space</kbd> Dual Pull • <kbd>F</kbd> Slack Pop</div>
          </div>
          <div class="scheme-hand-card">
            <div class="scheme-hand-title">Pilot Movement</div>
            <div><kbd>W</kbd>/<kbd>S</kbd> Walk • <kbd>Q</kbd>/<kbd>E</kbd> Sidestep</div>
            <div><kbd>Shift</kbd> Sprint • <kbd>1–5</kbd> Quick Tricks</div>
          </div>
        </div>`;
    }

    this.setLengthVal.textContent = LINE_LENGTH_SPECS[this.selectedLength].label;
    this.setWeightVal.textContent = LINE_SPECS[this.selectedLine].name;

    this.setSensSlider.value = String(this.settings.steerSensitivity);
    this.setSensVal.textContent = `${this.settings.steerSensitivity.toFixed(2)}x`;

    this.setDeadzoneSlider.value = String(this.settings.deadzone);
    this.setDeadzoneVal.textContent = this.settings.deadzone.toFixed(2);

    this.setInvertBtn.textContent = this.settings.invertPitch ? 'On' : 'Off';

    this.setBridleSlider.value = String(this.settings.bridlePresetDeg);
    this.setBridleVal.textContent = `${Math.round(this.settings.bridlePresetDeg)}°`;

    document.querySelectorAll<HTMLButtonElement>('.preset-btn[data-level]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.level === this.selectedLevel);
    });
    document.querySelectorAll<HTMLButtonElement>('.preset-btn[data-scheme]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.scheme === this.settings.controlScheme);
    });
    document.querySelectorAll<HTMLButtonElement>('.line-card[data-scheme]').forEach((card) => {
      card.classList.toggle('selected', card.dataset.scheme === this.settings.controlScheme);
    });
    document.querySelectorAll<HTMLButtonElement>('.preset-btn[data-bridle]').forEach((btn) => {
      const deg = parseInt(btn.dataset.bridle ?? '24', 10);
      btn.classList.toggle('active', Math.round(this.settings.bridlePresetDeg) === deg);
    });
    document.querySelectorAll<HTMLButtonElement>('.preset-btn[data-length]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.length === this.selectedLength);
    });
    document.querySelectorAll<HTMLButtonElement>('.preset-btn[data-weight]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.weight === this.selectedLine);
    });
  }

  public setGameMode(
    mode: GameMode,
    stageIndex = this.progressiveStageIndex,
    highestUnlocked = this.progressiveHighestUnlocked,
    tourCompleted = this.progressiveTourCompleted
  ): void {
    this.gameMode = mode;
    this.progressiveStageIndex = Math.max(0, Math.min(PROGRESSIVE_STAGES.length - 1, stageIndex));
    this.progressiveHighestUnlocked = Math.max(0, Math.min(PROGRESSIVE_STAGES.length - 1, highestUnlocked));
    this.progressiveTourCompleted = tourCompleted;
    if (mode === 'progressive') {
      this.selectedLevel = PROGRESSIVE_STAGES[this.progressiveStageIndex].levelId;
    }
    this.renderLevelCards(this.titleLevelGrid);
    this.syncModeUi();
    this.syncSettingsControls();
  }

  private syncModeUi(): void {
    const isProg = this.gameMode === 'progressive';
    this.btnModeRegular.classList.toggle('active', !isProg);
    this.btnModeProgressive.classList.toggle('active', isProg);
    this.titleLocationLabel.textContent = isProg
      ? '1. Progressive Tour Stage (Beat Each Wind Tier Without Snapping or Crashing)'
      : '1. Location / Flying Spot (Free Fly)';
    if (isProg) {
      const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
      this.btnStart.textContent = `Start Stage ${stage.stageNumber}: ${stage.shortName}`;
    } else {
      this.btnStart.textContent = 'Launch Kite';
    }
    this.syncLineAdvisor();
  }

  private getExpectedWindRange(forNextStage = false): { minMph: number; maxMph: number } {
    if (this.gameMode === 'progressive') {
      const idx = forNextStage
        ? Math.min(PROGRESSIVE_STAGES.length - 1, this.progressiveStageIndex + 1)
        : this.progressiveStageIndex;
      const stage = PROGRESSIVE_STAGES[idx];
      return { minMph: stage.windMinMph, maxMph: stage.windMaxMph };
    }
    if (this.selectedLevel === 'summit') {
      const w = Math.round(this.settings.practiceWindMph);
      return { minMph: Math.max(5, w - 1), maxMph: Math.min(25, w + 1) };
    }
    const spec = LEVEL_SPECS[this.selectedLevel];
    return { minMph: spec.windMinMph, maxMph: spec.windMaxMph };
  }

  private syncLineAdvisor(): void {
    const { minMph, maxMph } = this.getExpectedWindRange(false);
    const advice = evaluateLineWindMatch(minMph, maxMph, this.selectedLine);
    this.titleLineAdvisor.className = `line-advisor-bar ${advice.status}`;
    this.titleAdvisorBadge.textContent = advice.badge;
    this.titleAdvisorText.textContent = advice.message;

    const forNext = this.gameMode === 'progressive' && this.lastProgressiveStatus === 'stage_complete';
    const goRange = this.getExpectedWindRange(forNext);
    const goAdvice = evaluateLineWindMatch(goRange.minMph, goRange.maxMph, this.selectedLine);
    this.gameoverLineAdvisor.className = `line-advisor-bar ${goAdvice.status}`;
    this.gameoverAdvisorBadge.textContent = goAdvice.badge;
    const prefix = forNext
      ? `Next (${PROGRESSIVE_STAGES[Math.min(2, this.progressiveStageIndex + 1)].shortName}): `
      : '';
    this.gameoverAdvisorText.textContent = `${prefix}${goAdvice.message}`;
  }

  public setSelectedLevel(levelId: LevelId): void {
    this.selectedLevel = levelId;
    if (this.gameMode === 'regular') {
      this.syncCardSelection(this.titleLevelGrid, 'level', levelId);
    }
    this.syncLineAdvisor();
    this.syncSettingsControls();
  }

  public setSelectedLine(weight: LineWeightId): void {
    this.selectedLine = weight;
    this.syncCardSelection(this.titleLineGrid, 'line', weight);
    this.syncCardSelection(this.gameoverLineGrid, 'line', weight);
    this.syncLineAdvisor();
    this.syncSettingsControls();
  }

  public setSelectedLength(lengthId: LineLengthId): void {
    this.selectedLength = lengthId;
    this.syncCardSelection(this.titleLengthGrid, 'length', lengthId);
    this.syncCardSelection(this.gameoverLengthGrid, 'length', lengthId);
    this.syncSettingsControls();
  }

  private renderLevelCards(container: HTMLElement): void {
    container.innerHTML = '';
    if (this.gameMode === 'progressive') {
      PROGRESSIVE_STAGES.forEach((stage, idx) => {
        const unlocked = idx <= this.progressiveHighestUnlocked;
        const cleared = idx < this.progressiveHighestUnlocked || (idx === 2 && this.progressiveTourCompleted);
        const selected = idx === this.progressiveStageIndex;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `line-card${selected ? ' selected' : ''}${!unlocked ? ' stage-locked' : ''}`;
        card.dataset.stage = String(idx);
        card.disabled = !unlocked;
        const tagHtml = cleared
          ? '<span class="stage-status-tag cleared">Cleared ✓</span>'
          : !unlocked
            ? '<span class="stage-status-tag locked">Locked</span>'
            : '';
        card.innerHTML = `
          <div class="line-card-title">Stage ${stage.stageNumber}: ${stage.shortName}${tagHtml}</div>
          <div class="line-card-badge">${stage.windLabel} • ${stage.targetScore.toLocaleString()} pts • ${formatTime(stage.timeLimitSec)}</div>
          <div class="line-card-desc">${stage.description}</div>
        `;
        card.addEventListener('click', () => {
          if (!unlocked) return;
          this.progressiveStageIndex = idx;
          this.selectedLevel = stage.levelId;
          this.renderLevelCards(this.titleLevelGrid);
          this.syncModeUi();
          this.callbacks.onSelectMode('progressive', idx);
        });
        container.appendChild(card);
      });
      return;
    }

    const order: LevelId[] = ['summit', 'pass', 'beach'];
    for (const id of order) {
      const spec = LEVEL_SPECS[id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `line-card${id === this.selectedLevel ? ' selected' : ''}`;
      card.dataset.level = id;
      card.innerHTML = `
        <div class="line-card-title">${spec.name}</div>
        <div class="line-card-badge">${spec.badge} • ${spec.windRangeLabel}</div>
        <div class="line-card-desc">${spec.description}</div>
      `;
      card.addEventListener('click', () => {
        this.setSelectedLevel(id);
        this.callbacks.onSelectLevel(id);
      });
      container.appendChild(card);
    }
  }

  private renderLengthCards(container: HTMLElement): void {
    container.innerHTML = '';
    const order: LineLengthId[] = ['short', 'standard', 'long'];
    for (const id of order) {
      const spec = LINE_LENGTH_SPECS[id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `line-card${id === this.selectedLength ? ' selected' : ''}`;
      card.dataset.length = id;
      card.innerHTML = `
        <div class="line-card-title">${spec.label}</div>
        <div class="line-card-badge">${spec.badge}</div>
        <div class="line-card-desc">${spec.description}</div>
      `;
      card.addEventListener('click', () => {
        this.setSelectedLength(id);
        this.callbacks.onSelectLength(id);
      });
      container.appendChild(card);
    }
  }

  private renderLineCards(container: HTMLElement): void {
    container.innerHTML = '';
    const order: LineWeightId[] = ['light', 'medium', 'heavy'];
    for (const id of order) {
      const spec = LINE_SPECS[id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `line-card${id === this.selectedLine ? ' selected' : ''}`;
      card.dataset.line = id;
      card.innerHTML = `
        <div class="line-card-title">${spec.name}</div>
        <div class="line-card-badge">${spec.weightLabel}</div>
        <div class="line-card-desc">${spec.description}</div>
      `;
      card.addEventListener('click', () => {
        this.setSelectedLine(id);
        this.callbacks.onSelectLine(id);
      });
      container.appendChild(card);
    }
  }

  private syncCardSelection(container: HTMLElement, dataAttr: 'line' | 'length' | 'level', selectedVal: string): void {
    const cards = container.querySelectorAll<HTMLElement>('.line-card');
    cards.forEach((c) => {
      c.classList.toggle('selected', c.dataset[dataAttr] === selectedVal);
    });
  }

  public showToast(message: string, tone: 'info' | 'warn' = 'info'): void {
    this.hudToastText.textContent = message;
    this.hudToast.className = `alert-pill ${tone}`;
    this.hudToast.style.display = 'inline-flex';
    this.toastTimer = 2.8;
  }

  public update(t: TelemetryState, dt: number): void {
    const isPlaying = t.screen === 'playing';
    const isProg = t.gameMode === 'progressive';
    const anyModal = this.settingsOpen || this.profileOpen || this.controlsOpen;

    if (
      this.progressiveHighestUnlocked !== t.progressiveHighestUnlocked ||
      this.progressiveTourCompleted !== t.progressiveTourCompleted ||
      this.gameMode !== t.gameMode ||
      this.progressiveStageIndex !== t.progressiveStageIndex
    ) {
      this.gameMode = t.gameMode;
      this.progressiveStageIndex = t.progressiveStageIndex;
      this.progressiveHighestUnlocked = t.progressiveHighestUnlocked;
      this.progressiveTourCompleted = t.progressiveTourCompleted;
      this.renderLevelCards(this.titleLevelGrid);
      this.syncModeUi();
    }
    const prevProgStatus = this.lastProgressiveStatus;
    this.lastProgressiveStatus = t.progressiveStatus;
    if (prevProgStatus !== t.progressiveStatus) {
      this.syncLineAdvisor();
    }

    this.titleOverlay.classList.toggle('hidden', t.screen !== 'title' || anyModal);
    this.gameoverOverlay.classList.toggle('hidden', t.screen !== 'gameover' || anyModal);
    this.combosPanel.classList.toggle(
      'hidden',
      !isPlaying || anyModal || this.hudChromeHidden || !this.combosOpen
    );

    this.hudTelemetry.style.visibility = t.screen === 'title' ? 'hidden' : 'visible';
    this.hudBottom.style.visibility = isPlaying && !this.hudChromeHidden ? 'visible' : 'hidden';
    // Keep progressive score/timer visible even in clean view — it's scoring.
    this.hudProgressiveBar.classList.toggle('visible', isPlaying && isProg && !anyModal);
    const showActionBtns = isPlaying && !this.hudChromeHidden;
    this.btnPilotTop.style.display = showActionBtns ? 'inline-block' : 'none';
    if (this.btnLeaderboardTop) this.btnLeaderboardTop.style.display = showActionBtns ? 'inline-block' : 'none';
    if (this.btnControlsTop) this.btnControlsTop.style.display = showActionBtns ? 'inline-block' : 'none';
    if (this.btnHideUi) this.btnHideUi.style.display = showActionBtns ? 'inline-block' : 'none';
    this.btnLocation.style.display = showActionBtns && !isProg ? 'inline-block' : 'none';
    this.btnSetup.style.display = showActionBtns ? 'inline-block' : 'none';
    this.btnResetLaunch.style.display = showActionBtns ? 'inline-block' : 'none';
    this.btnResetLaunch.textContent = isProg ? 'Retry [R]' : 'Reset [R]';
    this.btnCombos.style.display = showActionBtns ? 'inline-block' : 'none';
    this.btnDroneTop.style.display = showActionBtns ? 'inline-block' : 'none';
    if (this.btnPause) this.btnPause.style.display = showActionBtns ? 'inline-block' : 'none';
    this.btnSettings.style.display = showActionBtns ? 'inline-block' : 'none';
    this.btnMute.style.display = showActionBtns ? 'inline-block' : 'none';
    this.hudFlyChrome?.classList.toggle(
      'visible',
      isPlaying && (!anyModal || this.pauseOpen)
    );
    if (!isPlaying && this.pauseOpen) {
      this.setPauseOpen(false);
    }
    if (!isPlaying && this.controlsOpen) {
      this.setControlsOpen(false);
    }

    const needsDrone =
      t.kiteStatus === 'tangled' ||
      t.kiteStatus === 'crashed' ||
      t.kiteStatus === 'snapped' ||
      (t.lineSnagged && t.snagSeverity === 'deep');
    this.btnDroneTop.classList.toggle('drone-ready', needsDrone);

    this.setAllSound(t.muted);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.hudToast.style.display = 'none';
      }
    }

    if (t.screen === 'gameover') {
      const stage = PROGRESSIVE_STAGES[t.progressiveStageIndex];
      this.gameoverNewBest.style.display = this.lastRunWasNewBest ? 'inline-block' : 'none';
      this.summaryPilotName.textContent = this.activePilotCallsign;
      this.summaryTime.textContent = `${formatTime(t.flightTimeSec)} • ${t.bestCombo}x (${t.bestComboMultiplier.toFixed(1)}x)`;
      this.summaryFeats.textContent = `${t.gatesCleared} Rings • ${t.goldenBirdsHit} Gold Birds • ${t.tricksCount} Tricks • ${t.landingsCount} Landings • ${t.crashesCount} Crashes`;
      this.hudAlert.style.display = 'none';

      if (isProg && t.progressiveStatus === 'stage_complete') {
        const nextStage = PROGRESSIVE_STAGES[Math.min(PROGRESSIVE_STAGES.length - 1, t.progressiveStageIndex + 1)];
        this.gameoverStageBadge.className = 'stage-result-badge complete';
        this.gameoverStageBadge.textContent = `Stage ${stage.stageNumber} of 3 Cleared!`;
        this.gameoverTitle.textContent = `Stage ${stage.stageNumber} Complete!`;
        this.gameoverReason.textContent = t.statusReason;
        this.gameoverHintBox.classList.remove('visible');
        this.summaryScore.textContent = `${t.score.toLocaleString()} / ${t.stageTargetScore.toLocaleString()}`;
        this.summaryBestLabel.textContent = 'Time Remaining';
        this.summaryBest.textContent = formatTime(t.stageTimeRemainingSec);
        this.btnNextStage.style.display = 'inline-block';
        this.btnNextStage.textContent = `Next: Stage ${nextStage.stageNumber} (${nextStage.shortName}) →`;
        this.btnDroneGameover.style.display = 'none';
        this.btnRelaunch.textContent = `Replay Stage ${stage.stageNumber}`;
        this.gameoverSwapLabel.textContent = `Rig Line Set for Stage ${nextStage.stageNumber} (${nextStage.windLabel})`;
      } else if (isProg && t.progressiveStatus === 'tour_complete') {
        this.gameoverStageBadge.className = 'stage-result-badge complete';
        this.gameoverStageBadge.textContent = '3-Stage Progressive Tour Complete!';
        this.gameoverTitle.textContent = 'Tour Complete!';
        this.gameoverReason.textContent = t.statusReason;
        this.gameoverHintBox.classList.remove('visible');
        this.summaryScore.textContent = `${t.score.toLocaleString()} / ${t.stageTargetScore.toLocaleString()}`;
        this.summaryBestLabel.textContent = 'Time Remaining';
        this.summaryBest.textContent = formatTime(t.stageTimeRemainingSec);
        this.btnNextStage.style.display = 'none';
        this.btnDroneGameover.style.display = 'none';
        this.btnRelaunch.textContent = 'Play Tour Again';
        this.gameoverSwapLabel.textContent = 'Swap Line Set Before Next Flight';
      } else if (isProg && t.progressiveStatus === 'stage_failed') {
        this.gameoverStageBadge.className = 'stage-result-badge failed';
        this.gameoverStageBadge.textContent = `Stage ${stage.stageNumber} Failed • ${stage.shortName}`;
        this.gameoverTitle.textContent = 'Stage Failed';
        this.gameoverReason.textContent = t.statusReason;
        if (t.stageFailHint) {
          this.gameoverHintBox.textContent = t.stageFailHint;
          this.gameoverHintBox.classList.add('visible');
        } else {
          this.gameoverHintBox.classList.remove('visible');
        }
        this.summaryScore.textContent = `${t.score.toLocaleString()} / ${t.stageTargetScore.toLocaleString()}`;
        this.summaryBestLabel.textContent = 'Time Remaining';
        this.summaryBest.textContent = formatTime(t.stageTimeRemainingSec);
        this.btnNextStage.style.display = 'none';
        this.btnDroneGameover.style.display = 'none';
        this.btnRelaunch.textContent = `Retry Stage ${stage.stageNumber}`;
        this.gameoverSwapLabel.textContent = `Adjust Line Set for Stage ${stage.stageNumber} (${stage.windLabel})`;
      } else {
        this.gameoverStageBadge.className = 'stage-result-badge';
        this.gameoverTitle.textContent = 'Line Snapped!';
        this.gameoverReason.textContent = t.statusReason;
        this.gameoverHintBox.classList.remove('visible');
        this.summaryScore.textContent = String(t.score);
        this.summaryBestLabel.textContent = 'Personal Best';
        this.summaryBest.textContent = String(t.bestScore);
        this.btnNextStage.style.display = 'none';
        this.btnDroneGameover.style.display = 'inline-block';
        this.btnRelaunch.textContent = 'Relaunch Fresh Kite';
        this.gameoverSwapLabel.textContent = 'Or Swap Fixed Line Set Before Relaunch';
      }
      return;
    }

    if (!isPlaying) {
      this.hudAlert.style.display = 'none';
      return;
    }

    // Progressive Play HUD Bar Update
    if (isProg) {
      const stage = PROGRESSIVE_STAGES[t.progressiveStageIndex];
      const pctGoal = Math.min(100, Math.round((t.score / Math.max(1, t.stageTargetScore)) * 100));
      this.progStageTitle.textContent = `Stage ${stage.stageNumber}/3 • ${stage.shortName}`;
      this.progWindTag.textContent = `Wind ${t.windSpeedMph.toFixed(1)} mph`;
      this.progScoreText.textContent = `${t.score.toLocaleString()} / ${t.stageTargetScore.toLocaleString()} pts`;
      this.progTimerText.textContent = formatTime(t.stageTimeRemainingSec);
      this.progTimerText.className =
        t.stageTimeRemainingSec <= 15
          ? 'prog-timer-text danger'
          : t.stageTimeRemainingSec <= 30
            ? 'prog-timer-text warn'
            : 'prog-timer-text';
      this.progFill.style.width = `${pctGoal}%`;
    }

    // Telemetry Updates
    this.hudScore.textContent = String(t.score);
    if (t.comboCount > 1 && t.comboTimer > 0) {
      this.hudCombo.style.display = 'inline-block';
      this.hudCombo.textContent = `${t.comboMultiplier.toFixed(1)}x`;
    } else {
      this.hudCombo.style.display = 'none';
    }
    this.hudBest.textContent = `${this.activePilotCallsign} • Best ${t.bestScore} • ${formatTime(t.flightTimeSec)}`;

    this.hudAirspeed.textContent = `${t.airspeedKts.toFixed(1)} kt`;
    const stateTag =
      t.axelState === 'spinning'
        ? 'AXEL'
        : t.turtleState === 'active'
          ? 'TURTLE'
          : t.kiteStatus === 'stalled'
            ? 'STALL'
            : t.kiteStatus === 'crashed'
              ? 'CRASHED'
              : t.kiteStatus === 'landed'
                ? 'LANDED'
                : t.kiteStatus === 'tangled'
                  ? 'TANGLED'
                  : t.kiteStatus === 'rescuing'
                    ? 'DRONE'
                    : t.lineSnagged
                      ? t.snagSeverity === 'deep'
                        ? 'SNAGGED'
                        : 'BRUSH'
                      : `AoA ${Math.round(t.aoaDeg)}°`;
    this.hudAltitude.textContent = `${t.airspeed.toFixed(1)} m/s • Alt ${t.altitudeM.toFixed(1)}m • ${stateTag}`;

    this.hudWindSpeed.textContent = `${t.windSpeedMph.toFixed(1)} / ${t.apparentWindMph.toFixed(1)} mph`;
    const zoneTag = `${t.windZone} ${Math.round(t.windowAngleDeg)}°`;
    const locPrefix = t.levelId === 'summit' ? 'Summit • ' : t.levelId === 'beach' ? 'Beach • ' : '';
    this.hudWindDesc.textContent = t.inGustTunnelName ? `${t.inGustTunnelName} • ${zoneTag}` : `${locPrefix}${zoneTag}`;
    this.hudWindArrow.style.transform = `rotate(${Math.round(t.windAzimuthDeg)}deg)`;

    const spec = LINE_SPECS[t.lineWeight];
    const pct = Math.min(100, Math.round(t.tensionRatio * 100));
    const kg = t.tensionN / 9.81;
    const effMax = Math.round(t.effectiveMaxTensionN);
    const wornTag = effMax < spec.maxTensionN - 2 ? ` (${effMax} N worn)` : ` (${spec.maxTensionN} N)`;
    this.hudLineLabel.textContent = `${spec.name}${wornTag}`;
    this.hudTensionVal.textContent = `${Math.round(t.tensionN)} N • ${kg.toFixed(1)} kg (${pct}%)`;
    this.hudTensionFill.style.width = `${pct}%`;
    this.hudLrTension.textContent = `L ${Math.round(t.leftTensionN)}N / R ${Math.round(t.rightTensionN)}N`;

    // Pilot Ground Stance & Live Speed (mph)
    if (t.pilotSpeedMph >= 0.4) {
      const sign =
        t.pilotMotionLabel === 'Power Sprint' || t.pilotMotionLabel === 'Gain Ground'
          ? '+'
          : t.pilotMotionLabel === 'Give Ground'
            ? '-'
            : '';
      const shortLbl =
        t.pilotMotionLabel === 'Power Sprint'
          ? 'Run Back!'
          : t.pilotMotionLabel === 'Gain Ground'
            ? 'Gain'
            : t.pilotMotionLabel === 'Give Ground'
              ? 'Give'
              : 'Step';
      this.hudPilotStance.textContent = `${shortLbl} ${sign}${t.pilotSpeedMph.toFixed(1)} mph`;
    } else {
      this.hudPilotStance.textContent = 'Planted';
    }
    this.hudPilotStance.className =
      t.pilotMotionLabel === 'Power Sprint' || t.pilotMotionLabel === 'Gain Ground'
        ? 'pilot-gain'
        : t.pilotMotionLabel === 'Give Ground'
          ? 'pilot-give'
          : '';

    this.hudPitch.textContent = `${Math.round(t.bridlePitchDeg)}° / ${Math.round(t.aoaDeg)}°`;
    this.hudLength.textContent =
      t.lineSnagged && t.snagSeverity === 'deep'
        ? `${t.snagFreeLengthM.toFixed(1)}m Free (Snag)`
        : t.slackAmount > 0.25
          ? `${t.lineLengthM}m (Slack)`
          : `${t.lineLengthM}m Fixed`;

    const absW = Math.abs(t.wrapCount);
    if (absW === 0) {
      this.hudWraps.textContent = '0';
      this.hudWraps.className = '';
    } else {
      const dir = t.wrapCount > 0 ? 'CW' : 'CCW';
      this.hudWraps.textContent = `${absW} ${dir}`;
      this.hudWraps.className = absW >= spec.maxSafeWraps - 1 ? 'wrap-danger' : absW >= 3 ? 'wrap-warn' : '';
    }

    // Line Health % (shows L/R if asymmetric, else single clean %)
    const lLinePct = Math.round(t.leftLineHealth * 100);
    const rLinePct = Math.round(t.rightLineHealth * 100);
    const minLinePct = Math.min(lLinePct, rLinePct);
    this.hudLineHealth.textContent = Math.abs(lLinePct - rLinePct) >= 4 ? `${lLinePct}/${rLinePct}%` : `${minLinePct}%`;
    this.hudLineHealth.className = minLinePct < 45 ? 'wrap-danger' : minLinePct < 75 ? 'wrap-warn' : '';

    // Kite Condition % (Sail + Carbon Spars)
    const condPct = Math.round(t.kiteCondition * 100);
    this.hudIntegrity.textContent = `${condPct}%`;
    this.hudIntegrity.className = condPct < 45 ? 'wrap-danger' : condPct < 75 ? 'wrap-warn' : '';

    // Contextual alerts with Drone [T] & Reset [R] access
    this.btnRescueInline.style.display = 'none';
    this.btnResetInline.style.display = 'none';

    if (t.kiteStatus === 'crashed') {
      this.hudAlert.className = 'alert-pill';
      this.hudAlertText.textContent = t.statusReason;
      this.btnRescueInline.style.display = 'inline-block';
      this.btnResetInline.style.display = 'inline-block';
      this.hudAlert.style.display = 'inline-flex';
    } else if (t.kiteStatus === 'tangled') {
      this.hudAlert.className = 'alert-pill';
      this.hudAlertText.textContent = t.statusReason || 'Tangled in Pine Branches!';
      this.btnRescueInline.style.display = 'inline-block';
      this.btnResetInline.style.display = 'inline-block';
      this.hudAlert.style.display = 'inline-flex';
    } else if (t.kiteStatus === 'rescuing') {
      this.hudAlert.className = 'alert-pill info';
      this.hudAlertText.textContent = t.statusReason;
      this.hudAlert.style.display = 'inline-flex';
    } else if (t.kiteStatus === 'landed') {
      this.hudAlert.className = 'alert-pill land';
      this.hudAlertText.textContent = t.statusReason;
      this.btnResetInline.style.display = t.statusReason.startsWith('Clean Launch Ready') ? 'none' : 'inline-block';
      this.hudAlert.style.display = 'inline-flex';
    } else if (t.lineSnagged) {
      const which =
        t.leftLineSnagged && t.rightLineSnagged
          ? 'Both Lines'
          : t.leftLineSnagged
            ? 'Left Line'
            : 'Right Line';
      const obs = t.snagObstacleLabel ?? 'Obstacle';
      if (t.snagSeverity === 'foliage') {
        this.hudAlert.className = 'alert-pill warn';
        this.hudAlertText.textContent = `${which} Clipping ${obs} — Pulling loose!`;
      } else {
        this.hudAlert.className = 'alert-pill';
        this.hudAlertText.textContent = `${which} Snagged on ${obs} (${t.snagFreeLengthM.toFixed(1)}m free) — Fly back to unwrap or [T] Drone`;
        this.btnRescueInline.style.display = 'inline-block';
      }
      this.hudAlert.style.display = 'inline-flex';
    } else if (t.tensionRatio > 0.85) {
      this.hudAlert.className = 'alert-pill';
      this.hudAlertText.textContent = 'HIGH TENSION! Give Ground or Steer to Window Edge!';
      this.hudAlert.style.display = 'inline-flex';
    } else if (absW >= spec.maxSafeWraps - 1) {
      const unwind =
        t.wrapCount > 0
          ? t.controlScheme === 'dualsense'
            ? 'Left (L-Stick ← / L2)'
            : t.controlScheme === 'symmetric'
              ? 'Left (S)'
              : t.controlScheme === 'mouse'
                ? 'Left (Mouse ←)'
                : 'Left (A)'
          : t.controlScheme === 'dualsense'
            ? 'Right (L-Stick → / R2)'
            : t.controlScheme === 'symmetric'
              ? 'Right (;)'
              : t.controlScheme === 'mouse'
                ? 'Right (Mouse →)'
                : 'Right (D)';
      this.hudAlert.className = 'alert-pill';
      this.hudAlertText.textContent = `Heavy Twist (${absW})! Spin ${unwind} to unwrap`;
      this.hudAlert.style.display = 'inline-flex';
    } else if (t.landingReady) {
      this.hudAlert.className = 'alert-pill land';
      this.hudAlertText.textContent = 'Clean Landing Envelope — Settle upright to touch down';
      this.hudAlert.style.display = 'inline-flex';
    } else if (t.turtleState === 'active') {
      this.hudAlert.className = 'alert-pill info';
      this.hudAlertText.textContent = t.statusReason;
      this.hudAlert.style.display = 'inline-flex';
    } else if (t.kiteStatus === 'stalled') {
      this.hudAlert.className = 'alert-pill warn';
      this.hudAlertText.textContent = t.statusReason;
      this.hudAlert.style.display = 'inline-flex';
    } else {
      this.hudAlert.style.display = 'none';
    }
  }
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}
