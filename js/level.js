/**
 * ============================================================================
 * LEVEL 1 GEOMETRY & ENTITY SPAWN DEFINITIONS (2600px WIDE COURSE)
 * ============================================================================
 */
export const LEVEL = {
    spawn: { x: 60, y: 362 },
    goal: { x: 2495, y: 354, w: 36, h: 56 },
    platforms: [
        // --- Ground Segments (with two pitfall gaps) ---
        { x: 0,    y: 410, w: 960,  h: 40, type: 'ground' }, // Section 1 & 2 Floor
        { x: 1080, y: 410, w: 680,  h: 40, type: 'ground' }, // Section 3 Floor (after 120px pit)
        { x: 1900, y: 410, w: 700,  h: 40, type: 'ground' }, // Section 4 Floor (after 140px pit)

        // --- Section 1 (0 - 650px): Introductory Steps & First Patrol ---
        { x: 230,  y: 330, w: 120,  h: 18, type: 'platform' },
        { x: 430,  y: 265, w: 140,  h: 18, type: 'platform' },

        // --- Section 2 (650 - 1100px): Low Crouch Tunnel & Upper Route ---
        { x: 660,  y: 356, w: 220,  h: 22, type: 'overhang' },
        { x: 690,  y: 230, w: 160,  h: 18, type: 'platform' }, // Upper bypass platform

        // --- Section 3 (1100 - 1800px): Pit Crossing & Multi-Tier Platforms ---
        { x: 1180, y: 325, w: 130,  h: 18, type: 'platform' },
        { x: 1390, y: 255, w: 150,  h: 18, type: 'platform' },
        { x: 1610, y: 315, w: 120,  h: 18, type: 'platform' },

        // --- Section 4 (1900 - 2600px): Final Gauntlet & Crouch Gate ---
        { x: 2020, y: 330, w: 130,  h: 18, type: 'platform' },
        { x: 2220, y: 356, w: 150,  h: 22, type: 'overhang' }, // Final crouch gate
        { x: 2235, y: 245, w: 120,  h: 18, type: 'platform' }  // High platform above final gate
    ],
    enemies: [
        // Enemy 1: Patrols Section 1 floor beneath the introductory platforms
        { x: 320,  y: 378, w: 32, h: 32, minX: 220,  maxX: 580,  speed: 2.0, dir: 1 },
        // Enemy 2: Patrols Section 2 upper bypass platform
        { x: 700,  y: 198, w: 28, h: 32, minX: 690,  maxX: 850,  speed: 1.5, dir: 1 },
        // Enemy 3: Patrols Section 3 main floor beneath multi-tier platforms
        { x: 1260, y: 378, w: 32, h: 32, minX: 1140, maxX: 1560, speed: 2.4, dir: -1 },
        // Enemy 4: Guards the final stretch after the second crouch gate
        { x: 2390, y: 378, w: 32, h: 32, minX: 2375, maxX: 2475, speed: 1.7, dir: -1 },
        // Enemy 5: Flies through the second section
        { type: 'flying', x: 760, y: 280, w: 36, h: 24, minX: 670, maxX: 920, speed: 1.7, dir: -1, bobAmplitude: 10, bobSpeed: 0.08 },
        // Enemy 6: Patrols and randomly hops along the section 3 floor
        { type: 'jumper', x: 1660, y: 378, w: 30, h: 32, minX: 1560, maxX: 1760, speed: 1.6, dir: 1 }
    ]
};