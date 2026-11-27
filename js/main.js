import { CONFIG } from './config.js';
import { LEVEL } from './level.js';
import { Player, Enemy } from './entities.js';
import { InputHandler, Camera, Renderer } from './engine.js';

/**
 * ============================================================================
 * MAIN ENGINE LOOP & HUD UPDATES
 * ============================================================================
 */
const canvas = document.getElementById('gameCanvas');
const hudState = document.getElementById('hudState');
const hudPos = document.getElementById('hudPos');
const hudScreenPct = document.getElementById('hudScreenPct');
const hudCamX = document.getElementById('hudCamX');

const minimapPct = document.getElementById('minimapPct');
const minimapCamera = document.getElementById('minimapCamera');
const minimapPlayer = document.getElementById('minimapPlayer');
const minimapGoal = document.getElementById('minimapGoal');

const resetBtn = document.getElementById('resetBtn');
const toggleGuidesBtn = document.getElementById('toggleGuidesBtn');
const gameOverOverlay = document.getElementById('gameOverOverlay');
const gameOverReason = document.getElementById('gameOverReason');
const overlayRestartBtn = document.getElementById('overlayRestartBtn');
const stageClearOverlay = document.getElementById('stageClearOverlay');
const clearRestartBtn = document.getElementById('clearRestartBtn');

const player = new Player(LEVEL.spawn.x, LEVEL.spawn.y);
const enemies = LEVEL.enemies.map(cfg => new Enemy(cfg));
const camera = new Camera(CONFIG.canvasWidth, CONFIG.levelWidth);
const renderer = new Renderer(canvas);

function resetGame() {
    player.reset(LEVEL.spawn.x, LEVEL.spawn.y);
    enemies.forEach(enemy => enemy.reset());
    camera.reset();
    gameOverOverlay.classList.remove('active');
    stageClearOverlay.classList.remove('active');
}

const input = new InputHandler((code) => {
    if (code === 'KeyR' || ((player.isDead || player.reachedGoal) && (code === 'Space' || code === 'Enter'))) {
        resetGame();
        return true;
    }
    return false;
});

// Position static goal marker on minimap
minimapGoal.style.left = `${((LEVEL.goal.x + LEVEL.goal.w / 2) / CONFIG.levelWidth) * 100}%`;

resetBtn.addEventListener('click', resetGame);
overlayRestartBtn.addEventListener('click', resetGame);
clearRestartBtn.addEventListener('click', resetGame);

toggleGuidesBtn.addEventListener('click', () => {
    renderer.showGuides = !renderer.showGuides;
    toggleGuidesBtn.textContent = `Deadzone Guides: ${renderer.showGuides ? 'ON' : 'OFF'}`;
    toggleGuidesBtn.classList.toggle('active-toggle', renderer.showGuides);
});

function updateHUD() {
    hudState.textContent = player.getStateLabel();
    if (player.isDead) {
        hudState.style.color = '#f87171';
    } else if (player.reachedGoal) {
        hudState.style.color = '#facc15';
    } else {
        hudState.style.color = '#38bdf8';
    }

    hudPos.textContent = `${Math.round(player.x)}, ${Math.round(player.y)}`;

    const leftPct = ((player.x - camera.x) / CONFIG.canvasWidth) * 100;
    const rightPct = (((player.x + player.w) - camera.x) / CONFIG.canvasWidth) * 100;
    hudScreenPct.textContent = `${leftPct.toFixed(1)}% – ${rightPct.toFixed(1)}%`;

    const maxCamX = CONFIG.levelWidth - CONFIG.canvasWidth;
    hudCamX.textContent = `${Math.round(camera.x)} / ${maxCamX}`;

    const progressPct = Math.min(100, Math.max(0, Math.round(((player.x + player.w / 2) / CONFIG.levelWidth) * 100)));
    minimapPct.textContent = `${progressPct}%`;
    minimapPlayer.style.left = `${((player.x + player.w / 2) / CONFIG.levelWidth) * 100}%`;
    minimapCamera.style.left = `${(camera.x / CONFIG.levelWidth) * 100}%`;
    minimapCamera.style.width = `${(CONFIG.canvasWidth / CONFIG.levelWidth) * 100}%`;

    if (player.isDead) {
        gameOverReason.innerHTML = `${player.deathReason} Press <strong>R</strong>, <strong>Space</strong>, or <strong>Enter</strong> to retry.`;
        gameOverOverlay.classList.add('active');
    } else if (player.reachedGoal) {
        stageClearOverlay.classList.add('active');
    }
}

function gameLoop() {
    if (!player.isDead && !player.reachedGoal) {
        enemies.forEach(enemy => enemy.update(LEVEL.platforms));
    }
    player.update(input, LEVEL.platforms, enemies, LEVEL.goal);
    camera.update(player);
    renderer.draw(player, LEVEL, enemies, camera);
    updateHUD();

    requestAnimationFrame(gameLoop);
}

window.addEventListener('load', () => {
    gameLoop();
});