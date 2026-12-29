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
        maxFallSpeed: 900,
        baseMoveSpeed: 310,
        acceleration: 2200,
        deceleration: 2600,
        baseJumpVelocity: -620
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
        this.mouseDown = false;
        this.mouseJustPressed = false;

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

        this._onMouseDown = () => {
            this.mouseDown = true;
            this.mouseJustPressed = true;
        };

        this._onMouseUp = () => {
            this.mouseDown = false;
        };

        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
        window.addEventListener('mousedown', this._onMouseDown);
        window.addEventListener('mouseup', this._onMouseUp);
    }

    isDown(code) {
        return this.keysDown.has(code);
    }

    wasJustPressed(code) {
        return this.keysJustPressed.has(code);
    }

    endFrame() {
        this.keysJustPressed.clear();
        this.mouseJustPressed = false;
    }

    destroy() {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
        window.removeEventListener('mousedown', this._onMouseDown);
        window.removeEventListener('mouseup', this._onMouseUp);
    }
}

// ============================================================================
// 5B. PLAYER & FOREGROUND PLATFORMS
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

    update(dt, input, platforms, bounds) {
        const {
            gravity,
            maxFallSpeed,
            baseMoveSpeed,
            acceleration,
            deceleration,
            baseJumpVelocity
        } = GAME_CONFIG.physics;

        // 1. Horizontal input & acceleration / deceleration
        const moveLeft = input.isDown('ArrowLeft') || input.isDown('KeyA');
        const moveRight = input.isDown('ArrowRight') || input.isDown('KeyD');
        const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

        if (dir !== 0) {
            this.facing = dir;
            this.vx += dir * acceleration * dt;
            if (Math.abs(this.vx) > baseMoveSpeed) {
                this.vx = dir * baseMoveSpeed;
            }
        } else {
            const decelStep = deceleration * dt;
            if (Math.abs(this.vx) <= decelStep) {
                this.vx = 0;
            } else {
                this.vx -= Math.sign(this.vx) * decelStep;
            }
        }

        // 2. Jump input (keyboard or mouse click)
        const jumpPressed =
            input.wasJustPressed('Space') ||
            input.wasJustPressed('ArrowUp') ||
            input.wasJustPressed('KeyW') ||
            input.mouseJustPressed;

        if (jumpPressed && this.grounded) {
            this.vy = baseJumpVelocity;
            this.grounded = false;
        }

        // 3. Apply gravity
        this.vy = Math.min(maxFallSpeed, this.vy + gravity * dt);

        // 4. Horizontal movement + boundary clamping
        this.x += this.vx * dt;
        if (this.x < bounds.leftWall) {
            this.x = bounds.leftWall;
            this.vx = 0;
        } else if (this.x + this.width > bounds.rightWall) {
            this.x = bounds.rightWall - this.width;
            this.vx = 0;
        }

        // 5. Vertical movement + collision-safe platform & floor landing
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
        }
        if (this.landingFeedbackTimer > 0) {
            this.landingFeedbackTimer = Math.max(0, this.landingFeedbackTimer - dt);
        }
    }

    render(ctx, accentColor) {
        ctx.save();
        // High-contrast luthier silhouette so player is always clearly visible
        ctx.fillStyle = this.grounded ? '#f2dfc4' : '#ffe9b8';
        ctx.fillRect(this.x, this.y - this.height, this.width, this.height);

        // Apron & brass tachometer badge
        ctx.fillStyle = '#7a4424';
        ctx.fillRect(this.x + 4, this.y - this.height + 16, this.width - 8, this.height - 20);
        ctx.fillStyle = accentColor;
        ctx.fillRect(this.x + 10, this.y - this.height + 22, 12, 8);

        // Facing indicator
        ctx.fillStyle = '#140e0a';
        const eyeX = this.facing > 0 ? this.x + 20 : this.x + 6;
        ctx.fillRect(eyeX, this.y - this.height + 6, 6, 5);

        // Landing feedback ring
        if (this.landingFeedbackTimer > 0) {
            ctx.strokeStyle = accentColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(this.x - 6, this.y);
            ctx.lineTo(this.x + this.width + 6, this.y);
            ctx.stroke();
        }

        // Clear outline
        ctx.strokeStyle = '#140e0a';
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x, this.y - this.height, this.width, this.height);
        ctx.restore();
    }
}

// ============================================================================
// 6. ACOUSTIC WORKSHOP SCENE
// ============================================================================

class WorkshopScene {
    constructor() {
        this.dustMotes = this._createDustMotes(24);
        this.flywheelAngle = 0;
        this.player = new Player(LEVEL_CONFIGS.level1.spawn.x, LEVEL_CONFIGS.level1.bounds.floorY);
        this.platforms = [
            { x: 150, y: 492, w: 360, h: 16, label: 'SOUNDBOARD BENCH' },
            { x: 710, y: 498, w: 370, h: 16, label: 'FRET BENCH' },
            { x: 470, y: 360, w: 340, h: 14, label: 'TACHOMETER RIG' }
        ];
    }

    _createDustMotes(count) {
        const motes = [];
        for (let i = 0; i < count; i++) {
            motes.push({
                x: Math.random() * GAME_CONFIG.canvas.width,
                y: Math.random() * 580,
                radius: 1 + Math.random() * 2.2,
                speedY: -5 - Math.random() * 9,
                driftX: (Math.random() - 0.5) * 10,
                alpha: 0.14 + Math.random() * 0.34
            });
        }
        return motes;
    }

    update(dt, state, input) {
        // Update player movement & collision
        this.player.update(dt, input, this.platforms, state.activeLevelConfig.bounds);

        // Gentle idle oscillation on the tachometer needle
        const target = state.activeLevelConfig.governor.targetRPM * 0.35;
        const wave = Math.sin(state.elapsedTime * 1.8) * 28;
        state.rpm = Math.max(
            GAME_CONFIG.governor.minRPM,
            Math.min(GAME_CONFIG.governor.maxRPM, target + wave)
        );

        // Rotate coupled flywheels proportionally to RPM
        const angularSpeed = (state.rpm / GAME_CONFIG.governor.maxRPM) * Math.PI * 5;
        this.flywheelAngle = (this.flywheelAngle + angularSpeed * dt) % (Math.PI * 2);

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

        // 1. Workshop Walls & Wainscoting
        this._drawWorkshopWalls(ctx, width, height, bounds.floorY, theme);

        // 2. Mechanical Shafts & Coupled Flywheels
        this._drawMechanicalDrive(ctx, theme.accentColor);

        // 3. Wall-mounted Instrument-Making Tools & Hanging Guitars
        this._drawToolRack(ctx, 110, 210, theme.accentColor);
        this._drawHangingGuitar(ctx, 330, 175, theme.accentColor);
        this._drawHangingGuitar(ctx, 940, 175, theme.accentColor);

        // 4. Workshop Floor
        ctx.fillStyle = theme.floorColor;
        ctx.fillRect(0, bounds.floorY, width, height - bounds.floorY);
        ctx.fillStyle = theme.accentColor;
        ctx.fillRect(0, bounds.floorY, width, 4);

        // 5. Soundboard Construction Bench (Left-Center)
        this._drawSoundboardBench(ctx, 150, bounds.floorY, theme.accentColor);

        // 6. Fret Construction Bench (Right-Center)
        this._drawFretBench(ctx, 710, bounds.floorY, theme.accentColor);

        // 7. Foreground Gameplay Platforms (clear top-edge contrast)
        this._drawForegroundPlatforms(ctx, theme.accentColor);

        // 8. Player Avatar (high-contrast foreground)
        this.player.render(ctx, theme.accentColor);

        // 9. Atmospheric Lighting & Dust Motes
        this._drawAtmosphericLighting(ctx, width, bounds.floorY);
        for (const mote of this.dustMotes) {
            ctx.fillStyle = `rgba(255, 228, 180, ${mote.alpha})`;
            ctx.beginPath();
            ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
            ctx.fill();
        }

        // 10. Tachometer (G1140) Dial HUD & Room-State Indicator
        this._drawTachometerDial(ctx, 1140, 118, 72, state.rpm, theme.accentColor);
        this._drawHUD(ctx, state, level);
    }

    _drawForegroundPlatforms(ctx, accentColor) {
        for (const plat of this.platforms) {
            ctx.fillStyle = '#3b2618';
            ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
            ctx.fillStyle = accentColor;
            ctx.fillRect(plat.x, plat.y, plat.w, 3);
        }
    }

    _drawWorkshopWalls(ctx, width, height, floorY, theme) {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
        bgGrad.addColorStop(0, theme.skyTop);
        bgGrad.addColorStop(1, theme.skyBottom);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);

        // Vertical timber planks
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
        ctx.lineWidth = 2;
        for (let x = 80; x < width; x += 80) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, floorY);
            ctx.stroke();
        }

        // Lower wainscoting rail
        ctx.fillStyle = 'rgba(22, 14, 9, 0.45)';
        ctx.fillRect(0, floorY - 140, width, 140);
        ctx.fillStyle = 'rgba(212, 163, 89, 0.18)';
        ctx.fillRect(0, floorY - 142, width, 3);
    }

    _drawMechanicalDrive(ctx, accentColor) {
        // Horizontal overhead drive shaft
        ctx.fillStyle = '#3c3a38';
        ctx.fillRect(430, 92, 420, 10);
        ctx.fillStyle = '#6c665f';
        ctx.fillRect(430, 94, 420, 3);

        // Shaft bearing brackets
        for (const bx of [460, 640, 820]) {
            ctx.fillStyle = '#221d1a';
            ctx.fillRect(bx - 8, 76, 16, 36);
            ctx.strokeStyle = accentColor;
            ctx.lineWidth = 1;
            ctx.strokeRect(bx - 8, 76, 16, 36);
        }

        // Coupled Flywheel 1 (left) & Flywheel 2 (right, 1.5x ratio)
        this._drawFlywheel(ctx, 510, 97, 36, this.flywheelAngle, accentColor);
        this._drawFlywheel(ctx, 770, 97, 26, -this.flywheelAngle * 1.4, accentColor);

        // Coupling drive belt between flywheels
        ctx.strokeStyle = 'rgba(30, 22, 16, 0.85)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(510, 61);
        ctx.lineTo(770, 71);
        ctx.moveTo(510, 133);
        ctx.lineTo(770, 123);
        ctx.stroke();
    }

    _drawFlywheel(ctx, cx, cy, radius, angle, accentColor) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);

        ctx.strokeStyle = '#5a534c';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, radius - 3, 0, Math.PI * 2);
        ctx.stroke();

        // 4 Spokes
        ctx.strokeStyle = '#47403a';
        ctx.lineWidth = 4;
        for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * (radius - 4), Math.sin(a) * (radius - 4));
            ctx.stroke();
        }

        // Brass hub
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    _drawToolRack(ctx, x, y, accentColor) {
        // Wooden tool rack bar
        ctx.fillStyle = '#3b2618';
        ctx.fillRect(x, y, 145, 12);
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, 145, 12);

        // Chisels
        for (let i = 0; i < 3; i++) {
            const cx = x + 18 + i * 24;
            ctx.fillStyle = '#8b5a2b';
            ctx.fillRect(cx - 4, y + 12, 8, 22);
            ctx.fillStyle = '#b7bec4';
            ctx.fillRect(cx - 2, y + 34, 4, 24);
        }

        // Coping saw silhouette
        ctx.strokeStyle = '#b7bec4';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x + 98, y + 14);
        ctx.lineTo(x + 98, y + 62);
        ctx.lineTo(x + 122, y + 62);
        ctx.lineTo(x + 122, y + 14);
        ctx.stroke();
        ctx.fillStyle = '#6e4220';
        ctx.fillRect(x + 94, y + 12, 8, 16);
    }

    _drawSoundboardBench(ctx, x, floorY, accentColor) {
        const benchW = 360;
        const benchTopY = floorY - 108;

        // Legs & stretcher
        ctx.fillStyle = '#2d1c11';
        ctx.fillRect(x + 22, benchTopY + 20, 20, 88);
        ctx.fillRect(x + benchW - 42, benchTopY + 20, 20, 88);
        ctx.fillRect(x + 32, floorY - 34, benchW - 64, 12);

        // Benchtop
        ctx.fillStyle = '#5c3b22';
        ctx.fillRect(x, benchTopY, benchW, 20);
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, benchTopY, benchW, 20);

        // Spruce Soundboard Structure on bench
        const sbX = x + 70;
        const sbY = benchTopY - 14;
        ctx.fillStyle = '#d9b382';
        ctx.fillRect(sbX, sbY, 170, 14);
        // Soundhole & X-bracing ribs
        ctx.fillStyle = '#2c1b10';
        ctx.fillRect(sbX + 52, sbY + 2, 28, 10);
        ctx.strokeStyle = '#9c6f44';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sbX + 18, sbY + 3);
        ctx.lineTo(sbX + 150, sbY + 11);
        ctx.moveTo(sbX + 150, sbY + 3);
        ctx.lineTo(sbX + 18, sbY + 11);
        ctx.stroke();

        // Hand plane & bench vise
        ctx.fillStyle = '#3b3734';
        ctx.fillRect(x + 265, benchTopY - 16, 46, 16);
        ctx.fillStyle = '#8b5a2b';
        ctx.fillRect(x + 278, benchTopY - 26, 12, 10);
        ctx.fillStyle = '#4f4a45';
        ctx.fillRect(x - 10, benchTopY + 4, 14, 24);
    }

    _drawFretBench(ctx, x, floorY, accentColor) {
        const benchW = 370;
        const benchTopY = floorY - 102;

        // Legs
        ctx.fillStyle = '#281910';
        ctx.fillRect(x + 24, benchTopY + 18, 20, 84);
        ctx.fillRect(x + benchW - 44, benchTopY + 18, 20, 84);

        // Benchtop
        ctx.fillStyle = '#4e331e';
        ctx.fillRect(x, benchTopY, benchW, 18);
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, benchTopY, benchW, 18);

        // Rosewood Fretboard with metallic fret wires
        const fbX = x + 48;
        const fbY = benchTopY - 12;
        const fbW = 210;
        ctx.fillStyle = '#3b1e14';
        ctx.fillRect(fbX, fbY, fbW, 12);

        // Fret wires (progressively spaced)
        ctx.strokeStyle = '#d8dee4';
        ctx.lineWidth = 2;
        let fretOffset = 14;
        for (let i = 0; i < 12; i++) {
            const fx = fbX + fretOffset;
            if (fx < fbX + fbW - 8) {
                ctx.beginPath();
                ctx.moveTo(fx, fbY + 1);
                ctx.lineTo(fx, fbY + 11);
                ctx.stroke();
            }
            fretOffset += Math.max(8, 22 - i * 1.1);
        }

        // Fret hammer & file
        ctx.fillStyle = '#7a4b25';
        ctx.fillRect(x + 285, benchTopY - 8, 42, 6);
        ctx.fillStyle = '#aeb6bd';
        ctx.fillRect(x + 318, benchTopY - 18, 12, 16);
    }

    _drawAtmosphericLighting(ctx, width, floorY) {
        // Two warm pendant lamp cones over the benches
        for (const lx of [330, 895]) {
            ctx.fillStyle = '#1c1510';
            ctx.fillRect(lx - 2, 0, 4, 48);
            ctx.beginPath();
            ctx.moveTo(lx - 26, 62);
            ctx.lineTo(lx + 26, 62);
            ctx.lineTo(lx + 10, 44);
            ctx.lineTo(lx - 10, 44);
            ctx.closePath();
            ctx.fill();

            const cone = ctx.createRadialGradient(lx, 65, 10, lx, 280, 340);
            cone.addColorStop(0, 'rgba(255, 212, 140, 0.22)');
            cone.addColorStop(1, 'rgba(255, 212, 140, 0)');
            ctx.fillStyle = cone;
            ctx.fillRect(lx - 340, 44, 680, floorY - 44);
        }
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

        const { optimalZoneMin, optimalZoneMax } = GAME_CONFIG.governor;
        const roomState = state.rpm < optimalZoneMin
            ? 'IDLE'
            : state.rpm <= optimalZoneMax
                ? 'OPTIMAL'
                : 'OVERDRIVE';

        ctx.fillStyle = 'rgba(245, 233, 216, 0.85)';
        ctx.font = '14px monospace';
        ctx.fillText(
            `ROOM: ${roomState}  |  STATE: ${state.mode}  |  FPS: ${Math.round(state.fps)}  |  [1]/[2] LEVEL`,
            44,
            686
        );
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
