// Game setup
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = 800;
canvas.height = 600;

// Game state
let gameState = 'menu';
let score = 0;
let highScore = localStorage.getItem('spaceInvadersHighScore') || 0;
let lives = 3;
let level = 1;

// Sound effects using Web Audio API
let audioContext;
let sounds = {};

function initAudio() {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();

    // Create sound effects
    sounds.shoot = () => playSound(200, 0.1, 'square', 0.02);
    sounds.explosion = () => playSound(150, 0.2, 'sawtooth', 0.05);
    sounds.playerHit = () => playSound(100, 0.3, 'triangle', 0.1);
}

function playSound(frequency, duration, type = 'square', fadeTime = 0.01) {
    if (!audioContext) return;

    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.value = frequency;
    oscillator.type = type;

    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + duration);
}

// Player class
class Player {
    constructor() {
        this.width = 60;
        this.height = 40;
        this.x = canvas.width / 2 - this.width / 2;
        this.y = canvas.height - 80;
        this.speed = 5;
        this.canShoot = true;
        this.shootCooldown = 300;
    }

    draw() {
        ctx.fillStyle = '#0f0';
        // Draw base
        ctx.fillRect(this.x, this.y + 20, this.width, 20);
        // Draw cannon
        ctx.fillRect(this.x + this.width/2 - 5, this.y, 10, 25);
        // Draw top
        ctx.fillRect(this.x + this.width/2 - 15, this.y + 10, 30, 15);
    }

    moveLeft() {
        this.x = Math.max(10, this.x - this.speed);
    }

    moveRight() {
        this.x = Math.min(canvas.width - this.width - 10, this.x + this.speed);
    }

    shoot() {
        if (this.canShoot && bullets.length < 3) {
            bullets.push(new Bullet(this.x + this.width / 2, this.y, -8, 'player'));
            if (sounds.shoot) sounds.shoot();
            this.canShoot = false;
            setTimeout(() => this.canShoot = true, this.shootCooldown);
        }
    }
}

// Alien class
class Alien {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.width = 35;
        this.height = 25;
        this.type = type;
        this.points = type === 'small' ? 30 : type === 'medium' ? 20 : 10;
        this.animFrame = 0;
    }

    draw() {
        ctx.fillStyle = '#0f0';

        // Different shapes for different alien types
        if (this.type === 'small') {
            // Small alien (squid-like)
            ctx.fillRect(this.x + 10, this.y, 15, 10);
            ctx.fillRect(this.x + 5, this.y + 10, 25, 10);
            // Tentacles animation
            if (this.animFrame === 0) {
                ctx.fillRect(this.x, this.y + 20, 5, 5);
                ctx.fillRect(this.x + 30, this.y + 20, 5, 5);
            } else {
                ctx.fillRect(this.x + 5, this.y + 20, 5, 5);
                ctx.fillRect(this.x + 25, this.y + 20, 5, 5);
            }
        } else if (this.type === 'medium') {
            // Medium alien (crab-like)
            ctx.fillRect(this.x + 5, this.y, 25, 10);
            ctx.fillRect(this.x, this.y + 10, 35, 10);
            // Legs animation
            if (this.animFrame === 0) {
                ctx.fillRect(this.x, this.y + 20, 5, 5);
                ctx.fillRect(this.x + 30, this.y + 20, 5, 5);
            } else {
                ctx.fillRect(this.x + 10, this.y + 20, 5, 5);
                ctx.fillRect(this.x + 20, this.y + 20, 5, 5);
            }
        } else {
            // Large alien (octopus-like)
            ctx.fillRect(this.x + 10, this.y, 15, 8);
            ctx.fillRect(this.x + 5, this.y + 8, 25, 8);
            ctx.fillRect(this.x, this.y + 16, 35, 8);
            // Arms animation
            if (this.animFrame === 0) {
                ctx.fillRect(this.x - 5, this.y + 12, 5, 5);
                ctx.fillRect(this.x + 35, this.y + 12, 5, 5);
            }
        }
    }

    animate() {
        this.animFrame = (this.animFrame + 1) % 2;
    }
}

// Bullet class
class Bullet {
    constructor(x, y, speed, owner) {
        this.x = x;
        this.y = y;
        this.width = 4;
        this.height = 10;
        this.speed = speed;
        this.owner = owner;
    }

    update() {
        this.y += this.speed;
    }

    draw() {
        ctx.fillStyle = this.owner === 'player' ? '#fff' : '#f00';
        ctx.fillRect(this.x - this.width/2, this.y, this.width, this.height);
    }

    isOffScreen() {
        return this.y < 0 || this.y > canvas.height;
    }
}

// Game variables
const player = new Player();
let aliens = [];
let bullets = [];
let alienBullets = [];
let alienDirection = 1;
let alienSpeed = 0.5;
let alienDropDistance = 30;
let lastAlienShot = 0;
let alienShootInterval = 2000;
let animationTimer = 0;

// Keyboard input
const keys = {};
document.addEventListener('keydown', (e) => {
    keys[e.code] = true;

    // Start game on Enter
    if (e.code === 'Enter') {
        if (gameState === 'menu' || gameState === 'gameOver') {
            if (!audioContext) initAudio();
            startGame();
        }
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

// Initialize aliens
function createAliens() {
    aliens = [];
    for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 11; col++) {
            const type = row === 0 ? 'small' : row < 3 ? 'medium' : 'large';
            aliens.push(new Alien(
                100 + col * 50,
                50 + row * 40,
                type
            ));
        }
    }
}

// Start game
function startGame() {
    gameState = 'playing';
    score = 0;
    lives = 3;
    bullets = [];
    alienBullets = [];
    alienSpeed = 0.5 + (level - 1) * 0.2;
    createAliens();
    updateUI();
}

// Update UI
function updateUI() {
    document.getElementById('score').textContent = score;
    document.getElementById('highScore').textContent = highScore;
    document.getElementById('lives').textContent = lives;
}

// Collision detection
function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

// Update game
function update() {
    if (gameState !== 'playing') return;

    // Player movement
    if (keys['ArrowLeft']) {
        player.moveLeft();
    }
    if (keys['ArrowRight']) {
        player.moveRight();
    }
    if (keys['Space']) {
        player.shoot();
    }

    // Update bullets
    bullets = bullets.filter(bullet => {
        bullet.update();
        if (bullet.isOffScreen()) return false;

        // Check collision with aliens
        for (let i = 0; i < aliens.length; i++) {
            if (checkCollision(bullet, aliens[i])) {
                score += aliens[i].points;
                if (score > highScore) {
                    highScore = score;
                    localStorage.setItem('spaceInvadersHighScore', highScore);
                }
                updateUI();
                aliens.splice(i, 1);
                if (sounds.explosion) sounds.explosion();

                // Check if all aliens destroyed
                if (aliens.length === 0) {
                    level++;
                    setTimeout(() => startGame(), 1500);
                }
                return false;
            }
        }
        return true;
    });

    // Update alien bullets
    alienBullets = alienBullets.filter(bullet => {
        bullet.update();
        if (bullet.isOffScreen()) return false;

        // Check collision with player
        if (checkCollision(bullet, player)) {
            lives--;
            updateUI();
            if (sounds.playerHit) sounds.playerHit();

            if (lives <= 0) {
                gameState = 'gameOver';
            }
            return false;
        }
        return true;
    });

    // Move aliens
    if (aliens.length > 0) {
        let hitEdge = false;

        // Check if any alien hits the edge
        for (let alien of aliens) {
            alien.x += alienSpeed * alienDirection;

            if ((alien.x <= 10 && alienDirection === -1) ||
                (alien.x + alien.width >= canvas.width - 10 && alienDirection === 1)) {
                hitEdge = true;
            }

            // Check if aliens reached player
            if (alien.y + alien.height > player.y) {
                gameState = 'gameOver';
            }
        }

        // Drop down and reverse direction
        if (hitEdge) {
            alienDirection *= -1;
            aliens.forEach(alien => {
                alien.y += alienDropDistance;
            });
            alienSpeed *= 1.05; // Speed up slightly
        }

        // Animate aliens
        animationTimer++;
        if (animationTimer % 60 === 0) {
            aliens.forEach(alien => alien.animate());
        }

        // Alien shooting
        const now = Date.now();
        if (now - lastAlienShot > alienShootInterval) {
            const shootingAliens = aliens.filter(alien => {
                // Only aliens in the front row can shoot
                return !aliens.some(other =>
                    other.x === alien.x && other.y > alien.y
                );
            });

            if (shootingAliens.length > 0) {
                const shooter = shootingAliens[Math.floor(Math.random() * shootingAliens.length)];
                alienBullets.push(new Bullet(
                    shooter.x + shooter.width / 2,
                    shooter.y + shooter.height,
                    4,
                    'alien'
                ));
            }
            lastAlienShot = now;
            alienShootInterval = 1000 + Math.random() * 2000; // Random interval
        }
    }
}

// Draw game
function draw() {
    // Clear canvas
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (gameState === 'menu') {
        ctx.fillStyle = '#0f0';
        ctx.font = '48px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SPACE INVADERS', canvas.width / 2, 200);
        ctx.font = '24px monospace';
        ctx.fillText('Press ENTER to Start', canvas.width / 2, 300);
        ctx.font = '18px monospace';
        ctx.fillText('Arrow Keys: Move | Spacebar: Shoot', canvas.width / 2, 400);
    } else if (gameState === 'playing') {
        // Draw player
        player.draw();

        // Draw aliens
        aliens.forEach(alien => alien.draw());

        // Draw bullets
        bullets.forEach(bullet => bullet.draw());
        alienBullets.forEach(bullet => bullet.draw());

        // Draw level indicator
        ctx.fillStyle = '#0f0';
        ctx.font = '16px monospace';
        ctx.textAlign = 'left';
        ctx.fillText('LEVEL ' + level, 10, 30);
    } else if (gameState === 'gameOver') {
        ctx.fillStyle = '#0f0';
        ctx.font = '48px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('GAME OVER', canvas.width / 2, 200);
        ctx.font = '24px monospace';
        ctx.fillText('Final Score: ' + score, canvas.width / 2, 300);
        ctx.fillText('Press ENTER to Play Again', canvas.width / 2, 400);
    }
}

// Game loop
function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// Initialize
updateUI();
gameLoop();