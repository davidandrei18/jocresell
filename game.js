// ================================================
// RESELLER RUN - Prototip avansat
// ================================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resize() {
  const c = document.getElementById('game-container');
  canvas.width = c.clientWidth;
  canvas.height = c.clientHeight;
}
window.addEventListener('resize', resize);
resize();

// ---------- PERSISTENT DATA ----------
let totalCoins = 0;
let ownedSneakers = [];
let diceCount = 0;

try {
  const save = JSON.parse(localStorage.getItem('resellerRun') || '{}');
  totalCoins = save.coins || 0;
  ownedSneakers = save.sneakers || [];
  diceCount = save.dice || 0;
} catch(e) {}

function saveGame() {
  localStorage.setItem('resellerRun', JSON.stringify({
    coins: totalCoins,
    sneakers: ownedSneakers,
    dice: diceCount
  }));
  document.getElementById('menu-coins').textContent = totalCoins;
  document.getElementById('menu-sneakers').textContent = ownedSneakers.length;
}

// ---------- STATE ----------
let gameState = 'menu';
let score = 0;
let distance = 0;
let runCoins = 0;
let speed = 6;
let baseSpeed = 6;
let lane = 1;
let playerY = 0;
let isJumping = false;
let jumpVelocity = 0;
let gravity = 0.85;
let invincible = false;
let magnet = false;
let currentDistrict = 0;
let frame = 0;
let activeSneaker = null;

const districts = [
  { name: 'CENTRU',     bg: '#12182a', road: '#1e2a3a', accent: '#4a9eff', building: '#1a2438' },
  { name: 'NORD',       bg: '#121a14', road: '#1e2a1e', accent: '#4aff9e', building: '#1a2a1c' },
  { name: 'VEST',       bg: '#1a121a', road: '#2a1e2a', accent: '#ff4a9e', building: '#2a1a2a' },
  { name: 'MALU ROSU',  bg: '#1a1010', road: '#2a1818', accent: '#ff4444', building: '#2a1414' }
];

const lanePositions = [];
let obstacles = [];
let collectibles = [];
let particles = [];

// Skins
const skins = [
  { id: 0, name: 'Principal Auriu-Negru', icon: '🏃‍♂️', price: 0,   owned: true,  color: '#ffd700' },
  { id: 1, name: 'Eu',                    icon: '😎',   price: 120, owned: false, color: '#4a9eff' },
  { id: 2, name: 'Geabi',                 icon: '🧢',   price: 150, owned: false, color: '#ff4a9e' },
  { id: 3, name: 'Pengu',                 icon: '🐧',   price: 180, owned: false, color: '#4aff9e' },
  { id: 4, name: 'Daria',                 icon: '💃',   price: 200, owned: false, color: '#ff9e4a' },
  { id: 5, name: 'Irina',                 icon: '✨',   price: 220, owned: false, color: '#c44aff' }
];
let currentSkin = 0;
let negotiatingSkin = null;
let dealerMood = 70;
let negRound = 1;
let blockedSkins = {};

const drinks = {
  apa:   { name: 'Apă',        boost: 1.12, duration: 200, color: '#4af', inv: false, magnet: false },
  bere:  { name: 'Bere 5%',    boost: 1.28, duration: 260, color: '#fa4', inv: false, magnet: true  },
  vin:   { name: 'Vin 15%',    boost: 1.45, duration: 320, color: '#a4f', inv: true,  magnet: false },
  tuica: { name: 'Țuică 30%',  boost: 1.75, duration: 400, color: '#f44', inv: true,  magnet: true  }
};
let activePower = null;
let powerTimer = 0;

// Sneakers pool
const sneakerPool = [
  { id: 'gold',   name: 'Adidași Aurii',      icon: '👟', power: 'Viteză +15%',     effect: { speed: 1.15 } },
  { id: 'magnet', name: 'Adidași Magnet',     icon: '🧲', power: 'Magnet permanent', effect: { magnet: true } },
  { id: 'jump',   name: 'Adidași Salt',       icon: '⬆️', power: 'Salt mai mare',   effect: { jump: 1.3 } },
  { id: 'shield', name: 'Adidași Scut',       icon: '🛡️', power: '1 viață extra',   effect: { shield: 1 } },
  { id: 'lucky',  name: 'Adidași Norocoși',   icon: '🍀', power: 'Mai mulți bani',  effect: { coinMult: 1.5 } },
  { id: 'black',  name: 'Adidași Negru-Auriu',icon: '🖤', power: 'Toate bonusurile', effect: { speed: 1.1, magnet: true, jump: 1.15 } }
];

// ---------- INPUT ----------
let touchStartX = 0, touchStartY = 0;

document.addEventListener('keydown', e => {
  if (gameState !== 'playing') return;
  if (e.key === 'ArrowLeft' || e.key === 'a') changeLane(-1);
  if (e.key === 'ArrowRight' || e.key === 'd') changeLane(1);
  if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') jump();
  if (e.key === 'ArrowDown' || e.key === 's') slide();
});

canvas.addEventListener('touchstart', e => {
  e.preventDefault();
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, { passive: false });

canvas.addEventListener('touchend', e => {
  if (gameState !== 'playing') return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  if (Math.abs(dx) > Math.abs(dy)) {
    if (dx > 35) changeLane(1);
    else if (dx < -35) changeLane(-1);
  } else {
    if (dy < -35) jump();
    else if (dy > 35) slide();
  }
}, { passive: false });

function changeLane(dir) {
  lane = Math.max(0, Math.min(2, lane + dir));
}

function jump() {
  if (!isJumping && playerY >= 0) {
    isJumping = true;
    const mult = (activeSneaker && activeSneaker.effect.jump) ? activeSneaker.effect.jump : 1;
    jumpVelocity = -15 * mult;
  }
}

function slide() {
  if (!isJumping) {
    player.height = 38;
    setTimeout(() => { player.height = 70; }, 380);
  }
}

const player = { width: 48, height: 70 };

// ---------- SCREENS ----------
const screens = {
  start: document.getElementById('start-screen'),
  negotiate: document.getElementById('negotiate-screen'),
  skins: document.getElementById('skins-screen'),
  dice: document.getElementById('dice-screen'),
  gameover: document.getElementById('gameover-screen'),
  pause: document.getElementById('pause-screen'),
  hud: document.getElementById('hud')
};

function showScreen(name) {
  Object.values(screens).forEach(s => s && s.classList.add('hidden'));
  if (screens[name]) screens[name].classList.remove('hidden');
}

// Buttons
document.getElementById('btn-start').onclick = startGame;
document.getElementById('btn-skins').onclick = openSkins;
document.getElementById('btn-dice').onclick = openDice;
document.getElementById('btn-back-skins').onclick = () => { showScreen('start'); gameState = 'menu'; };
document.getElementById('btn-back-dice').onclick = () => { showScreen('start'); gameState = 'menu'; };
document.getElementById('btn-retry').onclick = startGame;
document.getElementById('btn-menu').onclick = () => { showScreen('start'); gameState = 'menu'; saveGame(); };
document.getElementById('btn-pause').onclick = () => {
  if (gameState === 'playing') {
    gameState = 'paused';
    showScreen('pause');
  }
};
document.getElementById('btn-resume').onclick = () => {
  gameState = 'playing';
  showScreen('hud');
  requestAnimationFrame(loop);
};
document.getElementById('btn-quit').onclick = () => {
  gameState = 'menu';
  showScreen('start');
  saveGame();
};

document.getElementById('btn-offer').onclick = makeOffer;
document.getElementById('btn-details').onclick = showDetails;
document.getElementById('btn-cancel-neg').onclick = cancelNegotiate;

document.getElementById('offer-slider').oninput = e => {
  document.getElementById('your-offer').textContent = e.target.value;
};

document.getElementById('btn-buy-dice').onclick = buyDice;
document.getElementById('btn-roll').onclick = rollDice;

// ---------- GAME ----------
function startGame() {
  score = 0;
  distance = 0;
  runCoins = 0;
  speed = baseSpeed;
  lane = 1;
  playerY = 0;
  isJumping = false;
  invincible = false;
  magnet = false;
  activePower = null;
  powerTimer = 0;
  obstacles = [];
  collectibles = [];
  particles = [];
  currentDistrict = 0;
  frame = 0;

  if (activeSneaker && activeSneaker.effect.magnet) magnet = true;

  updateLanePositions();
  gameState = 'playing';
  showScreen('hud');
  updateHUD();
  requestAnimationFrame(loop);
}

function updateLanePositions() {
  const w = canvas.width;
  const center = w / 2;
  const gap = w * 0.27;
  lanePositions[0] = center - gap;
  lanePositions[1] = center;
  lanePositions[2] = center + gap;
}

// ---------- SKINS & NEGOTIATION ----------
function openSkins() {
  const list = document.getElementById('skins-list');
  list.innerHTML = '';
  skins.forEach(skin => {
    const blocked = blockedSkins[skin.id] && Date.now() < blockedSkins[skin.id];
    const card = document.createElement('div');
    card.className = 'skin-card' + (skin.owned ? ' owned' : '') + (blocked ? ' locked' : '');
    card.innerHTML = `
      <div class="icon">${skin.icon}</div>
      <div class="name">${skin.name}</div>
      <div class="price">${skin.owned ? '✓ DEȚINUT' : (blocked ? 'BLOCAT' : skin.price + ' 💰')}</div>
    `;
    card.onclick = () => {
      if (skin.owned) {
        currentSkin = skin.id;
        alert('Echipat: ' + skin.name);
      } else if (blocked) {
        const left = Math.ceil((blockedSkins[skin.id] - Date.now()) / 60000);
        alert(`Dealer-ul e încă enervat. Mai așteaptă ~${left} min.`);
      } else {
        startNegotiate(skin);
      }
    };
    list.appendChild(card);
  });
  showScreen('skins');
  gameState = 'menu';
}

function startNegotiate(skin) {
  negotiatingSkin = { ...skin };
  dealerMood = 60 + Math.floor(Math.random() * 30);
  negRound = 1;
  updateDealerUI();
  document.getElementById('skin-icon').textContent = skin.icon;
  document.getElementById('skin-name').textContent = skin.name;
  document.getElementById('asked-price').textContent = skin.price;
  document.getElementById('offer-slider').max = Math.floor(skin.price * 1.1);
  document.getElementById('offer-slider').value = Math.floor(skin.price * 0.45);
  document.getElementById('your-offer').textContent = document.getElementById('offer-slider').value;
  document.getElementById('dealer-message').textContent = getDealerGreeting();
  document.getElementById('neg-round').textContent = negRound;
  gameState = 'negotiate';
  showScreen('negotiate');
}

function updateDealerUI() {
  const face = document.getElementById('dealer-face');
  const moodText = document.getElementById('dealer-mood-text');
  if (dealerMood > 75) { face.textContent = '😏'; moodText.textContent = 'Bună'; moodText.style.color = '#4f4'; }
  else if (dealerMood > 45) { face.textContent = '😐'; moodText.textContent = 'Neutru'; moodText.style.color = '#aaa'; }
  else if (dealerMood > 25) { face.textContent = '😒'; moodText.textContent = 'Iritat'; moodText.style.color = '#fa4'; }
  else { face.textContent = '😡'; moodText.textContent = 'Furios'; moodText.style.color = '#f44'; }
}

function getDealerGreeting() {
  const g = ['Hai, spune cât dai...', 'Nu am toată ziua.', 'Skin-ul ăsta e rar, nu te juca.', 'Fă-mi o ofertă serioasă.'];
  return g[Math.floor(Math.random() * g.length)];
}

function makeOffer() {
  if (!negotiatingSkin) return;
  const offer = parseInt(document.getElementById('offer-slider').value);
  const asked = negotiatingSkin.price;
  const ratio = offer / asked;
  const msg = document.getElementById('dealer-message');
  negRound++;
  document.getElementById('neg-round').textContent = Math.min(negRound, 5);

  if (ratio < 0.32) {
    dealerMood -= 40;
    updateDealerUI();
    msg.textContent = 'Bă, glumești?! 30 de minute nu mai vorbim de skin-ul ăsta!';
    msg.style.color = '#f44';
    blockedSkins[negotiatingSkin.id] = Date.now() + 30 * 60 * 1000;
    setTimeout(cancelNegotiate, 2000);
    return;
  }

  if (ratio >= 0.82 || (ratio >= 0.7 && dealerMood > 70)) {
    if (totalCoins >= offer) {
      msg.textContent = 'Bine, e a ta! 🤝 Hai cu banii.';
      msg.style.color = '#4f4';
      const realSkin = skins.find(s => s.id === negotiatingSkin.id);
      realSkin.owned = true;
      totalCoins -= offer;
      saveGame();
      setTimeout(() => {
        cancelNegotiate();
        openSkins();
      }, 1400);
    } else {
      msg.textContent = 'N-ai destui bani, băiatule. Du-te și mai aleargă.';
      msg.style.color = '#fa0';
      dealerMood -= 10;
      updateDealerUI();
    }
    return;
  }

  dealerMood += (ratio > 0.55 ? 8 : -12);
  dealerMood = Math.max(5, Math.min(100, dealerMood));
  updateDealerUI();

  const counter = Math.floor(asked * (0.68 + Math.random() * 0.18));
  negotiatingSkin.price = counter;
  document.getElementById('asked-price').textContent = counter;

  if (negRound >= 5) {
    msg.textContent = 'Ultima ofertă. Ieși sau lași.';
    msg.style.color = '#fa0';
  } else if (dealerMood < 30) {
    msg.textContent = `Îți fac ${counter}, dar începi să mă enervezi...`;
    msg.style.color = '#f84';
  } else {
    msg.textContent = `Îți fac ${counter}. Ce zici?`;
    msg.style.color = '#ff0';
  }
}

function showDetails() {
  const msg = document.getElementById('dealer-message');
  const details = [
    'Material premium, cusături aurii, animație specială la săritură.',
    'Culori: negru mat + accente aurii. Rare drop.',
    'Vine cu trail de particule când alergi cu power-up.',
    'Ediție limitată de cartier. Nu se mai face.'
  ];
  msg.textContent = details[Math.floor(Math.random() * details.length)];
  msg.style.color = '#4af';
  dealerMood += 3;
  updateDealerUI();
}

function cancelNegotiate() {
  negotiatingSkin = null;
  gameState = 'menu';
  showScreen('start');
}

// ---------- DICE & SNEAKERS ----------
function openDice() {
  document.getElementById('dice-result').textContent = diceCount > 0 ? '🎲 ×' + diceCount : '?';
  document.getElementById('btn-roll').disabled = diceCount <= 0;
  renderSneakers();
  showScreen('dice');
  gameState = 'menu';
}

function buyDice() {
  if (totalCoins < 40) {
    alert('Nu ai destui bani (40 💰).');
    return;
  }
  totalCoins -= 40;
  diceCount++;
  saveGame();
  document.getElementById('btn-roll').disabled = false;
  document.getElementById('dice-result').textContent = '🎲 ×' + diceCount;
}

function rollDice() {
  if (diceCount <= 0) return;
  diceCount--;
  saveGame();
  document.getElementById('btn-roll').disabled = diceCount <= 0;

  const result = document.getElementById('dice-result');
  result.textContent = '...';
  setTimeout(() => {
    const roll = Math.floor(Math.random() * 6) + 1;
    result.textContent = roll;

    let won = null;
    if (roll >= 5) {
      const rare = sneakerPool.filter(s => ['black','lucky','shield'].includes(s.id));
      won = rare[Math.floor(Math.random() * rare.length)];
    } else if (roll >= 3) {
      const common = sneakerPool.filter(s => s.id !== 'black');
      won = common[Math.floor(Math.random() * common.length)];
    }

    if (won) {
      if (!ownedSneakers.find(s => s.id === won.id)) {
        ownedSneakers.push(won);
        saveGame();
        alert(`Ai câștigat: ${won.name}!\n${won.power}`);
      } else {
        alert(`Ai dat ${roll}. Ai deja ${won.name}. +25 💰 consolare.`);
        totalCoins += 25;
        saveGame();
      }
    } else {
      alert(`Ai dat ${roll}. Nimic de data asta...`);
    }
    renderSneakers();
    document.getElementById('dice-result').textContent = diceCount > 0 ? '🎲 ×' + diceCount : '?';
  }, 600);
}

function renderSneakers() {
  const list = document.getElementById('sneakers-list');
  list.innerHTML = '';
  if (ownedSneakers.length === 0) {
    list.innerHTML = '<p style="grid-column:1/-1;color:#666">Niciun adidaș încă. Dă zaruri!</p>';
    return;
  }
  ownedSneakers.forEach(s => {
    const card = document.createElement('div');
    card.className = 'sneaker-card' + (activeSneaker && activeSneaker.id === s.id ? ' owned' : '');
    card.innerHTML = `
      <div class="icon">${s.icon}</div>
      <div class="name">${s.name}</div>
      <div class="power">${s.power}</div>
    `;
    card.onclick = () => {
      activeSneaker = s;
      alert('Echipat: ' + s.name);
      renderSneakers();
    };
    list.appendChild(card);
  });
}

// ---------- SPAWN & UPDATE ----------
function spawnObstacle() {
  obstacles.push({
    lane: Math.floor(Math.random() * 3),
    y: -90,
    type: Math.random() > 0.65 ? 'car' : 'trash'
  });
}

function spawnCollectible() {
  const r = Math.random();
  let type = 'coin';
  if (r > 0.93) type = 'tuica';
  else if (r > 0.86) type = 'vin';
  else if (r > 0.74) type = 'bere';
  else if (r > 0.62) type = 'apa';

  collectibles.push({
    lane: Math.floor(Math.random() * 3),
    y: -40,
    type,
    collected: false
  });
}

function update() {
  frame++;
  const coinMult = (activeSneaker && activeSneaker.effect.coinMult) || 1;
  distance += speed * 0.16;
  score = Math.floor(distance) + Math.floor(runCoins * 5 * coinMult);

  currentDistrict = Math.min(3, Math.floor(distance / 380));
  speed = baseSpeed + Math.min(9, distance / 450);
  if (activeSneaker && activeSneaker.effect.speed) speed *= activeSneaker.effect.speed;

  if (isJumping) {
    jumpVelocity += gravity;
    playerY += jumpVelocity;
    if (playerY >= 0) {
      playerY = 0;
      isJumping = false;
    }
  }

  if (activePower) {
    powerTimer--;
    if (powerTimer <= 0) {
      activePower = null;
      invincible = false;
      if (!(activeSneaker && activeSneaker.effect.magnet)) magnet = false;
    }
  }

  if (frame % 52 === 0) spawnObstacle();
  if (frame % 32 === 0) spawnCollectible();

  const move = speed;
  obstacles.forEach(o => o.y += move);
  collectibles.forEach(c => c.y += move);
  obstacles = obstacles.filter(o => o.y < canvas.height + 120);
  collectibles = collectibles.filter(c => c.y < canvas.height + 60 && !c.collected);

  const px = lanePositions[lane];
  const py = canvas.height * 0.72 + playerY;

  if (!invincible) {
    for (const o of obstacles) {
      const ox = lanePositions[o.lane];
      if (Math.abs(ox - px) < 42 && Math.abs(o.y - py) < 52) {
        gameOver();
        return;
      }
    }
  }

  for (const c of collectibles) {
    if (c.collected) continue;
    const cx = lanePositions[c.lane];
    const range = magnet ? 130 : 48;
    if (Math.hypot(cx - px, c.y - py) < range) {
      c.collected = true;
      if (c.type === 'coin') {
        runCoins += 1;
        totalCoins += 1;
        spawnParticle(cx, c.y, '#ffd700');
      } else {
        activatePower(c.type);
        spawnParticle(cx, c.y, drinks[c.type].color);
      }
    }
  }

  updateHUD();
}

function activatePower(type) {
  const d = drinks[type];
  activePower = d;
  powerTimer = d.duration;
  invincible = d.inv;
  if (d.magnet) magnet = true;
}

function spawnParticle(x, y, color) {
  for (let i = 0; i < 7; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 7,
      vy: (Math.random() - 0.5) * 7 - 1,
      life: 28,
      color
    });
  }
}

function gameOver() {
  gameState = 'gameover';
  totalCoins += runCoins;
  saveGame();
  document.getElementById('final-score').textContent = score;
  document.getElementById('final-distance').textContent = Math.floor(distance);
  document.getElementById('final-district').textContent = districts[currentDistrict].name;
  showScreen('gameover');
}

function updateHUD() {
  document.getElementById('score').textContent = score;
  document.getElementById('distance').textContent = Math.floor(distance);
  document.getElementById('district-name').textContent = districts[currentDistrict].name;
  const p = document.getElementById('powerup-display');
  if (activePower) {
    p.textContent = activePower.name;
    p.style.color = activePower.color;
  } else {
    p.textContent = '';
  }
}

// ---------- DRAW ----------
function draw() {
  const d = districts[currentDistrict];
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = d.bg;
  ctx.fillRect(0, 0, w, h);

  // buildings
  ctx.fillStyle = d.building;
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0;
    const bx = side ? 0 : w * 0.82;
    const by = ((i * 160) - (frame * speed * 0.35) % 1600);
    const bw = w * 0.18;
    const bh = 130 + (i % 3) * 20;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = d.accent + '33';
    for (let wy = 15; wy < bh - 20; wy += 28) {
      ctx.fillRect(bx + 12, by + wy, 14, 14);
      ctx.fillRect(bx + bw - 28, by + wy, 14, 14);
    }
    ctx.fillStyle = d.accent + '66';
    ctx.fillRect(bx + 8, by + bh * 0.55, 35, 12);
    ctx.fillStyle = d.building;
  }

  // road
  ctx.fillStyle = d.road;
  ctx.fillRect(w * 0.18, 0, w * 0.64, h);

  // lanes
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 4;
  ctx.setLineDash([28, 22]);
  const off = (frame * speed * 0.9) % 50;
  for (let i = 1; i < 3; i++) {
    const x = lanePositions[0] + (lanePositions[2] - lanePositions[0]) * (i / 2);
    ctx.beginPath();
    ctx.moveTo(x, -30 + off);
    ctx.lineTo(x, h + 30);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // collectibles
  for (const c of collectibles) {
    if (c.collected) continue;
    const x = lanePositions[c.lane];
    const y = c.y;
    if (c.type === 'coin') {
      ctx.beginPath();
      ctx.fillStyle = '#ffd700';
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a67c00';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('$', x - 4, y + 4);
    } else {
      ctx.fillStyle = drinks[c.type].color;
      ctx.beginPath();
      ctx.roundRect(x - 11, y - 16, 22, 32, 5);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(c.type[0].toUpperCase(), x - 4, y + 3);
    }
  }

  // obstacles
  for (const o of obstacles) {
    const x = lanePositions[o.lane];
    const y = o.y;
    if (o.type === 'car') {
      ctx.fillStyle = '#b33';
      ctx.fillRect(x - 26, y - 22, 52, 48);
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(x - 18, y - 12, 36, 18);
      ctx.fillStyle = '#ddd';
      ctx.fillRect(x - 22, y + 18, 12, 6);
      ctx.fillRect(x + 10, y + 18, 12, 6);
    } else {
      ctx.fillStyle = '#4a4a4a';
      ctx.fillRect(x - 20, y - 18, 40, 36);
      ctx.fillStyle = '#2a2a2a';
      ctx.fillRect(x - 12, y - 8, 24, 18);
    }
  }

  // player
  const px = lanePositions[lane];
  const py = h * 0.72 + playerY;
  const skin = skins[currentSkin];

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(px, h * 0.72 + 32, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = skin.color;
  ctx.fillRect(px - 20, py - 48, 40, 52);

  ctx.beginPath();
  ctx.fillStyle = '#e8b88a';
  ctx.arc(px, py - 58, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#111';
  ctx.fillRect(px - 18, py + 4, 16, 11);
  ctx.fillRect(px + 2, py + 4, 16, 11);
  ctx.fillStyle = '#ffd700';
  ctx.fillRect(px - 18, py + 11, 16, 4);
  ctx.fillRect(px + 2, py + 11, 16, 4);

  if (invincible) {
    ctx.strokeStyle = 'rgba(255,220,50,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py - 18, 42, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
    ctx.globalAlpha = p.life / 28;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  particles = particles.filter(p => p.life > 0);
}

function loop() {
  if (gameState !== 'playing') return;
  update();
  draw();
  requestAnimationFrame(loop);
}

// Init
updateLanePositions();
saveGame();
showScreen('start');
console.log('Reseller Run v2 loaded');