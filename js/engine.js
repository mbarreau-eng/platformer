import { CONFIG } from './config.js';

/**
 * ============================================================================
 * COLLISION DETECTION UTILITY (AABB)
 * ============================================================================
 */
export function checkAABB(rectA, rectB) {
    return (
        rectA.x < rectB.x + rectB.w &&
        rectA.x + rectA.w > rectB.x &&
        rectA.y < rectB.y + rectB.h &&
        rectA.y + rectA.h > rectB.y
    );
}

/**
 * ============================================================================
 * INPUT HANDLER
 * ============================================================================
 */
export class InputHandler {
    constructor(onRestartRequest) {
        this.onRestartRequest = onRestartRequest;
        this.keys = {
            left: false,
            right: false,
            up: false,
            down: false
        };
        this.jumpPressed = false;

        window.addEventListener('keydown', (e) => this.handleKeyDown(e));
        window.addEventListener('keyup', (e) => this.handleKeyUp(e));
    }

    handleKeyDown(e) {
        const code = e.code;

        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
            e.preventDefault();
        }

        if (code === 'KeyR' || code === 'Enter') {
            if (this.onRestartRequest && this.onRestartRequest(code)) {
                return;
            }
        }

        if (code === 'Space') {
            if (this.onRestartRequest && this.onRestartRequest(code)) {
                return;
            }
        }

        if (code === 'ArrowLeft' || code === 'KeyA') this.keys.left = true;
        if (code === 'ArrowRight' || code === 'KeyD') this.keys.right = true;
        if (code === 'ArrowDown' || code === 'KeyS') this.keys.down = true;

        if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
            if (!this.keys.up) {
                this.jumpPressed = true;
            }
            this.keys.up = true;
        }
    }

    handleKeyUp(e) {
        const code = e.code;

        if (code === 'ArrowLeft' || code === 'KeyA') this.keys.left = false;
        if (code === 'ArrowRight' || code === 'KeyD') this.keys.right = false;
        if (code === 'ArrowDown' || code === 'KeyS') this.keys.down = false;

        if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
            this.keys.up = false;
            this.jumpPressed = false;
        }
    }
}

/**
 * ============================================================================
 * CAMERA SYSTEM (25% - 55% Screen-Space Deadzone)
 * ============================================================================
 */
export class Camera {
    constructor(viewportWidth, levelWidth) {
        this.viewportWidth = viewportWidth;
        this.levelWidth = levelWidth;
        this.x = 0;
    }

    reset() {
        this.x = 0;
    }

    update(player) {
        const leftBound = this.viewportWidth * CONFIG.cameraLeftZone;
        const rightBound = this.viewportWidth * CONFIG.cameraRightZone;

        const playerScreenLeft = player.x - this.x;
        const playerScreenRight = (player.x + player.w) - this.x;

        if (playerScreenLeft < leftBound) {
            this.x = player.x - leftBound;
        } else if (playerScreenRight > rightBound) {
            this.x = (player.x + player.w) - rightBound;
        }

        const maxCameraX = Math.max(0, this.levelWidth - this.viewportWidth);
        this.x = Math.max(0, Math.min(maxCameraX, this.x));
    }
}

/**
 * ============================================================================
 * RENDERER (World-Space Camera Translation + Screen-Space Deadzone Guides)
 * ============================================================================
 */
export class Renderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.showGuides = true;
    }

    draw(player, level, enemies, camera) {
        const ctx = this.ctx;
        const camX = Math.round(camera.x);

        // 1. Clear Background
        ctx.fillStyle = '#0b0e14';
        ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

        // ====================================================================
        // WORLD-SPACE RENDERING
        // ====================================================================
        ctx.save();
        ctx.translate(-camX, 0);

        // 2. Subtle Background World Grid
        const startGridX = Math.floor(camX / 50) * 50;
        const endGridX = camX + CONFIG.canvasWidth + 50;

        ctx.strokeStyle = '#151b26';
        ctx.lineWidth = 1;
        for (let x = startGridX; x <= endGridX; x += 50) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, CONFIG.canvasHeight);
            ctx.stroke();
        }
        for (let y = 0; y <= CONFIG.canvasHeight; y += 50) {
            ctx.beginPath();
            ctx.moveTo(camX, y);
            ctx.lineTo(camX + CONFIG.canvasWidth, y);
            ctx.stroke();
        }

        ctx.fillStyle = '#334155';
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
        for (let x = Math.floor(camX / 200) * 200; x <= endGridX; x += 200) {
            if (x >= 0 && x <= CONFIG.levelWidth) {
                ctx.fillText(`${x}px`, x + 4, 145);
            }
        }

        // 3. Draw Solid Platforms & Overhangs
        for (const plat of level.platforms) {
            if (plat.x + plat.w < camX || plat.x > camX + CONFIG.canvasWidth) continue;

            if (plat.type === 'ground') {
                ctx.fillStyle = '#334155';
            } else if (plat.type === 'overhang') {
                ctx.fillStyle = '#475569';
            } else {
                ctx.fillStyle = '#3b485e';
            }
            ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

            ctx.fillStyle = '#64748b';
            ctx.fillRect(plat.x, plat.y, plat.w, 3);
        }

        // 4. Draw Goal Box
        ctx.fillStyle = player.reachedGoal ? '#fde047' : 'rgba(250, 204, 21, 0.25)';
        ctx.fillRect(level.goal.x, level.goal.y, level.goal.w, level.goal.h);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.strokeRect(level.goal.x, level.goal.y, level.goal.w, level.goal.h);

        // 5. Draw Roaming Enemy Boxes & Patrol Zone Tracks
        for (const enemy of enemies) {
            if (enemy.isDefeated) continue;

            const trackY = enemy.y + enemy.h;
            ctx.strokeStyle = 'rgba(248, 113, 113, 0.35)';
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(enemy.minX, trackY);
            ctx.lineTo(enemy.maxX, trackY);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.beginPath();
            ctx.moveTo(enemy.minX, trackY - 5);
            ctx.lineTo(enemy.minX, trackY + 2);
            ctx.moveTo(enemy.maxX, trackY - 5);
            ctx.lineTo(enemy.maxX, trackY + 2);
            ctx.stroke();

            ctx.fillStyle = '#ef4444';
            ctx.fillRect(enemy.x, enemy.y, enemy.w, enemy.h);

            ctx.strokeStyle = '#fca5a5';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(enemy.x, enemy.y, enemy.w, enemy.h);

            ctx.fillStyle = '#450a0a';
            const visorW = 8;
            const visorX = enemy.dir === 1 ? enemy.x + enemy.w - visorW - 4 : enemy.x + 4;
            ctx.fillRect(visorX, enemy.y + 8, visorW, 5);
        }

        // 6. Draw Player Box
        if (player.isDead) {
            ctx.fillStyle = '#f87171';
        } else if (player.isCrouching) {
            ctx.fillStyle = '#0ea5e9';
        } else {
            ctx.fillStyle = '#38bdf8';
        }
        ctx.fillRect(player.x, player.y, player.w, player.h);

        ctx.strokeStyle = player.isDead ? '#fecaca' : '#bae6fd';
        ctx.lineWidth = 2;
        ctx.strokeRect(player.x, player.y, player.w, player.h);

        ctx.fillStyle = '#0f172a';
        const eyeWidth = 8;
        const eyeX = player.facing === 1 ? player.x + player.w - eyeWidth - 4 : player.x + 4;
        ctx.fillRect(eyeX, player.y + 8, eyeWidth, 5);

        ctx.restore();

        // ====================================================================
        // SCREEN-SPACE RENDERING
        // ====================================================================
        if (this.showGuides) {
            const leftLineX = CONFIG.canvasWidth * CONFIG.cameraLeftZone;
            const rightLineX = CONFIG.canvasWidth * CONFIG.cameraRightZone;

            ctx.save();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
            ctx.lineWidth = 1;
            ctx.setLineDash([5, 5]);

            ctx.beginPath();
            ctx.moveTo(leftLineX, 0);
            ctx.lineTo(leftLineX, CONFIG.canvasHeight);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(rightLineX, 0);
            ctx.lineTo(rightLineX, CONFIG.canvasHeight);
            ctx.stroke();

            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
            ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
            ctx.fillText('25% CAM', leftLineX + 6, CONFIG.canvasHeight - 12);
            ctx.fillText('55% CAM', rightLineX - 48, CONFIG.canvasHeight - 12);
            ctx.restore();
        }
    }
}