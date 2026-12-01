/**
 * ============================================================================
 * CONFIGURATION & PHYSICS CONSTANTS
 * ============================================================================
 */
export const CONFIG = {
    canvasWidth: 800,
    canvasHeight: 450,
    levelWidth: 2600,
    levelHeight: 450,
    cameraLeftZone: 0.25,   // 25% of visible viewport width (200px)
    cameraRightZone: 0.55,  // 55% of visible viewport width (440px)
    gravity: 0.65,          // Downward acceleration per frame
    maxFallSpeed: 14,       // Terminal velocity
    fastFallSpeed: 20,
    moveSpeed: 4.5,         // Horizontal speed when standing/airborne
    crouchSpeed: 2.0,       // Slower horizontal speed while crouching
    jumpForce: -12.5,       // Initial upward velocity on jump
    playerWidth: 32,
    standingHeight: 48,
    crouchingHeight: 24
};