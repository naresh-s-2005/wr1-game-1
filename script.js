/**
 * Luthier Tachometer (G1140)
 * Foundation Architecture: Configuration, State, AssetLoader, InputHandler,
 * Level Configurations (Level 1 & Level 2), WorkshopScene, and GameEngine.
 */

'use strict';

// ============================================================================
// 1. CENTRALIZED GAME CONFIGURATION
// ============================================================================

const GAME_CONFIG = Object.freeze({
    title: 'Luthier Tachometer (G1140)',
    version: '0.1.0-foundation',
    canvas: {
        width: 1280,
        height: 720,
        aspectRatio: 16 / 9
    },
    loop: {
        maxDeltaTime: 0.05 // Cap delta-time at 50ms to prevent physics spikes
    },
    governor: {
        minRPM: 0,
        maxRPM: 1140,
        idleRPM: 180,
        optimalZoneMin: 480,
        optimalZoneMax: 840
    },
    physics: {
        gravity: 1450,
        baseMoveSpeed: 280,
        baseJumpVelocity: -560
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
    level1: {
        id: 1,
        name: 'Acoustic Workshop',
        subtitle: 'Cedar & Spruce Bench',
        theme: {
            skyTop: '#231913',
            skyBottom: '#3a281d',
            floorColor: '#5c3c24',
            accentColor: '#d4a359',
            ambientLight: 'rgba(255, 196, 120, 0.08)'
        },
        governor: {
            targetRPM: 600,
            decayRate: 45,
            sensitivity: 1.0
        },
        bounds: {
            floorY: 600,
            leftWall: 40,
            rightWall: 1240
        },
        spawn: {
            x: 160,
            y: 520
        }
    },
    level2: {
        id: 2,
        name: 'Resonance Foundry',
        subtitle: 'Brass & Varnish Hall',
        theme: {
            skyTop: '#161b22',
            skyBottom: '#262f3b',
            floorColor: '#3d332c',
            accentColor: '#e08e45',
            ambientLight: 'rgba(140, 195, 255, 0.07)'
        },
        governor: {
            targetRPM: 840,
            decayRate: 65,
            sensitivity: 1.25
        },
        bounds: {
            floorY: 600,
            leftWall: 40,
            rightWall: 1240
        },
        spawn: {
            x: 140,
            y: 520
        }
    }
});

// ============================================================================
// 3. CUSTOM GAME-STATE VARIABLES
// ============================================================================

class GameState {
    constructor() {
        this.mode = 'LOADING'; // 'LOADING' | 'WORKSHOP_READY' | 'PAUSED'
        this.currentLevelId = 1;
        this.rpm = GAME_CONFIG.governor.idleRPM;
        this.elapsedTime = 0;
        this.fps = 60;
        this.assetsLoaded = false;
    }

    get activeLevelConfig() {
        return this.currentLevelId === 2 ? LEVEL_CONFIGS.level2 : LEVEL_CONFIGS.level1;
    }

    setLevel(levelId) {
        if (levelId === 1 || levelId === 2) {
            this.currentLevelId = levelId;
        }
    }
}

// ============================================================================
// 4. ASSET LOADER
// ============================================================================

class AssetLoader {
    constructor(manifest) {
        this.manifest = manifest;
        this.images = new Map();
        this.audio = new Map();
        this.fonts = new Map();
    }

    async loadAll() {
        const tasks = [];

        for (const [key, src] of Object.entries(this.manifest.backgrounds || {})) {
            tasks.push(this.loadImage(`bg:${key}`, src));
        }
        for (const [key, src] of Object.entries(this.manifest.sprites || {})) {
            tasks.push(this.loadImage(`sprite:${key}`, src));
        }
        for (const [key, src] of Object.entries(this.manifest.images || {})) {
            tasks.push(this.loadImage(`img:${key}`, src));
        }
        for (const [key, src] of Object.entries(this.manifest.audio || {})) {
            tasks.push(this.loadAudio(key, src));
        }

        await Promise.all(tasks);
        return true;
    }

    loadImage(key, src) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                this.images.set(key, img);
                resolve(img);
            };
            img.onerror = () => {
                resolve(null);
            };
            img.src = src;
        });
    }

    loadAudio(key, src) {
        return new Promise((resolve) => {
            const audio = new Audio();
            audio.oncanplaythrough = () => {
                this.audio.set(key, audio);
                resolve(audio);
            };
            audio.onerror = () => {
                resolve(null);
            };
            audio.src = src;
        });
    }
}

// ============================================================================
// 5. INPUT HANDLER
// ============================================================================

class InputHandler {
    constructor() {
        this.keysDown = new Set();
        this.keysJustPressed = new Set();

        this._onKeyDown = (e) => {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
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

        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
    }

    isDown(code) {
        return this.keysDown.has(code);
    }

    wasJustPressed(code) {
        return this.keysJustPressed.has(code);
    }

    endFrame() {
        this.keysJustPressed.clear();
    }

    destroy() {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
    }
}

// ============================================================================
// 6. ACOUSTIC WORKSHOP SCENE
// ============================================================================

class WorkshopScene {
    constructor() {
        this.dustMotes = this._createDustMotes(28);
    }

    _createDustMotes(count) {
        const motes = [];
        for (let i = 0; i < count; i++) {
            motes.push({
                x: Math.random() * GAME_CONFIG.canvas.width,
                y: Math.random() * 580,
                radius: 1 + Math.random() * 2,
                speedY: -6 - Math.random() * 10,
                driftX: (Math.random() - 0.5) * 12,
                alpha: 0.15 + Math.random() * 0.35
            });
        }
        return motes;
    }

    update(dt, state, input) {
        // Gentle idle oscillation on the tachometer needle
        const target = state.activeLevelConfig.governor.targetRPM * 0.35;
        const wave = Math.sin(state.elapsedTime * 1.8) * 28;
        state.rpm = Math.max(
            GAME_CONFIG.governor.minRPM,
            Math.min(GAME_CONFIG.governor.maxRPM, target + wave)
        );

        // Allow switching between Level 1 & Level 2 config previews
        if (input.wasJustPressed('Digit1')) {
            state.setLevel(1);
        } else if (input.wasJustPressed('Digit2')) {
            state.setLevel(2);
        }

        // Update floating workshop dust motes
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

        // 1. Background gradient
        const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
        bgGrad.addColorStop(0, theme.skyTop);
        bgGrad.addColorStop(1, theme.skyBottom);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);

        // 2. Subtle timber wall planks
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.lineWidth = 2;
        for (let x = 80; x < width; x += 80) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, bounds.floorY);
            ctx.stroke();
        }

        // 3. Hanging acoustic guitar silhouettes on the workshop wall
        this._drawHangingGuitar(ctx, 260, 170, theme.accentColor);
        this._drawHangingGuitar(ctx, 420, 185, theme.accentColor);
        this._drawHangingGuitar(ctx, 980, 175, theme.accentColor);

        // 4. Warm overhead workshop lamp glow
        const lampGrad = ctx.createRadialGradient(width * 0.5, 90, 20, width * 0.5, 220, 480);
        lampGrad.addColorStop(0, 'rgba(255, 214, 145, 0.22)');
        lampGrad.addColorStop(1, 'rgba(255, 214, 145, 0)');
        ctx.fillStyle = lampGrad;
        ctx.fillRect(0, 0, width, bounds.floorY);

        // 5. Floating dust motes
        for (const mote of this.dustMotes) {
            ctx.fillStyle = `rgba(255, 228, 180, ${mote.alpha})`;
            ctx.beginPath();
            ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
            ctx.fill();
        }

        // 6. Luthier workbench & floor
        ctx.fillStyle = theme.floorColor;
        ctx.fillRect(0, bounds.floorY, width, height - bounds.floorY);
        ctx.fillStyle = theme.accentColor;
        ctx.fillRect(0, bounds.floorY, width, 4);

        // Workbench silhouette
        ctx.fillStyle = '#2d1d13';
        ctx.fillRect(540, bounds.floorY - 95, 260, 18);
        ctx.fillRect(565, bounds.floorY - 77, 16, 77);
        ctx.fillRect(760, bounds.floorY - 77, 16, 77);

        // 7. Tachometer (G1140) Dial HUD
        this._drawTachometerDial(ctx, 1140, 118, 72, state.rpm, theme.accentColor);

        // 8. Title & Foundation Status Overlay
        this._drawHUD(ctx, state, level);
    }

    _drawHangingGuitar(ctx, x, y, accentColor) {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = 'rgba(20, 13, 9, 0.55)';
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.5;

        // Neck
        ctx.fillRect(-5, -70, 10, 75);
        // Upper bout
        ctx.beginPath();
        ctx.arc(0, 20, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Lower bout
        ctx.beginPath();
        ctx.arc(0, 56, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Soundhole
        ctx.fillStyle = '#0e0906';
        ctx.beginPath();
        ctx.arc(0, 26, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    _drawTachometerDial(ctx, cx, cy, radius, rpm, accentColor) {
        ctx.save();
        ctx.translate(cx, cy);

        // Dial face
        ctx.fillStyle = 'rgba(18, 14, 11, 0.88)';
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 3;
        ctx.stroke();

        // Needle angle (-135 deg to +135 deg)
        const ratio = rpm / GAME_CONFIG.governor.maxRPM;
        const angle = (-Math.PI * 0.75) + ratio * (Math.PI * 1.5);

        ctx.strokeStyle = '#ff6b4a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(angle) * (radius - 14), Math.sin(angle) * (radius - 14));
        ctx.stroke();

        // Center cap
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();

        // RPM readout
        ctx.fillStyle = '#f5e9d8';
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(rpm)} RPM`, 0, radius - 16);
        ctx.restore();
    }

    _drawHUD(ctx, state, level) {
        ctx.save();
        ctx.fillStyle = '#f5e9d8';
        ctx.font = 'bold 28px Georgia, serif';
        ctx.fillText(GAME_CONFIG.title, 44, 56);

        ctx.fillStyle = level.theme.accentColor;
        ctx.font = '16px monospace';
        ctx.fillText(`LEVEL ${level.id}: ${level.name.toUpperCase()} — ${level.subtitle}`, 44, 84);

        ctx.fillStyle = 'rgba(245, 233, 216, 0.72)';
        ctx.font = '14px monospace';
        ctx.fillText(`STATE: ${state.mode}  |  FPS: ${Math.round(state.fps)}  |  PRESS [1] OR [2] TO PREVIEW LEVEL CONFIG`, 44, 686);
        ctx.restore();
    }
}

// ============================================================================
// 7. GAME ENGINE (RESPONSIVE SCALING + DELTA-TIME RAF LOOP)
// ============================================================================

class GameEngine {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.state = new GameState();
        this.input = new InputHandler();
        this.assets = new AssetLoader(GAME_CONFIG.assets);
        this.workshopScene = new WorkshopScene();

        this._rafId = null;
        this._lastTimestamp = 0;
        this._onResize = () => this.resize();
    }

    async init() {
        this.resize();
        window.addEventListener('resize', this._onResize);

        await this.assets.loadAll();
        this.state.assetsLoaded = true;
        this.state.mode = 'WORKSHOP_READY';

        this._lastTimestamp = performance.now();
        this._rafId = requestAnimationFrame((ts) => this.loop(ts));
    }

    resize() {
        this.canvas.width = GAME_CONFIG.canvas.width;
        this.canvas.height = GAME_CONFIG.canvas.height;
    }

    loop(timestamp) {
        const rawDt = (timestamp - this._lastTimestamp) / 1000;
        this._lastTimestamp = timestamp;

        const dt = Math.min(Math.max(rawDt, 0), GAME_CONFIG.loop.maxDeltaTime);
        if (rawDt > 0) {
            this.state.fps = 1 / rawDt;
        }

        this.update(dt);
        this.render();
        this.input.endFrame();

        this._rafId = requestAnimationFrame((ts) => this.loop(ts));
    }

    update(dt) {
        this.state.elapsedTime += dt;
        this.workshopScene.update(dt, this.state, this.input);
    }

    render() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.workshopScene.render(this.ctx, this.state);
    }
}

// ============================================================================
// 8. BOOTSTRAP
// ============================================================================

window.addEventListener('DOMContentLoaded', () => {
    const engine = new GameEngine('gameCanvas');
    engine.init();
});
