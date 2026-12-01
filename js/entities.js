import { CONFIG } from './config.js';
import { checkAABB } from './engine.js';

function getJumpHeight(initialVelocity) {
    let velocity = initialVelocity;
    let displacement = 0;
    let maxHeight = 0;

    while (velocity < 0) {
        velocity += CONFIG.gravity;
        displacement += velocity;
        maxHeight = Math.max(maxHeight, -displacement);
    }

    return maxHeight;
}

function getJumpVelocity(targetHeight) {
    let low = 0;
    let high = Math.abs(CONFIG.jumpForce) * 2;

    for (let i = 0; i < 24; i++) {
        const mid = (low + high) / 2;
        if (getJumpHeight(-mid) < targetHeight) {
            low = mid;
        } else {
            high = mid;
        }
    }

    return -high;
}

/**
 * ============================================================================
 * ROAMING ENEMY ENTITY
 * ============================================================================
 */
export class Enemy {
    constructor(config) {
        this.spawnConfig = { ...config };
        this.reset();
    }

    reset() {
        this.x = this.spawnConfig.x;
        this.y = this.spawnConfig.y;
        this.w = this.spawnConfig.w;
        this.h = this.spawnConfig.h;
        this.minX = this.spawnConfig.minX;
        this.maxX = this.spawnConfig.maxX;
        this.speed = this.spawnConfig.speed;
        this.dir = this.spawnConfig.dir; // 1 = right, -1 = left
        this.type = this.spawnConfig.type || 'ground';
        this.baseY = this.spawnConfig.y;
        this.phase = Math.random() * Math.PI * 2;
        this.bobAmplitude = this.spawnConfig.bobAmplitude === undefined ? 8 : this.spawnConfig.bobAmplitude;
        this.bobSpeed = this.spawnConfig.bobSpeed === undefined ? 0.08 : this.spawnConfig.bobSpeed;
        this.vy = 0;
        this.isGrounded = this.type === 'jumper';
        this.jumpTimer = this.type === 'jumper' ? this.getRandomJumpDelay() : 0;
        this.isDefeated = false;
    }

    update(platforms) {
        if (this.isDefeated) return;

        this.x += this.speed * this.dir;

        // Reverse direction at horizontal patrol boundaries
        if (this.x <= this.minX) {
            this.x = this.minX;
            this.dir = 1;
        } else if (this.x + this.w >= this.maxX) {
            this.x = this.maxX - this.w;
            this.dir = -1;
        }

        if (this.type === 'flying') {
            this.phase += this.bobSpeed;
            this.y = this.baseY + Math.sin(this.phase) * this.bobAmplitude;
            return;
        }

        // Reverse direction if colliding with any solid platform wall
        for (const plat of platforms) {
            if (this.type === 'jumper' && plat.type === 'platform') continue;

            if (checkAABB(this, plat)) {
                if (this.dir > 0) {
                    this.x = plat.x - this.w;
                    this.dir = -1;
                } else {
                    this.x = plat.x + plat.w;
                    this.dir = 1;
                }
            }
        }

        if (this.type === 'jumper') this.updateJumping(platforms);
    }

    getRandomJumpDelay() {
        const min = CONFIG.enemyJumpDelayMinFrames;
        const max = CONFIG.enemyJumpDelayMaxFrames;
        return min + Math.floor(Math.random() * (max - min + 1));
    }

    startJump() {
        const factor = CONFIG.enemyJumpHeightMinFactor +
            Math.random() * (CONFIG.enemyJumpHeightMaxFactor - CONFIG.enemyJumpHeightMinFactor);
        const playerJumpHeight = getJumpHeight(CONFIG.jumpForce);
        this.vy = getJumpVelocity(playerJumpHeight * factor);
        this.isGrounded = false;
        this.jumpTimer = this.getRandomJumpDelay();
    }

    updateJumping(platforms) {
        this.vy = Math.min(this.vy + CONFIG.gravity, CONFIG.maxFallSpeed);
        const previousBottom = this.y + this.h;
        this.y += this.vy;
        this.isGrounded = false;

        for (const plat of platforms) {
            if (plat.type === 'platform') {
                const overlapsHorizontally = this.x < plat.x + plat.w && this.x + this.w > plat.x;
                const crossedTop = this.vy > 0 && previousBottom <= plat.y && this.y + this.h >= plat.y;

                if (overlapsHorizontally && crossedTop) {
                    this.y = plat.y - this.h;
                    this.vy = 0;
                    this.isGrounded = true;
                }
                continue;
            }

            if (!checkAABB(this, plat)) continue;
            if (this.vy > 0) {
                this.y = plat.y - this.h;
                this.vy = 0;
                this.isGrounded = true;
            } else if (this.vy < 0) {
                this.y = plat.y + plat.h;
                this.vy = 0;
            }
        }

        if (this.isGrounded) {
            this.jumpTimer--;
            if (this.jumpTimer <= 0) this.startJump();
        }
    }
}

/**
 * ============================================================================
 * PLAYER ENTITY & PHYSICS
 * ============================================================================
 */
export class Player {
    constructor(x, y) {
        this.color = CONFIG.defaultPlayerColor;
        this.reset(x, y);
    }

    reset(x, y) {
        this.x = x;
        this.y = y;
        this.w = CONFIG.playerWidth;
        this.h = CONFIG.standingHeight;
        this.vx = 0;
        this.vy = 0;
        this.facing = 1; // 1 = right, -1 = left
        this.isGrounded = false;
        this.jumpsUsed = 0;
        this.hasAirDashed = false;
        this.hasFallenFromPlatform = false;
        this.dashDirection = 0;
        this.dashFramesRemaining = 0;
        this.isCrouching = false;
        this.reachedGoal = false;
        this.isDead = false;
        this.deathReason = '';
    }

    update(input, platforms, enemies, goal) {
        if (this.isDead || this.reachedGoal) {
            this.vx = 0;
            this.vy = 0;
            return;
        }

        const wasGrounded = this.isGrounded;
        let dropThroughPlatform = null;
        if (input.keys.down && input.jumpPressed && this.isGrounded) {
            dropThroughPlatform = platforms.find(plat =>
                plat.type === 'platform' &&
                Math.abs(this.y + this.h - plat.y) <= 1 &&
                this.x < plat.x + plat.w &&
                this.x + this.w > plat.x
            ) || null;

            input.jumpPressed = false;
            if (dropThroughPlatform) {
                this.isGrounded = false;
                this.vy = CONFIG.fastFallSpeed;
            }
        }

        // --- A. Handle Crouch State (with Ceiling Clearance Check) ---
        if (input.keys.down && this.isGrounded) {
            if (!this.isCrouching) {
                this.y += (CONFIG.standingHeight - CONFIG.crouchingHeight);
                this.h = CONFIG.crouchingHeight;
                this.isCrouching = true;
            }
        } else if (this.isCrouching) {
            const heightDiff = CONFIG.standingHeight - CONFIG.crouchingHeight;
            const proposedStandingBox = {
                x: this.x,
                y: this.y - heightDiff,
                w: this.w,
                h: CONFIG.standingHeight
            };

            const blockedAbove = platforms.some(plat => checkAABB(proposedStandingBox, plat));

            if (!blockedAbove) {
                this.y -= heightDiff;
                this.h = CONFIG.standingHeight;
                this.isCrouching = false;
            }
        }

        // --- B. Horizontal Movement ---
        const activeSpeed = this.isCrouching ? CONFIG.crouchSpeed : CONFIG.moveSpeed;
        this.vx = 0;
        const requestedDashDirection = input.dashDirection;
        input.dashDirection = 0;
        const canDashInAir = this.jumpsUsed > 0 || this.hasFallenFromPlatform;
        if (
            requestedDashDirection !== 0 &&
            this.dashFramesRemaining === 0 &&
            (this.isGrounded || (canDashInAir && !this.hasAirDashed))
        ) {
            this.dashDirection = requestedDashDirection;
            this.dashFramesRemaining = CONFIG.dashDurationFrames;
            if (!this.isGrounded) this.hasAirDashed = true;
        }

        const isDashing = this.dashFramesRemaining > 0;
        if (isDashing) {
            this.vx = this.dashDirection * CONFIG.dashSpeed;
            this.facing = this.dashDirection;
        } else {
            if (input.keys.left) {
                this.vx -= activeSpeed;
                this.facing = -1;
            }
            if (input.keys.right) {
                this.vx += activeSpeed;
                this.facing = 1;
            }
        }

        this.x += this.vx;

        if (this.x < 0) this.x = 0;
        if (this.x + this.w > CONFIG.levelWidth) this.x = CONFIG.levelWidth - this.w;

        for (const plat of platforms) {
            if (plat.type === 'platform') continue;

            if (checkAABB(this, plat)) {
                if (this.vx > 0) {
                    this.x = plat.x - this.w;
                } else if (this.vx < 0) {
                    this.x = plat.x + plat.w;
                }
            }
        }
        if (isDashing) {
            this.dashFramesRemaining--;
            if (this.dashFramesRemaining === 0) this.dashDirection = 0;
        }

        // --- C. Jumping & Gravity ---
        const canJump = (this.isGrounded && this.jumpsUsed === 0) ||
            (!this.isGrounded && this.jumpsUsed === 1);
        if (input.jumpPressed) {
            if (canJump && !this.isCrouching) {
                this.vy = CONFIG.jumpForce;
                this.isGrounded = false;
                this.jumpsUsed++;
            }
            input.jumpPressed = false;
        }

        this.vy += CONFIG.gravity;
        if (input.keys.down && !this.isGrounded) {
            this.vy = Math.max(this.vy, CONFIG.fastFallSpeed);
        } else if (this.vy > CONFIG.maxFallSpeed) {
            this.vy = CONFIG.maxFallSpeed;
        }

        const previousBottom = this.y + this.h;
        const wasFalling = this.vy > 0;
        this.y += this.vy;
        this.isGrounded = false;

        for (const plat of platforms) {
            if (plat.type === 'platform') {
                if (plat === dropThroughPlatform) continue;

                const overlapsHorizontally = this.x < plat.x + plat.w && this.x + this.w > plat.x;
                const crossedTop = wasFalling && previousBottom <= plat.y && this.y + this.h >= plat.y;

                if (overlapsHorizontally && crossedTop) {
                    this.y = plat.y - this.h;
                    this.vy = 0;
                    this.isGrounded = true;
                    this.jumpsUsed = 0;
                    this.hasAirDashed = false;
                    this.hasFallenFromPlatform = false;
                }
                continue;
            }

            if (checkAABB(this, plat)) {
                if (this.vy > 0) {
                    this.y = plat.y - this.h;
                    this.vy = 0;
                    this.isGrounded = true;
                    this.jumpsUsed = 0;
                    this.hasAirDashed = false;
                    this.hasFallenFromPlatform = false;
                } else if (this.vy < 0) {
                    this.y = plat.y + plat.h;
                    this.vy = 0;
                }
            }
        }

        if (wasGrounded && !this.isGrounded && this.jumpsUsed === 0) {
            this.hasFallenFromPlatform = true;
        }

        // --- D. Pitfall Check ---
        if (this.y > CONFIG.levelHeight) {
            this.isDead = true;
            this.deathReason = 'Fell into a pit!';
            this.vx = 0;
            this.vy = 0;
            return;
        }

        // --- E. Enemy Hazard Collision Check ---
        for (const enemy of enemies) {
            if (enemy.isDefeated || !checkAABB(this, enemy)) continue;

            if (isDashing) {
                enemy.isDefeated = true;
                break;
            } else if (wasFalling && previousBottom <= enemy.y) {
                this.y = enemy.y - this.h;
                this.vy = CONFIG.jumpForce;
                this.isGrounded = false;
                enemy.isDefeated = true;
                break;
            } else {
                this.isDead = true;
                this.deathReason = 'Touched a patrolling hazard!';
                this.vx = 0;
                this.vy = 0;
                return;
            }
        }

        // --- F. Check Goal Box Overlap ---
        if (checkAABB(this, goal)) {
            this.reachedGoal = true;
            this.vx = 0;
            this.vy = 0;
        }
    }

    getStateLabel() {
        if (this.isDead) return 'GAME OVER';
        if (this.reachedGoal) return 'STAGE CLEAR!';
        if (!this.isGrounded) return this.vy < 0 ? 'JUMPING' : 'FALLING';
        if (this.isCrouching) return 'CROUCHING';
        if (this.vx !== 0) return 'RUNNING';
        return 'GROUNDED';
    }
}