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
        this.lastDirectionTap = null;
        this.lastDirectionTapAt = 0;
        this.pendingDashDirection = 0;
        this.pendingDashExpiresAt = 0;
        this.dashDirection = 0;

        window.addEventListener('keydown', (e) => this.handleKeyDown(e));
        window.addEventListener('keyup', (e) => this.handleKeyUp(e));
    }

    reset() {
        this.keys.left = false;
        this.keys.right = false;
        this.keys.up = false;
        this.keys.down = false;
        this.jumpPressed = false;
        this.lastDirectionTap = null;
        this.lastDirectionTapAt = 0;
        this.pendingDashDirection = 0;
        this.pendingDashExpiresAt = 0;
        this.dashDirection = 0;
    }

    handleKeyDown(e) {
        const code = e.code;
        const now = performance.now();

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

        let direction = null;
        if (code === 'ArrowLeft' || code === 'KeyA') {
            direction = 'left';
        } else if (code === 'ArrowRight' || code === 'KeyD') {
            direction = 'right';
        }

        if (direction && !e.repeat) {
            if (this.lastDirectionTap === direction && now - this.lastDirectionTapAt <= CONFIG.dashTapWindowMs) {
                this.pendingDashDirection = direction === 'right' ? 1 : -1;
                this.pendingDashExpiresAt = now + CONFIG.dashTapWindowMs;
                this.lastDirectionTap = null;
            } else {
                this.lastDirectionTap = direction;
                this.pendingDashDirection = 0;
            }
            this.lastDirectionTapAt = now;
        }

        if (code === 'KeyX' && !e.repeat) {
            if (this.pendingDashDirection !== 0 && now <= this.pendingDashExpiresAt) {
                this.dashDirection = this.pendingDashDirection;
            }
            this.pendingDashDirection = 0;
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

    draw(player, level, enemies, camera, lifePickup) {
        const ctx = this.ctx;
        const camX = Math.round(camera.x);

        // 1. Clear Background
        ctx.fillStyle = '#83ddf4';
        ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

        // ====================================================================
        // WORLD-SPACE RENDERING
        // ====================================================================
        ctx.save();
        ctx.translate(-camX, 0);

        // 2. Subtle Background World Grid
        const startGridX = Math.floor(camX / 50) * 50;
        const endGridX = camX + CONFIG.canvasWidth + 50;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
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

        ctx.fillStyle = '#326477';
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
                ctx.fillStyle = '#a75e3a';
            } else if (plat.type === 'overhang') {
                ctx.fillStyle = '#c8794a';
            } else {
                ctx.fillStyle = '#de9d4a';
            }
            ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

            ctx.fillStyle = plat.type === 'ground' ? '#63c65a' : '#ffe27a';
            ctx.fillRect(plat.x, plat.y, plat.w, 3);
        }

        // 4. Draw Goal Box
        ctx.fillStyle = player.reachedGoal ? '#ffe066' : 'rgba(255, 209, 102, 0.55)';
        ctx.fillRect(level.goal.x, level.goal.y, level.goal.w, level.goal.h);
        ctx.strokeStyle = '#f4a261';
        ctx.lineWidth = 2;
        ctx.strokeRect(level.goal.x, level.goal.y, level.goal.w, level.goal.h);

        // 5. Draw Life Pickup
        if (lifePickup && !lifePickup.collected) {
            ctx.fillStyle = '#7ed957';
            ctx.fillRect(lifePickup.x, lifePickup.y, lifePickup.w, lifePickup.h);
            ctx.strokeStyle = '#f1faee';
            ctx.lineWidth = 2;
            ctx.strokeRect(lifePickup.x, lifePickup.y, lifePickup.w, lifePickup.h);
            ctx.fillStyle = '#27632a';
            ctx.fillRect(lifePickup.x + 8, lifePickup.y + 4, 4, 12);
            ctx.fillRect(lifePickup.x + 4, lifePickup.y + 8, 12, 4);
        }

        // 6. Draw Roaming Enemy Boxes & Patrol Zone Tracks
        for (const enemy of enemies) {
            if (enemy.isDefeated) continue;

            if (enemy.type === 'flying') {
                const centerY = enemy.baseY + enemy.h / 2;
                ctx.strokeStyle = 'rgba(90, 24, 154, 0.3)';
                ctx.lineWidth = 1;
                ctx.setLineDash([4, 4]);
                ctx.beginPath();
                ctx.moveTo(enemy.minX, centerY);
                ctx.lineTo(enemy.maxX, centerY);
                ctx.stroke();
                ctx.setLineDash([]);

                ctx.fillStyle = '#d8b4fe';
                ctx.beginPath();
                ctx.moveTo(enemy.x + 10, enemy.y + enemy.h / 2);
                ctx.lineTo(enemy.x, enemy.y + 2);
                ctx.lineTo(enemy.x + 6, enemy.y + enemy.h - 2);
                ctx.closePath();
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(enemy.x + enemy.w - 10, enemy.y + enemy.h / 2);
                ctx.lineTo(enemy.x + enemy.w, enemy.y + 2);
                ctx.lineTo(enemy.x + enemy.w - 6, enemy.y + enemy.h - 2);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = '#9b5de5';
                ctx.strokeStyle = '#5a189a';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, enemy.w / 2 - 4, enemy.h / 2 - 2, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#fff8e7';
                ctx.fillRect(enemy.x + 13, enemy.y + 8, 4, 5);
                ctx.fillRect(enemy.x + 21, enemy.y + 8, 4, 5);
                continue;
            }

            const trackY = enemy.y + enemy.h;
            ctx.strokeStyle = enemy.type === 'jumper'
                ? 'rgba(42, 157, 143, 0.45)'
                : 'rgba(166, 27, 41, 0.45)';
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

            if (enemy.type === 'jumper') {
                ctx.fillStyle = '#2a9d8f';
                ctx.fillRect(enemy.x, enemy.y, enemy.w, enemy.h);
                ctx.strokeStyle = '#14532d';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(enemy.x, enemy.y, enemy.w, enemy.h);
                ctx.fillStyle = '#fff8e7';
                ctx.fillRect(enemy.x + 5, enemy.y + 5, 7, 7);
                ctx.fillRect(enemy.x + enemy.w - 12, enemy.y + 5, 7, 7);
                ctx.fillStyle = '#17324d';
                ctx.fillRect(enemy.x + 8, enemy.y + 7, 3, 4);
                ctx.fillRect(enemy.x + enemy.w - 9, enemy.y + 7, 3, 4);
            } else {
                ctx.fillStyle = '#ff5c65';
                ctx.fillRect(enemy.x, enemy.y, enemy.w, enemy.h);
                ctx.strokeStyle = '#a61b29';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(enemy.x, enemy.y, enemy.w, enemy.h);
                ctx.fillStyle = '#7f1d1d';
                const visorW = 8;
                const visorX = enemy.dir === 1 ? enemy.x + enemy.w - visorW - 4 : enemy.x + 4;
                ctx.fillRect(visorX, enemy.y + 8, visorW, 5);
            }
        }

        // 7. Draw Player Box
        ctx.fillStyle = player.isDead ? '#e63946' : player.color;
        ctx.fillRect(player.x, player.y, player.w, player.h);

        ctx.strokeStyle = player.isDead ? '#9d0208' : '#174a62';
        ctx.lineWidth = 2;
        ctx.strokeRect(player.x, player.y, player.w, player.h);

        ctx.fillStyle = '#17324d';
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
            ctx.strokeStyle = 'rgba(23, 74, 98, 0.28)';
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
            ctx.fillStyle = '#326477';
            ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
            ctx.fillText('25% CAM', leftLineX + 6, CONFIG.canvasHeight - 12);
            ctx.fillText('55% CAM', rightLineX - 48, CONFIG.canvasHeight - 12);
            ctx.restore();
        }
    }
}