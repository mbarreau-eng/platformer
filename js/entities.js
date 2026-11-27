import { CONFIG } from './config.js';
import { checkAABB } from './engine.js';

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
    }

    update(platforms) {
        this.x += this.speed * this.dir;

        // Reverse direction at horizontal patrol boundaries
        if (this.x <= this.minX) {
            this.x = this.minX;
            this.dir = 1;
        } else if (this.x + this.w >= this.maxX) {
            this.x = this.maxX - this.w;
            this.dir = -1;
        }

        // Reverse direction if colliding with any solid platform wall
        for (const plat of platforms) {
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
    }
}

/**
 * ============================================================================
 * PLAYER ENTITY & PHYSICS
 * ============================================================================
 */
export class Player {
    constructor(x, y) {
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
        if (input.keys.left) {
            this.vx -= activeSpeed;
            this.facing = -1;
        }
        if (input.keys.right) {
            this.vx += activeSpeed;
            this.facing = 1;
        }

        this.x += this.vx;

        if (this.x < 0) this.x = 0;
        if (this.x + this.w > CONFIG.levelWidth) this.x = CONFIG.levelWidth - this.w;

        for (const plat of platforms) {
            if (checkAABB(this, plat)) {
                if (this.vx > 0) {
                    this.x = plat.x - this.w;
                } else if (this.vx < 0) {
                    this.x = plat.x + plat.w;
                }
            }
        }

        // --- C. Jumping & Gravity ---
        if (input.jumpPressed && this.isGrounded && !this.isCrouching) {
            this.vy = CONFIG.jumpForce;
            this.isGrounded = false;
            input.jumpPressed = false;
        }

        this.vy += CONFIG.gravity;
        if (this.vy > CONFIG.maxFallSpeed) {
            this.vy = CONFIG.maxFallSpeed;
        }

        this.y += this.vy;
        this.isGrounded = false;

        for (const plat of platforms) {
            if (checkAABB(this, plat)) {
                if (this.vy > 0) {
                    this.y = plat.y - this.h;
                    this.vy = 0;
                    this.isGrounded = true;
                } else if (this.vy < 0) {
                    this.y = plat.y + plat.h;
                    this.vy = 0;
                }
            }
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
            if (checkAABB(this, enemy)) {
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