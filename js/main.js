import { CONFIG } from './config.js';
import { LEVEL } from './level.js';
import { Player, Enemy } from './entities.js';
import { InputHandler, Camera, Renderer, checkAABB } from './engine.js';

/**
 * ============================================================================
 * MAIN ENGINE LOOP & HUD UPDATES
 * ============================================================================
 */
const canvas = document.getElementById('gameCanvas');
const hudState = document.getElementById('hudState');
const hudLives = document.getElementById('hudLives');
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
const homeScreen = document.getElementById('homeScreen');
const homeMenu = document.getElementById('homeMenu');
const settingsMenu = document.getElementById('settingsMenu');
const startGameBtn = document.getElementById('startGameBtn');
const settingsBtn = document.getElementById('settingsBtn');
const settingsBackBtn = document.getElementById('settingsBackBtn');
const heroColorPreview = document.getElementById('heroColorPreview');

const LIFE_PICKUP_SIZE = 20;
const LIFE_PICKUP_MARGIN = 8;

function createLifePickup() {
    const supports = LEVEL.platforms.filter(plat =>
        (plat.type === 'ground' || plat.type === 'platform') &&
        plat.w >= LIFE_PICKUP_SIZE + LIFE_PICKUP_MARGIN * 2
    );
    if (supports.length === 0) {
        throw new Error('Cannot place life pickup: the level has no suitable platforms.');
    }

    const support = supports[Math.floor(Math.random() * supports.length)];
    return {
        x: support.x + LIFE_PICKUP_MARGIN +
            Math.random() * (support.w - LIFE_PICKUP_SIZE - LIFE_PICKUP_MARGIN * 2),
        y: support.y - LIFE_PICKUP_SIZE,
        w: LIFE_PICKUP_SIZE,
        h: LIFE_PICKUP_SIZE,
        collected: false
    };
}

const player = new Player(LEVEL.spawn.x, LEVEL.spawn.y);
const enemies = LEVEL.enemies.map(cfg => new Enemy(cfg));
const camera = new Camera(CONFIG.canvasWidth, CONFIG.levelWidth);
const renderer = new Renderer(canvas);

let lives = 3;
let lifePickup = createLifePickup();
let gameStarted = false;

function updateLivesHUD() {
    hudLives.textContent = lives;
}

function resetLevel() {
    player.reset(LEVEL.spawn.x, LEVEL.spawn.y);
    enemies.forEach(enemy => enemy.reset());
    camera.reset();
    gameOverOverlay.classList.remove('active');
    stageClearOverlay.classList.remove('active');
}

function resetGame() {
    lives = 3;
    lifePickup = createLifePickup();
    updateLivesHUD();
    resetLevel();
    input.reset();
}

updateLivesHUD();
heroColorPreview.style.backgroundColor = player.color;

startGameBtn.addEventListener('click', () => {
    resetGame();
    gameStarted = true;
    homeScreen.hidden = true;
});

settingsBtn.addEventListener('click', () => {
    homeMenu.hidden = true;
    settingsMenu.hidden = false;
});

settingsBackBtn.addEventListener('click', () => {
    settingsMenu.hidden = true;
    homeMenu.hidden = false;
});

document.querySelectorAll('input[name="heroColor"]').forEach(option => {
    option.addEventListener('change', () => {
        if (!option.checked) return;
        player.color = option.value;
        heroColorPreview.style.backgroundColor = player.color;
    });
});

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
        gameOverReason.innerHTML = `${player.deathReason} No lives remaining. Press <strong>R</strong>, <strong>Space</strong>, or <strong>Enter</strong> to start again.`;
        gameOverOverlay.classList.add('active');
    } else if (player.reachedGoal) {
        stageClearOverlay.classList.add('active');
    }
}

function gameLoop() {
    if (gameStarted) {
        if (!player.isDead && !player.reachedGoal) {
            enemies.forEach(enemy => enemy.update(LEVEL.platforms));
        }
        player.update(input, LEVEL.platforms, enemies, LEVEL.goal);
        if (!player.isDead && !lifePickup.collected && checkAABB(player, lifePickup)) {
            lifePickup.collected = true;
            lives++;
            updateLivesHUD();
        }
        if (player.isDead && lives > 0) {
            lives--;
            updateLivesHUD();
            if (lives > 0) resetLevel();
        }
        camera.update(player);
        renderer.draw(player, LEVEL, enemies, camera, lifePickup);
        updateHUD();
    }

    requestAnimationFrame(gameLoop);
}

window.addEventListener('load', () => {
    gameLoop();
});