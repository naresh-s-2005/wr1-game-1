/**
 * Luthier Tachometer (G1140)
 * Complete 2D Governor-Driven Platformer
 * Architecture: Config, AudioManager, GameState, AssetLoader, InputHandler,
 * Player, TachometerRig, CoupledFlywheel, StringTensionHazard, WorkshopScene, GameEngine.
 */

'use strict';

// ============================================================================
// 1. CENTRALIZED GAME CONFIGURATION
// ============================================================================

const GAME_CONFIG = Object.freeze({
    title: 'Luthier Tachometer (G1140)',
    version: '1.0.0',
    canvas: {
        width: 1280,
        height: 720,
        aspectRatio: 16 / 9
    },
    loop: {
        maxDeltaTime: 0.05
    },
    governor: {
        minRPM: 0,
        maxRPM: 1140,
        idleRPM: 180,
        optimalZoneMin: 480,
        optimalZoneMax: 840,
        redlineGraceSeconds: 2.2
    },
    physics: {
        gravity: 1450,
        maxFallSpeed: 900,
        baseMoveSpeed: 310,
        acceleration: 2200,
        deceleration: 2600,
        baseJumpVelocity: -620
    },
    friction: {
        HIGH_FRICTION: {
            id: 'HIGH_FRICTION',
            label: 'HIGH FRICTION',
            accelMult: 1.15,
            decelMult: 1.65,
            decayMult: 1.35,
            tint: 'rgba(212, 163, 89, 0.06)'
        },
        ZERO_FRICTION: {
            id: 'ZERO_FRICTION',
            label: 'ZERO FRICTION',
            accelMult: 0.72,
            decelMult: 0.18,
            decayMult: 0.55,
            tint: 'rgba(110, 198, 255, 0.08)'
        }
    },
    assets: {
        backgrounds: {},
        sprites: {},
        images: {},
        audio: {},
        fonts: {}
    }
});

// ============================================================================
// 2. SEPARATE LEVEL CONFIGURATIONS (LEVEL 1 & LEVEL 2)
// ============================================================================

const LEVEL_CONFIGS = Object.freeze({
    1: {
        id: 1,
        name: 'The Tuning Bench',
        subtitle: 'Guided Starter Stage',
        objective: 'Keep coupled flywheels below redline for 30s across the workshop benches.',
        durationSeconds: 30,
        allowRoomSwitch: false,
        initialFriction: 'HIGH_FRICTION',
        theme: {
            skyTop: '#231913',
            skyBottom: '#3a281d',
            floorColor: '#5c3c24',
            accentColor: '#d4a359'
        },
        governor: {
            targetRPM: 620,
            decayRate: 38,
            driftRate: 22
        },
        bounds: {
            floorY: 600,
            leftWall: 40,
            rightWall: 1240
        },
        spawn: { x: 180, y: 600 },
        platforms: [
            { x: 150, y: 492, w: 360, h: 16, label: 'SOUNDBOARD BENCH' },
            { x: 710, y: 498, w: 370, h: 16, label: 'FRET BENCH' },
            { x: 470, y: 360, w: 340, h: 14, label: 'TACHOMETER RIG' }
        ],
        rigs: [
            { id: 'soundboard', label: 'SOUNDBOARD RIG', x: 470, y: 492, initialRPM: 420, redlineRPM: 920 },
            { id: 'fret', label: 'FRET RIG', x: 755, y: 498, initialRPM: 400, redlineRPM: 940 }
        ],
        hazards: []
    },
    2: {
        id: 2,
        name: 'The Split-Lane Workshop',
        subtitle: 'Dual-Target & Friction Challenge',
        objective: 'Govern dual split-lane rigs below redline for 40s while switching friction & avoiding string tension.',
        durationSeconds: 40,
        allowRoomSwitch: true,
        initialFriction: 'HIGH_FRICTION',
        theme: {
            skyTop: '#161b22',
            skyBottom: '#262f3b',
            floorColor: '#3d332c',
            accentColor: '#e08e45'
        },
        governor: {
            targetRPM: 720,
            decayRate: 54,
            driftRate: 46
        },
        bounds: {
            floorY: 600,
            leftWall: 40,
            rightWall: 1240
        },
        spawn: { x: 120, y: 600 },
        platforms: [
            { x: 110, y: 492, w: 340, h: 16, label: 'LOWER SOUNDBOARD' },
            { x: 790, y: 492, w: 360, h: 16, label: 'LOWER FRET BENCH' },
            { x: 260, y: 345, w: 280, h: 14, label: 'UPPER LANE A' },
            { x: 720, y: 345, w: 280, h: 14, label: 'UPPER LANE B' }
        ],
        rigs: [
            { id: 'soundboard', label: 'SOUNDBOARD RIG', x: 380, y: 345, initialRPM: 520, redlineRPM: 890 },
            { id: 'fret', label: 'FRET RIG', x: 860, y: 492, initialRPM: 540, redlineRPM: 910 }
        ],
        hazards: [
            { id: 'str1', x: 620, y: 450, w: 16, h: 150, cycle: 7.5, warnAt: 3.5, activeAt: 5.0 },
            { id: 'str2', x: 560, y: 210, w: 16, h: 135, cycle: 8.5, warnAt: 4.0, activeAt: 5.8 }
        ]
    }
});

// ============================================================================
// 3. AUDIO MANAGER (WEB AUDIO API)
// ============================================================================

class AudioManager {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.volume = 0.25;
        this._lastWarnTime = 0;
    }

    _ensureContext() {
        if (this.muted) return null;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                this.ctx = new AudioCtx();
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }

    playTone(freq, duration = 0.08, type = 'triangle', gainScale = 1) {
        const ctx = this._ensureContext();
        if (!ctx) return;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);

        gain.gain.setValueAtTime(this.volume * gainScale, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
    }

    playJump() { this.playTone(260, 0.09, 'sine', 0.7); }
    playLand() { this.playTone(120, 0.07, 'triangle', 0.6); }
    playSwitchRoom() { this.playTone(440, 0.12, 'sine', 0.8); }
    playVictory() {
        this.playTone(523.25, 0.15, 'triangle', 0.9);
        setTimeout(() => this.playTone(659.25, 0.22, 'triangle', 0.9), 120);
    }
    playFailure() {
        this.playTone(196, 0.22, 'sawtooth', 0.8);
        setTimeout(() => this.playTone(146.8, 0.3, 'sawtooth', 0.8), 160);
    }
    playRedlineWarning(now) {
        if (now - this._lastWarnTime > 0.45) {
            this._lastWarnTime = now;
            this.playTone(740, 0.08, 'square', 0.45);
        }
    }
}

// ============================================================================
// 4. GAME STATE MANAGEMENT
// ============================================================================

class GameState {
    constructor() {
        this.mode = 'LOADING'; // LOADING | MENU | INSTRUCTIONS | LEVEL_SELECT | PLAYING | PAUSED | VICTORY | FAILURE
        this.currentLevelId = 1;
        this.rpm = GAME_CONFIG.governor.idleRPM;
        this.elapsedTime = 0;
        this.levelTimer = 0;
        this.redlineTimer = 0;
        this.failureReason = '';
        this.frictionState = 'HIGH_FRICTION';
        this.frictionCooldown = 0;
        this.fps = 60;
        this.assetsLoaded = false;
    }

    get activeLevelConfig() {
        return LEVEL_CONFIGS[this.currentLevelId] || LEVEL_CONFIGS[1];
    }

    get activeFrictionConfig() {
        return GAME_CONFIG.friction[this.frictionState] || GAME_CONFIG.friction.HIGH_FRICTION;
    }

    setMode(nextMode) {
        this.mode = nextMode;
    }
}

// ============================================================================
// 5. ASSET LOADER & INPUT HANDLER
// ============================================================================

class AssetLoader {
    constructor(manifest) {
        this.manifest = manifest;
        this.images = new Map();
    }

    async loadAll() {
        const tasks = [];
        for (const [key, src] of Object.entries(this.manifest.backgrounds || {})) {
            tasks.push(this.loadImage(`bg:${key}`, src));
        }
        await Promise.all(tasks);
        return true;
    }

    loadImage(key, src) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => { this.images.set(key, img); resolve(img); };
            img.onerror = () => resolve(null);
            img.src = src;
        });
    }
}

class InputHandler {
    constructor() {
        this.keysDown = new Set();
        this.keysJustPressed = new Set();
        this.mouseDown = false;
        this.mouseJustPressed = false;
        this.mouseX = 0;
        this.mouseY = 0;

        this._onKeyDown = (e) => {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
                e.preventDefault();
            }
            if (!this.keysDown.has(e.code)) {
                this.keysJustPressed.add(e.code);
            }
            this.keysDown.add(e.code);
        };

        this._onKeyUp = (e) => {
            this.keysDown.delete(e.code);
        };

        this._onMouseDown = (e) => {
            this._updateMousePos(e);
            this.mouseDown = true;
            this.mouseJustPressed = true;
        };

        this._onMouseMove = (e) => {
            this._updateMousePos(e);
        };

        this._onMouseUp = () => {
            this.mouseDown = false;
        };

        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
        window.addEventListener('mousedown', this._onMouseDown);
        window.addEventListener('mousemove', this._onMouseMove);
        window.addEventListener('mouseup', this._onMouseUp);
    }

    _updateMousePos(e) {
        const canvas = document.getElementById('gameCanvas');
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        this.mouseX = ((e.clientX - rect.left) / rect.width) * GAME_CONFIG.canvas.width;
        this.mouseY = ((e.clientY - rect.top) / rect.height) * GAME_CONFIG.canvas.height;
    }

    isDown(code) { return this.keysDown.has(code); }
    wasJustPressed(code) { return this.keysJustPressed.has(code); }

    endFrame() {
        this.keysJustPressed.clear();
        this.mouseJustPressed = false;
    }

    destroy() {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
        window.removeEventListener('mousedown', this._onMouseDown);
        window.removeEventListener('mousemove', this._onMouseMove);
        window.removeEventListener('mouseup', this._onMouseUp);
    }
}

// ============================================================================
// 6. GAMEPLAY ENTITIES: PLAYER, TACHOMETER RIG, COUPLED FLYWHEEL, STRING HAZARD
// ============================================================================

class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 32;
        this.height = 52;
        this.vx = 0;
        this.vy = 0;
        this.grounded = true;
        this.facing = 1;
        this.landingFeedbackTimer = 0;
    }

    reset(x, y) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.grounded = true;
        this.facing = 1;
        this.landingFeedbackTimer = 0;
    }

    update(dt, input, platforms, bounds, frictionCfg, audio) {
        const {
            gravity, maxFallSpeed, baseMoveSpeed,
            acceleration, deceleration, baseJumpVelocity
        } = GAME_CONFIG.physics;

        const moveLeft = input.isDown('ArrowLeft') || input.isDown('KeyA');
        const moveRight = input.isDown('ArrowRight') || input.isDown('KeyD');
        const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

        if (dir !== 0) {
            this.facing = dir;
            this.vx += dir * acceleration * frictionCfg.accelMult * dt;
            if (Math.abs(this.vx) > baseMoveSpeed) {
                this.vx = dir * baseMoveSpeed;
            }
        } else {
            const decelStep = deceleration * frictionCfg.decelMult * dt;
            if (Math.abs(this.vx) <= decelStep) {
                this.vx = 0;
            } else {
                this.vx -= Math.sign(this.vx) * decelStep;
            }
        }

        const jumpPressed =
            input.wasJustPressed('Space') ||
            input.wasJustPressed('ArrowUp') ||
            input.wasJustPressed('KeyW');

        if (jumpPressed && this.grounded) {
            this.vy = baseJumpVelocity;
            this.grounded = false;
            audio.playJump();
        }

        this.vy = Math.min(maxFallSpeed, this.vy + gravity * dt);

        this.x += this.vx * dt;
        if (this.x < bounds.leftWall) {
            this.x = bounds.leftWall;
            this.vx = 0;
        } else if (this.x + this.width > bounds.rightWall) {
            this.x = bounds.rightWall - this.width;
            this.vx = 0;
        }

        const prevY = this.y;
        const wasGrounded = this.grounded;
        this.y += this.vy * dt;
        this.grounded = false;

        if (this.vy >= 0) {
            for (const plat of platforms) {
                const overlapsX = this.x + this.width > plat.x && this.x < plat.x + plat.w;
                if (overlapsX && prevY <= plat.y && this.y >= plat.y) {
                    this.y = plat.y;
                    this.vy = 0;
                    this.grounded = true;
                    break;
                }
            }
        }

        if (this.y >= bounds.floorY) {
            this.y = bounds.floorY;
            this.vy = 0;
            this.grounded = true;
        }

        if (!wasGrounded && this.grounded) {
            this.landingFeedbackTimer = 0.14;
            audio.playLand();
        }
        if (this.landingFeedbackTimer > 0) {
            this.landingFeedbackTimer = Math.max(0, this.landingFeedbackTimer - dt);
        }
    }

    render(ctx, accentColor) {
        ctx.save();
        ctx.fillStyle = this.grounded ? '#f2dfc4' : '#ffe9b8';
        ctx.fillRect(this.x, this.y - this.height, this.width, this.height);

        ctx.fillStyle = '#7a4424';
        ctx.fillRect(this.x + 4, this.y - this.height + 16, this.width - 8, this.height - 20);
        ctx.fillStyle = accentColor;
        ctx.fillRect(this.x + 10, this.y - this.height + 22, 12, 8);

        ctx.fillStyle = '#140e0a';
        const eyeX = this.facing > 0 ? this.x + 20 : this.x + 6;
        ctx.fillRect(eyeX, this.y - this.height + 6, 6, 5);

        if (this.landingFeedbackTimer > 0) {
            ctx.strokeStyle = accentColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(this.x - 6, this.y);
            ctx.lineTo(this.x + this.width + 6, this.y);
            ctx.stroke();
        }

        ctx.strokeStyle = '#140e0a';
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x, this.y - this.height, this.width, this.height);
        ctx.restore();
    }
}

class TachometerRig {
    constructor({ id, label, x, y, initialRPM, redlineRPM }) {
        this.id = id;
        this.label = label;
        this.x = x;
        this.y = y;
        this.rpm = initialRPM;
        this.redlineRPM = redlineRPM;
        this.isNearby = false;
        this.isSelected = false;
        this.isStabilized = false;
    }

    getStateLabel() {
        if (this.rpm >= this.redlineRPM) return 'REDLINE';
        if (this.rpm >= this.redlineRPM - 90) return 'WARNING';
        if (this.isStabilized) return 'STABILIZED';
        return 'MANUAL';
    }

    containsPoint(px, py) {
        return Math.hypot(px - this.x, py - (this.y - 34)) <= 34;
    }

    update(dt, input, governorConfig, frictionCfg) {
        // Natural upward tension drift simulates acoustic string/shaft load
        const drift = governorConfig.driftRate * (this.isStabilized ? 0.25 : 1.0);

        if (this.isSelected) {
            if (input.wasJustPressed('KeyR')) {
                this.isStabilized = !this.isStabilized;
            }
            const up = input.isDown('KeyE') || input.isDown('Equal');
            const down = input.isDown('KeyQ') || input.isDown('Minus');

            if (up) {
                this.isStabilized = false;
                this.rpm += 280 * dt;
            } else if (down) {
                this.isStabilized = false;
                this.rpm -= 310 * dt;
            } else if (this.isStabilized) {
                const diff = governorConfig.targetRPM - this.rpm;
                this.rpm += diff * Math.min(1, 3.0 * dt);
            } else {
                this.rpm += (drift - governorConfig.decayRate * 0.35 * frictionCfg.decayMult) * dt;
            }
        } else if (this.isStabilized) {
            const diff = governorConfig.targetRPM - this.rpm;
            this.rpm += diff * Math.min(1, 1.8 * dt);
        } else {
            this.rpm += (drift - governorConfig.decayRate * 0.2 * frictionCfg.decayMult) * dt;
        }

        this.rpm = Math.max(GAME_CONFIG.governor.idleRPM, Math.min(GAME_CONFIG.governor.maxRPM, this.rpm));
    }

    render(ctx, accentColor) {
        const cx = this.x;
        const cy = this.y - 34;
        const r = 26;
        const stateLabel = this.getStateLabel();
        const isRedline = stateLabel === 'REDLINE';
        const isWarn = stateLabel === 'WARNING';

        ctx.save();
        ctx.fillStyle = '#3a342e';
        ctx.fillRect(cx - 10, this.y - 12, 20, 12);

        if (this.isSelected || this.isNearby) {
            ctx.strokeStyle = this.isSelected ? '#ffe082' : accentColor;
            ctx.lineWidth = this.isSelected ? 3 : 1.5;
            ctx.beginPath();
            ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.fillStyle = '#17120e';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isRedline ? '#ff4d4d' : isWarn ? '#ffb74d' : accentColor;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        const redStart = (-Math.PI * 0.75) + (this.redlineRPM / GAME_CONFIG.governor.maxRPM) * (Math.PI * 1.5);
        ctx.strokeStyle = '#e53935';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 5, redStart, Math.PI * 0.75);
        ctx.stroke();

        const ratio = this.rpm / GAME_CONFIG.governor.maxRPM;
        const angle = (-Math.PI * 0.75) + ratio * (Math.PI * 1.5);
        ctx.strokeStyle = isRedline ? '#ff5252' : '#ff9e5e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(angle) * (r - 6), cy + Math.sin(angle) * (r - 6));
        ctx.stroke();

        ctx.fillStyle = isRedline ? '#ff6b6b' : '#f5e9d8';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(this.rpm)}`, cx, cy + 16);

        if (this.isNearby && !this.isSelected) {
            ctx.fillStyle = 'rgba(245, 233, 216, 0.9)';
            ctx.font = '10px monospace';
            ctx.fillText('[F / CLICK]', cx, cy - r - 10);
        } else if (this.isSelected) {
            ctx.fillStyle = this.isStabilized ? '#80e27e' : '#ffe082';
            ctx.font = 'bold 10px monospace';
            ctx.fillText(`[E/Q/R] ${stateLabel}`, cx, cy - r - 10);
        }
        ctx.restore();
    }
}

class CoupledFlywheel {
    constructor({ x, y, radius, ratio, redlineRPM }) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.ratio = ratio;
        this.redlineRPM = redlineRPM;
        this.rpm = 0;
        this.angle = 0;
    }

    update(dt, sourceRPM) {
        this.rpm = Math.min(GAME_CONFIG.governor.maxRPM, sourceRPM * this.ratio);
        const angularSpeed = (this.rpm / GAME_CONFIG.governor.maxRPM) * Math.PI * 6;
        this.angle = (this.angle + angularSpeed * dt) % (Math.PI * 2);
    }

    isRedline() { return this.rpm >= this.redlineRPM; }
    isWarning() { return this.rpm >= this.redlineRPM - 90 && !this.isRedline(); }

    render(ctx, accentColor) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        ctx.strokeStyle = this.isRedline() ? '#e53935' : this.isWarning() ? '#ffb74d' : '#5a534c';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius - 3, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#47403a';
        ctx.lineWidth = 4;
        for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * (this.radius - 4), Math.sin(a) * (this.radius - 4));
            ctx.stroke();
        }

        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

class StringTensionHazard {
    constructor({ id, x, y, w, h, cycle, warnAt, activeAt }) {
        this.id = id;
        this.x = x;
        this.y = y;
        this.w = w;
        this.h = h;
        this.cycle = cycle;
        this.warnAt = warnAt;
        this.activeAt = activeAt;
        this.timer = 0;
        this.state = 'INACTIVE'; // INACTIVE | WARNING | ACTIVE
    }

    update(dt) {
        this.timer = (this.timer + dt) % this.cycle;
        if (this.timer >= this.activeAt) {
            this.state = 'ACTIVE';
        } else if (this.timer >= this.warnAt) {
            this.state = 'WARNING';
        } else {
            this.state = 'INACTIVE';
        }
    }

    collidesWith(player) {
        if (this.state !== 'ACTIVE') return false;
        const px = player.x;
        const py = player.y - player.height;
        return (
            px < this.x + this.w &&
            px + player.width > this.x &&
            py < this.y + this.h &&
            player.y > this.y
        );
    }

    render(ctx, elapsedTime) {
        if (this.state === 'INACTIVE') return;
        ctx.save();
        if (this.state === 'WARNING') {
            const pulse = 0.35 + 0.35 * Math.sin(elapsedTime * 14);
            ctx.strokeStyle = `rgba(255, 183, 77, ${pulse})`;
            ctx.lineWidth = 3;
            ctx.setLineDash([6, 6]);
            ctx.strokeRect(this.x, this.y, this.w, this.h);
        } else {
            ctx.fillStyle = 'rgba(229, 57, 53, 0.28)';
            ctx.fillRect(this.x, this.y, this.w, this.h);
            ctx.strokeStyle = '#ff5252';
            ctx.lineWidth = 2;
            const vib = Math.sin(elapsedTime * 45) * 3;
            ctx.beginPath();
            ctx.moveTo(this.x + this.w * 0.5, this.y);
            ctx.lineTo(this.x + this.w * 0.5 + vib, this.y + this.h * 0.5);
            ctx.lineTo(this.x + this.w * 0.5, this.y + this.h);
            ctx.stroke();
        }
        ctx.restore();
    }
}

// ============================================================================
// 7. ACOUSTIC WORKSHOP SCENE
// ============================================================================

class WorkshopScene {
    constructor() {
        this.dustMotes = this._createDustMotes(24);
        this.player = new Player(180, 600);
        this.platforms = [];
        this.rigs = [];
        this.flywheels = [];
        this.hazards = [];
    }

    loadLevel(levelCfg) {
        this.player.reset(levelCfg.spawn.x, levelCfg.spawn.y);
        this.platforms = levelCfg.platforms.map((p) => ({ ...p }));
        this.rigs = levelCfg.rigs.map((r) => new TachometerRig(r));
        this.flywheels = [
            new CoupledFlywheel({ x: 510, y: 97, radius: 36, ratio: 1.0, redlineRPM: 920 }),
            new CoupledFlywheel({ x: 770, y: 97, radius: 26, ratio: 1.15, redlineRPM: 980 })
        ];
        this.hazards = levelCfg.hazards.map((h) => new StringTensionHazard(h));
    }

    _createDustMotes(count) {
        const motes = [];
        for (let i = 0; i < count; i++) {
            motes.push({
                x: Math.random() * GAME_CONFIG.canvas.width,
                y: Math.random() * 580,
                radius: 1 + Math.random() * 2,
                speedY: -5 - Math.random() * 9,
                driftX: (Math.random() - 0.5) * 10,
                alpha: 0.14 + Math.random() * 0.34
            });
        }
        return motes;
    }

    update(dt, state, input, audio) {
        const level = state.activeLevelConfig;
        const frictionCfg = state.activeFrictionConfig;

        // Room friction switching (Level 2)
        if (state.frictionCooldown > 0) {
            state.frictionCooldown = Math.max(0, state.frictionCooldown - dt);
        }
        if (level.allowRoomSwitch && state.frictionCooldown <= 0 && (input.wasJustPressed('Tab') || input.wasJustPressed('KeyC'))) {
            state.frictionState = state.frictionState === 'HIGH_FRICTION' ? 'ZERO_FRICTION' : 'HIGH_FRICTION';
            state.frictionCooldown = 1.2;
            audio.playSwitchRoom();
        }

        // Player movement & platform collision
        this.player.update(dt, input, this.platforms, level.bounds, frictionCfg, audio);

        // Rig proximity, selection, & governing
        const playerCenterX = this.player.x + this.player.width * 0.5;
        for (const rig of this.rigs) {
            rig.isNearby = Math.abs(playerCenterX - rig.x) <= 95 && Math.abs(this.player.y - rig.y) <= 90;
            if (input.mouseJustPressed && rig.containsPoint(input.mouseX, input.mouseY)) {
                this.rigs.forEach((r) => { r.isSelected = false; });
                rig.isSelected = true;
            } else if (rig.isNearby && input.wasJustPressed('KeyF')) {
                const next = !rig.isSelected;
                this.rigs.forEach((r) => { r.isSelected = false; });
                rig.isSelected = next;
            }
            rig.update(dt, input, level.governor, frictionCfg);
        }

        // Coupled flywheels
        this.flywheels[0].update(dt, this.rigs[0].rpm);
        this.flywheels[1].update(dt, (this.rigs[0].rpm + this.rigs[1].rpm) * 0.5);
        state.rpm = (this.flywheels[0].rpm + this.flywheels[1].rpm) * 0.5;

        // Redline safety check
        const anyRedline = this.rigs.some((r) => r.rpm >= r.redlineRPM) || this.flywheels.some((f) => f.isRedline());
        const anyWarn = this.rigs.some((r) => r.getStateLabel() === 'WARNING') || this.flywheels.some((f) => f.isWarning());

        if (anyRedline) {
            state.redlineTimer += dt;
            audio.playRedlineWarning(state.elapsedTime);
            if (state.redlineTimer >= GAME_CONFIG.governor.redlineGraceSeconds) {
                state.failureReason = 'FLYWHEEL / SHAFT REDLINE EXCEEDED';
                state.setMode('FAILURE');
                audio.playFailure();
                return;
            }
        } else {
            if (anyWarn) audio.playRedlineWarning(state.elapsedTime);
            state.redlineTimer = Math.max(0, state.redlineTimer - dt * 1.5);
        }

        // Dissonant string tension hazards
        for (const hazard of this.hazards) {
            hazard.update(dt);
            if (hazard.collidesWith(this.player)) {
                state.failureReason = 'STRUCK DISSONANT STRING TENSION';
                state.setMode('FAILURE');
                audio.playFailure();
                return;
            }
        }

        // Level completion timer
        state.levelTimer += dt;
        if (state.levelTimer >= level.durationSeconds) {
            state.setMode('VICTORY');
            audio.playVictory();
        }

        // Dust motes
        for (const mote of this.dustMotes) {
            mote.y += mote.speedY * dt;
            mote.x += mote.driftX * dt;
            if (mote.y < 0) {
                mote.y = 580;
                mote.x = Math.random() * GAME_CONFIG.canvas.width;
            }
        }
    }

    render(ctx, state) {
        const { width, height } = GAME_CONFIG.canvas;
        const level = state.activeLevelConfig;
        const { theme, bounds } = level;

        this._drawWorkshopWalls(ctx, width, height, bounds.floorY, theme);
        this._drawMechanicalDrive(ctx, theme.accentColor);
        this._drawToolRack(ctx, 110, 210, theme.accentColor);
        this._drawHangingGuitar(ctx, 330, 175, theme.accentColor);
        this._drawHangingGuitar(ctx, 940, 175, theme.accentColor);

        ctx.fillStyle = theme.floorColor;
        ctx.fillRect(0, bounds.floorY, width, height - bounds.floorY);
        ctx.fillStyle = theme.accentColor;
        ctx.fillRect(0, bounds.floorY, width, 4);

        for (const plat of this.platforms) {
            ctx.fillStyle = '#3b2618';
            ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
            ctx.fillStyle = theme.accentColor;
            ctx.fillRect(plat.x, plat.y, plat.w, 3);
        }

        for (const rig of this.rigs) rig.render(ctx, theme.accentColor);
        for (const hazard of this.hazards) hazard.render(ctx, state.elapsedTime);
        this.player.render(ctx, theme.accentColor);

        // Room friction tint
        ctx.fillStyle = state.activeFrictionConfig.tint;
        ctx.fillRect(0, 0, width, height);

        for (const mote of this.dustMotes) {
            ctx.fillStyle = `rgba(255, 228, 180, ${mote.alpha})`;
            ctx.beginPath();
            ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
            ctx.fill();
        }

        this._drawTachometerDial(ctx, 1140, 118, 72, state.rpm, theme.accentColor);
        this._drawHUD(ctx, state, level);
    }

    _drawWorkshopWalls(ctx, width, height, floorY, theme) {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
        bgGrad.addColorStop(0, theme.skyTop);
        bgGrad.addColorStop(1, theme.skyBottom);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);

        ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
        ctx.lineWidth = 2;
        for (let x = 80; x < width; x += 80) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, floorY);
            ctx.stroke();
        }
    }

    _drawMechanicalDrive(ctx, accentColor) {
        ctx.fillStyle = '#3c3a38';
        ctx.fillRect(430, 92, 420, 10);
        ctx.fillStyle = '#6c665f';
        ctx.fillRect(430, 94, 420, 3);
        for (const fw of this.flywheels) fw.render(ctx, accentColor);
    }

    _drawToolRack(ctx, x, y, accentColor) {
        ctx.fillStyle = '#3b2618';
        ctx.fillRect(x, y, 145, 12);
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, 145, 12);
    }

    _drawHangingGuitar(ctx, x, y, accentColor) {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = 'rgba(20, 13, 9, 0.55)';
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.5;
        ctx.fillRect(-5, -70, 10, 75);
        ctx.beginPath(); ctx.arc(0, 20, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 56, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
    }

    _drawTachometerDial(ctx, cx, cy, radius, rpm, accentColor) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = 'rgba(18, 14, 11, 0.88)';
        ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = accentColor; ctx.lineWidth = 3; ctx.stroke();

        const ratio = rpm / GAME_CONFIG.governor.maxRPM;
        const angle = (-Math.PI * 0.75) + ratio * (Math.PI * 1.5);
        ctx.strokeStyle = '#ff6b4a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(angle) * (radius - 14), Math.sin(angle) * (radius - 14));
        ctx.stroke();

        ctx.fillStyle = '#f5e9d8';
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(rpm)} RPM`, 0, radius - 16);
        ctx.restore();
    }

    _drawHUD(ctx, state, level) {
        ctx.save();
        ctx.fillStyle = '#f5e9d8';
        ctx.font = 'bold 24px Georgia, serif';
        ctx.fillText(`${GAME_CONFIG.title} — L${level.id}: ${level.name}`, 36, 42);

        const timeLeft = Math.max(0, level.durationSeconds - state.levelTimer).toFixed(1);
        ctx.fillStyle = level.theme.accentColor;
        ctx.font = 'bold 15px monospace';
        ctx.fillText(`TIME LEFT: ${timeLeft}s  |  ROOM: ${state.activeFrictionConfig.label}${level.allowRoomSwitch ? ' [TAB/C]' : ''}`, 36, 68);

        const selectedRig = this.rigs.find((r) => r.isSelected);
        const rigStatus = selectedRig
            ? `${selectedRig.label}: ${Math.round(selectedRig.rpm)} RPM (${selectedRig.getStateLabel()})`
            : 'NO RIG SELECTED — [F] OR CLICK A RIG';

        ctx.fillStyle = 'rgba(245, 233, 216, 0.92)';
        ctx.font = '14px monospace';
        ctx.fillText(`${rigStatus}  |  [P] PAUSE  [M] MUTE`, 36, 688);
        ctx.restore();
    }
}

// ============================================================================
// 8. GAME ENGINE & OVERLAYS (MENU, INSTRUCTIONS, LEVEL SELECT, PAUSE, WIN/LOSE)
// ============================================================================

class GameEngine {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.state = new GameState();
        this.input = new InputHandler();
        this.audio = new AudioManager();
        this.assets = new AssetLoader(GAME_CONFIG.assets);
        this.scene = new WorkshopScene();
        this._rafId = null;
        this._lastTimestamp = 0;
    }

    async init() {
        this.canvas.width = GAME_CONFIG.canvas.width;
        this.canvas.height = GAME_CONFIG.canvas.height;
        await this.assets.loadAll();
        this.state.assetsLoaded = true;
        this.scene.loadLevel(this.state.activeLevelConfig);
        this.state.setMode('MENU');
        this._lastTimestamp = performance.now();
        this._rafId = requestAnimationFrame((ts) => this.loop(ts));
    }

    startLevel(levelId) {
        this.state.currentLevelId = levelId;
        this.state.levelTimer = 0;
        this.state.redlineTimer = 0;
        this.state.failureReason = '';
        this.state.frictionState = LEVEL_CONFIGS[levelId].initialFriction;
        this.state.frictionCooldown = 0;
        this.scene.loadLevel(this.state.activeLevelConfig);
        this.state.setMode('PLAYING');
    }

    loop(timestamp) {
        const rawDt = (timestamp - this._lastTimestamp) / 1000;
        this._lastTimestamp = timestamp;
        const dt = Math.min(Math.max(rawDt, 0), GAME_CONFIG.loop.maxDeltaTime);
        if (rawDt > 0) this.state.fps = 1 / rawDt;

        this.update(dt);
        this.render();
        this.input.endFrame();
        this._rafId = requestAnimationFrame((ts) => this.loop(ts));
    }

    update(dt) {
        this.state.elapsedTime += dt;
        if (this.input.wasJustPressed('KeyM')) this.audio.toggleMute();

        switch (this.state.mode) {
            case 'MENU':
                if (this.input.wasJustPressed('Enter') || this.input.wasJustPressed('Space')) this.startLevel(1);
                if (this.input.wasJustPressed('KeyI')) this.state.setMode('INSTRUCTIONS');
                if (this.input.wasJustPressed('KeyL')) this.state.setMode('LEVEL_SELECT');
                break;
            case 'INSTRUCTIONS':
                if (this.input.wasJustPressed('Escape') || this.input.wasJustPressed('Enter')) this.state.setMode('MENU');
                break;
            case 'LEVEL_SELECT':
                if (this.input.wasJustPressed('Digit1')) this.startLevel(1);
                if (this.input.wasJustPressed('Digit2')) this.startLevel(2);
                if (this.input.wasJustPressed('Escape')) this.state.setMode('MENU');
                break;
            case 'PLAYING':
                if (this.input.wasJustPressed('KeyP') || this.input.wasJustPressed('Escape')) {
                    this.state.setMode('PAUSED');
                } else {
                    this.scene.update(dt, this.state, this.input, this.audio);
                }
                break;
            case 'PAUSED':
                if (this.input.wasJustPressed('KeyP') || this.input.wasJustPressed('Escape')) this.state.setMode('PLAYING');
                if (this.input.wasJustPressed('KeyR')) this.startLevel(this.state.currentLevelId);
                break;
            case 'VICTORY':
                if (this.input.wasJustPressed('Enter')) {
                    const next = this.state.currentLevelId === 1 ? 2 : 1;
                    this.startLevel(next);
                }
                if (this.input.wasJustPressed('KeyR')) this.startLevel(this.state.currentLevelId);
                break;
            case 'FAILURE':
                if (this.input.wasJustPressed('KeyR') || this.input.wasJustPressed('Enter')) {
                    this.startLevel(this.state.currentLevelId);
                }
                break;
        }
    }

    render() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.scene.render(ctx, this.state);

        if (this.state.mode !== 'PLAYING') {
            this._renderOverlay(ctx, this.state.mode);
        }
    }

    _renderOverlay(ctx, mode) {
        const { width, height } = GAME_CONFIG.canvas;
        ctx.save();
        ctx.fillStyle = 'rgba(12, 9, 7, 0.82)';
        ctx.fillRect(0, 0, width, height);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f5e9d8';

        if (mode === 'MENU') {
            ctx.font = 'bold 42px Georgia, serif';
            ctx.fillText(GAME_CONFIG.title, width / 2, 240);
            ctx.font = '18px monospace';
            ctx.fillStyle = '#d4a359';
            ctx.fillText('[ENTER] START LEVEL 1   |   [L] LEVEL SELECT   |   [I] INSTRUCTIONS', width / 2, 320);
        } else if (mode === 'INSTRUCTIONS') {
            ctx.font = 'bold 32px Georgia, serif';
            ctx.fillText('WORKSHOP INSTRUCTIONS', width / 2, 200);
            ctx.font = '16px monospace';
            ctx.fillText('MOVE: A/D or ARROWS   |   JUMP: W / UP / SPACE', width / 2, 270);
            ctx.fillText('SELECT RIG: F or CLICK   |   GOVERN: E (+) / Q (-) / R (STABILIZE)', width / 2, 310);
            ctx.fillText('LEVEL 2 FRICTION SWITCH: TAB or C   |   MUTE: M   |   PAUSE: P', width / 2, 350);
            ctx.fillStyle = '#d4a359';
            ctx.fillText('[ENTER / ESC] BACK TO MENU', width / 2, 430);
        } else if (mode === 'LEVEL_SELECT') {
            ctx.font = 'bold 34px Georgia, serif';
            ctx.fillText('SELECT WORKSHOP STAGE', width / 2, 220);
            ctx.font = '18px monospace';
            ctx.fillText('[1] LEVEL 1: THE TUNING BENCH (GUIDED STARTER)', width / 2, 300);
            ctx.fillText('[2] LEVEL 2: THE SPLIT-LANE WORKSHOP (DUAL-TARGET)', width / 2, 350);
            ctx.fillStyle = '#d4a359';
            ctx.fillText('[ESC] BACK', width / 2, 430);
        } else if (mode === 'PAUSED') {
            ctx.font = 'bold 40px Georgia, serif';
            ctx.fillText('WORKSHOP PAUSED', width / 2, 310);
            ctx.font = '18px monospace';
            ctx.fillText('[P / ESC] RESUME   |   [R] RESTART LEVEL', width / 2, 370);
        } else if (mode === 'VICTORY') {
            ctx.fillStyle = '#80e27e';
            ctx.font = 'bold 40px Georgia, serif';
            ctx.fillText('STAGE COMPLETE!', width / 2, 300);
            ctx.fillStyle = '#f5e9d8';
            ctx.font = '18px monospace';
            ctx.fillText('[ENTER] NEXT STAGE   |   [R] REPLAY', width / 2, 360);
        } else if (mode === 'FAILURE') {
            ctx.fillStyle = '#ff6b6b';
            ctx.font = 'bold 40px Georgia, serif';
            ctx.fillText('WORKSHOP FAILURE', width / 2, 290);
            ctx.fillStyle = '#f5e9d8';
            ctx.font = '18px monospace';
            ctx.fillText(this.state.failureReason || 'REDLINE EXCEEDED', width / 2, 340);
            ctx.fillStyle = '#d4a359';
            ctx.fillText('[R / ENTER] INSTANT RESTART', width / 2, 395);
        }
        ctx.restore();
    }
}

window.addEventListener('DOMContentLoaded', () => {
    const engine = new GameEngine('gameCanvas');
    engine.init();
});
