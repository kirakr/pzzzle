const ROWS = 7;
const COLS = 8;
const START_HP = 40000;
const STORAGE_KEYS = {
  bestScore: 'academiaMatchDuelBestScore',
  settings: 'academiaMatchDuelSettings'
};

const PIECES = [
  { key: 'star',   src: './assets/piece_star.png'   },
  { key: 'drop',   src: './assets/piece_drop.png'   },
  { key: 'leaf',   src: './assets/piece_leaf.png'   },
  { key: 'flower', src: './assets/piece_flower.png' },
  { key: 'heart',  src: './assets/piece_heart.png'  },
  { key: 'pearl',  src: './assets/piece_pearl.png'  },
  { key: 'gem',    src: './assets/piece_gem.png'    }
];

const HINTS = [
  '同じ絵柄を3つ以上そろえると攻撃！',
  '4個以上で消すと大きなダメージが狙えます。',
  '連鎖が続くほどダメージ倍率が上がります。',
  '盤面が詰まったら自動でシャッフルされます。'
];

const state = {
  board: [],
  playerHP: START_HP,
  enemyHP: START_HP,
  turn: 1,
  score: 0,
  maxCombo: 0,
  lastDamage: 0,
  bestScore: Number(localStorage.getItem(STORAGE_KEYS.bestScore) || 0),
  settings: loadSettings(),
  selected: null,
  busy: false,
  pointer: null,
  hintMove: null,
  firstMoveMade: false,
  tipsIndex: 0,
  tipsTimer: null,
  audioContext: null,
  currentScreen: 'title',
  result: null
};

const els = {
  titleScreen: document.getElementById('titleScreen'),
  battleScreen: document.getElementById('battleScreen'),
  resultScreen: document.getElementById('resultScreen'),
  settingsModal: document.getElementById('settingsModal'),
  bestScoreTitle: document.getElementById('bestScoreTitle'),
  startButton: document.getElementById('startButton'),
  openSettingsButton: document.getElementById('openSettingsButton'),
  closeSettingsButton: document.getElementById('closeSettingsButton'),
  battleSettingsButton: document.getElementById('battleSettingsButton'),
  retryButton: document.getElementById('retryButton'),
  backToTitleButton: document.getElementById('backToTitleButton'),
  board: document.getElementById('board'),
  playerHpFill: document.getElementById('playerHpFill'),
  enemyHpFill: document.getElementById('enemyHpFill'),
  playerHpText: document.getElementById('playerHpText'),
  enemyHpText: document.getElementById('enemyHpText'),
  turnCount: document.getElementById('turnCount'),
  scoreValue: document.getElementById('scoreValue'),
  comboValue: document.getElementById('comboValue'),
  damageValue: document.getElementById('damageValue'),
  tipsText: document.getElementById('tipsText'),
  handHint: document.getElementById('handHint'),
  resultLabel: document.getElementById('resultLabel'),
  resultTitle: document.getElementById('resultTitle'),
  resultMessage: document.getElementById('resultMessage'),
  resultScore: document.getElementById('resultScore'),
  resultTurns: document.getElementById('resultTurns'),
  resultCombo: document.getElementById('resultCombo'),
  resultBest: document.getElementById('resultBest'),
  masterVolume: document.getElementById('masterVolume'),
  masterVolumeValue: document.getElementById('masterVolumeValue'),
  sfxVolume: document.getElementById('sfxVolume'),
  sfxVolumeValue: document.getElementById('sfxVolumeValue'),
  fxIntensity: document.getElementById('fxIntensity'),
  fxIntensityValue: document.getElementById('fxIntensityValue'),
  reduceMotion: document.getElementById('reduceMotion')
};

const cellElements = [];

function loadSettings() {
  const defaults = { masterVolume: 70, sfxVolume: 80, fxIntensity: 75, reduceMotion: false };
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch {
    return defaults;
  }
}

function saveSettings() {
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(state.settings));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, state.settings.reduceMotion ? Math.min(ms, 40) : ms));
}

function showScreen(screen) {
  state.currentScreen = screen;
  els.titleScreen.classList.toggle('active', screen === 'title');
  els.battleScreen.classList.toggle('active', screen === 'battle');
  els.resultScreen.classList.toggle('active', screen === 'result');
}

function formatNumber(n) {
  return Math.max(0, Math.round(n)).toLocaleString('ja-JP');
}

function randomType() {
  return Math.floor(Math.random() * PIECES.length);
}

function cloneBoard(board) {
  return board.map((row) => row.slice());
}

function keyOf(r, c) {
  return `${r}-${c}`;
}

function isAdjacent(a, b) {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}

function swapInBoard(board, a, b) {
  const temp = board[a.r][a.c];
  board[a.r][a.c] = board[b.r][b.c];
  board[b.r][b.c] = temp;
}

function createInitialBoard() {
  let board;
  do {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        let type;
        do {
          type = randomType();
        } while (
          (c >= 2 && board[r][c - 1] === type && board[r][c - 2] === type) ||
          (r >= 2 && board[r - 1][c] === type && board[r - 2][c] === type)
        );
        board[r][c] = type;
      }
    }
  } while (!findPossibleMove(board));
  return board;
}

function collectMatches(board) {
  const map = new Map();
  const runs = [];

  const addRun = (cells) => {
    runs.push(cells);
    cells.forEach((cell) => map.set(keyOf(cell.r, cell.c), cell));
  };

  for (let r = 0; r < ROWS; r++) {
    let run = [{ r, c: 0 }];
    for (let c = 1; c < COLS; c++) {
      if (board[r][c] === board[r][c - 1]) {
        run.push({ r, c });
      } else {
        if (run.length >= 3) addRun(run);
        run = [{ r, c }];
      }
    }
    if (run.length >= 3) addRun(run);
  }

  for (let c = 0; c < COLS; c++) {
    let run = [{ r: 0, c }];
    for (let r = 1; r < ROWS; r++) {
      if (board[r][c] === board[r - 1][c]) {
        run.push({ r, c });
      } else {
        if (run.length >= 3) addRun(run);
        run = [{ r, c }];
      }
    }
    if (run.length >= 3) addRun(run);
  }

  return { cells: [...map.values()], runs };
}

function findPossibleMove(board) {
  const test = cloneBoard(board);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const from = { r, c };
      for (const delta of [[0, 1], [1, 0]]) {
        const nr = r + delta[0];
        const nc = c + delta[1];
        if (nr >= ROWS || nc >= COLS) continue;
        const to = { r: nr, c: nc };
        swapInBoard(test, from, to);
        const has = collectMatches(test).cells.length > 0;
        swapInBoard(test, from, to);
        if (has) return { from, to };
      }
    }
  }
  return null;
}

function initBoardDom() {
  els.board.innerHTML = '';
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      const cell = document.createElement('button');
      cell.className = 'cell';
      cell.type = 'button';
      cell.dataset.r = r;
      cell.dataset.c = c;
      const img = document.createElement('img');
      img.className = 'piece-img';
      img.draggable = false;
      cell.appendChild(img);
      bindCellEvents(cell);
      els.board.appendChild(cell);
      row.push(cell);
    }
    cellElements.push(row);
  }
}

function bindCellEvents(cell) {
  cell.addEventListener('pointerdown', (event) => {
    if (state.busy || state.currentScreen !== 'battle') return;
    ensureAudio();
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    state.pointer = { r, c, startX: event.clientX, startY: event.clientY, moved: false };
    cell.setPointerCapture?.(event.pointerId);
    renderBoard();
  });

  cell.addEventListener('pointermove', (event) => {
    if (!state.pointer || state.busy) return;
    const dx = event.clientX - state.pointer.startX;
    const dy = event.clientY - state.pointer.startY;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
    const dir = Math.abs(dx) > Math.abs(dy)
      ? { r: 0, c: dx > 0 ? 1 : -1 }
      : { r: dy > 0 ? 1 : -1, c: 0 };
    const from = { r: state.pointer.r, c: state.pointer.c };
    const to = { r: from.r + dir.r, c: from.c + dir.c };
    if (to.r < 0 || to.r >= ROWS || to.c < 0 || to.c >= COLS) return;
    state.pointer.moved = true;
    state.selected = null;
    tryMove(from, to);
    state.pointer = null;
  });

  cell.addEventListener('pointerup', () => {
    if (!state.pointer || state.busy) {
      state.pointer = null;
      return;
    }
    const { r, c, moved } = state.pointer;
    state.pointer = null;
    if (!moved) handleTapSelect(r, c);
  });

  cell.addEventListener('pointercancel', () => {
    state.pointer = null;
  });
}

function renderBoard(options = {}) {
  const selected = options.selected ?? state.selected;
  const matchKeys = new Set((options.matching || []).map((cell) => keyOf(cell.r, cell.c)));
  const invalidKeys = new Set((options.invalid || []).map((cell) => keyOf(cell.r, cell.c)));
  const hint = state.hintMove ? keyOf(state.hintMove.from.r, state.hintMove.from.c) : null;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = cellElements[r][c];
      const img = cell.firstChild;
      const piece = state.board[r][c];
      img.src = PIECES[piece].src;
      img.alt = PIECES[piece].key;
      cell.classList.toggle('selected', !!selected && selected.r === r && selected.c === c);
      cell.classList.toggle('matching', matchKeys.has(keyOf(r, c)));
      cell.classList.toggle('invalid', invalidKeys.has(keyOf(r, c)));
      cell.classList.toggle('hint', hint === keyOf(r, c) && !state.firstMoveMade && !state.busy);
    }
  }
  positionHint();
}

function updateHUD() {
  const playerRatio = Math.max(0, state.playerHP / START_HP);
  const enemyRatio = Math.max(0, state.enemyHP / START_HP);
  els.playerHpFill.style.width = `${playerRatio * 100}%`;
  els.enemyHpFill.style.width = `${enemyRatio * 100}%`;
  els.playerHpText.textContent = `${formatNumber(state.playerHP)} / ${formatNumber(START_HP)}`;
  els.enemyHpText.textContent = `${formatNumber(state.enemyHP)} / ${formatNumber(START_HP)}`;
  els.turnCount.textContent = state.turn;
  els.scoreValue.textContent = formatNumber(state.score);
  els.comboValue.textContent = state.maxCombo;
  els.damageValue.textContent = formatNumber(state.lastDamage);
  els.bestScoreTitle.textContent = formatNumber(state.bestScore);
}

function handleTapSelect(r, c) {
  if (state.busy) return;
  if (!state.selected) {
    state.selected = { r, c };
    renderBoard();
    return;
  }
  const current = state.selected;
  if (current.r === r && current.c === c) {
    state.selected = null;
    renderBoard();
    return;
  }
  if (isAdjacent(current, { r, c })) {
    state.selected = null;
    tryMove(current, { r, c });
  } else {
    state.selected = { r, c };
    renderBoard();
  }
}

async function tryMove(from, to) {
  if (state.busy) return;
  state.busy = true;
  hideHint();
  swapInBoard(state.board, from, to);
  renderBoard();
  playTone('swap');
  await sleep(140);

  const matches = collectMatches(state.board);
  if (!matches.cells.length) {
    swapInBoard(state.board, from, to);
    renderBoard({ invalid: [from, to] });
    setTip('その移動では3マッチになりません。', 1200);
    playTone('error');
    await sleep(280);
    state.busy = false;
    renderBoard();
    showHintSoon();
    return;
  }

  state.firstMoveMade = true;
  await resolveBoard();
  if (state.enemyHP <= 0) {
    endBattle(true);
    return;
  }

  await enemyAction();
  if (state.playerHP <= 0) {
    endBattle(false);
    return;
  }

  state.turn += 1;
  updateHUD();
  state.busy = false;
  showHintSoon();
}

async function resolveBoard() {
  let combo = 0;
  while (true) {
    const matches = collectMatches(state.board);
    if (!matches.cells.length) break;

    combo += 1;
    state.maxCombo = Math.max(state.maxCombo, combo);
    const damage = matches.cells.length * 100 * combo;
    state.lastDamage = damage;
    state.score += damage;
    state.enemyHP = Math.max(0, state.enemyHP - damage);
    updateHUD();
    setTip(`コンボ x${combo}！ ${formatNumber(damage)} ダメージ！`, 900);
    playTone(combo > 1 ? 'combo' : 'match');
    renderBoard({ matching: matches.cells });
    await sleep(280);

    matches.cells.forEach(({ r, c }) => {
      state.board[r][c] = null;
    });
    collapseBoard();
    renderBoard();
    await sleep(220);

    if (state.enemyHP <= 0) return;
  }

  if (!findPossibleMove(state.board)) {
    shuffleBoard();
    renderBoard();
    setTip('盤面をシャッフルしました。', 1000);
    playTone('shuffle');
    await sleep(260);
  }
}

function collapseBoard() {
  for (let c = 0; c < COLS; c++) {
    const survivors = [];
    for (let r = ROWS - 1; r >= 0; r--) {
      if (state.board[r][c] !== null) survivors.push(state.board[r][c]);
    }
    for (let r = ROWS - 1; r >= 0; r--) {
      state.board[r][c] = survivors[ROWS - 1 - r] ?? randomType();
    }
  }
}

function shuffleBoard() {
  let pool = state.board.flat();
  do {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        state.board[r][c] = pool[r * COLS + c];
      }
    }
  } while (collectMatches(state.board).cells.length || !findPossibleMove(state.board));
}

async function enemyAction() {
  const damage = 100 + Math.floor(Math.random() * 101);
  state.playerHP = Math.max(0, state.playerHP - damage);
  state.lastDamage = damage;
  updateHUD();
  setTip(`Rival Alex の反撃！ ${formatNumber(damage)} ダメージ。`, 1000);
  playTone('enemy');
  await sleep(300);
}

function endBattle(victory) {
  state.busy = false;
  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    localStorage.setItem(STORAGE_KEYS.bestScore, String(state.bestScore));
  }
  updateHUD();
  els.resultLabel.textContent = victory ? 'VICTORY' : 'DEFEAT';
  els.resultTitle.textContent = victory ? '勝利！' : '敗北…';
  els.resultMessage.textContent = victory
    ? '華やかな連鎖でライバルを撃破しました。'
    : '次は盤面を大きく動かして連鎖を狙いましょう。';
  els.resultScore.textContent = formatNumber(state.score);
  els.resultTurns.textContent = state.turn;
  els.resultCombo.textContent = state.maxCombo;
  els.resultBest.textContent = formatNumber(state.bestScore);
  const resultChar = document.getElementById('resultChar');
  if (resultChar) {
    resultChar.src = victory ? './assets/char_player.png' : './assets/char_enemy.png';
  }
  showScreen('result');
  playTone(victory ? 'victory' : 'defeat');
}

function openSettings() {
  syncSettingsUI();
  els.settingsModal.classList.remove('hidden');
}

function closeSettings() {
  els.settingsModal.classList.add('hidden');
}

function syncSettingsUI() {
  els.masterVolume.value = state.settings.masterVolume;
  els.sfxVolume.value = state.settings.sfxVolume;
  els.fxIntensity.value = state.settings.fxIntensity;
  els.reduceMotion.checked = state.settings.reduceMotion;
  els.masterVolumeValue.textContent = state.settings.masterVolume;
  els.sfxVolumeValue.textContent = state.settings.sfxVolume;
  els.fxIntensityValue.textContent = state.settings.fxIntensity;
  document.documentElement.style.setProperty('--fx-strength', state.settings.fxIntensity / 100);
}

function updateSetting(key, value) {
  state.settings[key] = value;
  saveSettings();
  syncSettingsUI();
}

function ensureAudio() {
  if (!state.audioContext) {
    state.audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (state.audioContext.state === 'suspended') {
    state.audioContext.resume().catch(() => {});
  }
}

function playTone(kind) {
  if (!window.AudioContext && !window.webkitAudioContext) return;
  const master = state.settings.masterVolume / 100;
  const sfx = state.settings.sfxVolume / 100;
  const volume = master * sfx;
  if (volume <= 0) return;
  ensureAudio();
  if (!state.audioContext) return;

  const configs = {
    swap: { freq: 480, duration: 0.06, type: 'triangle' },
    match: { freq: 740, duration: 0.12, type: 'sine' },
    combo: { freq: 980, duration: 0.16, type: 'triangle' },
    enemy: { freq: 220, duration: 0.12, type: 'square' },
    error: { freq: 180, duration: 0.08, type: 'sawtooth' },
    shuffle: { freq: 520, duration: 0.18, type: 'triangle' },
    victory: { freq: 920, duration: 0.25, type: 'sine' },
    defeat: { freq: 160, duration: 0.3, type: 'square' }
  };

  const config = configs[kind] || configs.swap;
  const ctx = state.audioContext;
  const now = ctx.currentTime;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = config.type;
  oscillator.frequency.setValueAtTime(config.freq, now);
  if (kind === 'victory') oscillator.frequency.linearRampToValueAtTime(config.freq * 1.28, now + config.duration);
  if (kind === 'defeat') oscillator.frequency.linearRampToValueAtTime(config.freq * 0.72, now + config.duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.02, 0.12 * volume), now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + config.duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(now);
  oscillator.stop(now + config.duration + 0.02);
}

function setTip(text, hold = 0) {
  els.tipsText.textContent = text;
  if (state.tipsTimer) clearTimeout(state.tipsTimer);
  if (hold > 0) {
    state.tipsTimer = setTimeout(() => {
      state.tipsTimer = null;
      rotateTip();
    }, hold);
  }
}

function rotateTip() {
  state.tipsIndex = (state.tipsIndex + 1) % HINTS.length;
  if (!state.busy && state.currentScreen === 'battle') {
    els.tipsText.textContent = HINTS[state.tipsIndex];
  }
}

function startTipLoop() {
  setInterval(() => {
    if (!state.tipsTimer && !state.busy && state.currentScreen === 'battle') {
      rotateTip();
    }
  }, 4000);
}

function showHintSoon() {
  if (state.busy || state.currentScreen !== 'battle') return;
  if (state.firstMoveMade && state.playerHP > 0 && state.enemyHP > 0) {
    state.hintMove = findPossibleMove(state.board);
    renderBoard();
  } else if (!state.firstMoveMade) {
    state.hintMove = findPossibleMove(state.board);
    renderBoard();
  }
}

function hideHint() {
  state.hintMove = null;
  els.handHint.classList.add('hidden');
}

function positionHint() {
  if (!state.hintMove || state.busy || state.currentScreen !== 'battle') {
    els.handHint.classList.add('hidden');
    return;
  }
  const { from } = state.hintMove;
  const targetCell = cellElements[from.r][from.c];
  const cellRect = targetCell.getBoundingClientRect();
  const wrapRect = els.board.parentElement.getBoundingClientRect();
  const x = cellRect.left - wrapRect.left + cellRect.width * 0.55;
  const y = cellRect.top - wrapRect.top + cellRect.height * 0.35;
  els.handHint.style.left = `${x}px`;
  els.handHint.style.top = `${y}px`;
  els.handHint.classList.remove('hidden');
}

function startGame() {
  state.board = createInitialBoard();
  state.playerHP = START_HP;
  state.enemyHP = START_HP;
  state.turn = 1;
  state.score = 0;
  state.maxCombo = 0;
  state.lastDamage = 0;
  state.selected = null;
  state.busy = false;
  state.pointer = null;
  state.firstMoveMade = false;
  hideHint();
  showScreen('battle');
  updateHUD();
  renderBoard();
  setTip(HINTS[0], 1400);
  setTimeout(showHintSoon, 350);
}

function backToTitle() {
  closeSettings();
  showScreen('title');
  updateHUD();
}

function setupEvents() {
  els.startButton.addEventListener('click', () => {
    ensureAudio();
    playTone('swap');
    startGame();
  });
  els.openSettingsButton.addEventListener('click', openSettings);
  els.closeSettingsButton.addEventListener('click', closeSettings);
  els.battleSettingsButton.addEventListener('click', openSettings);
  els.retryButton.addEventListener('click', startGame);
  els.backToTitleButton.addEventListener('click', backToTitle);
  els.settingsModal.querySelector('.modal-backdrop').addEventListener('click', closeSettings);

  els.masterVolume.addEventListener('input', (e) => updateSetting('masterVolume', Number(e.target.value)));
  els.sfxVolume.addEventListener('input', (e) => updateSetting('sfxVolume', Number(e.target.value)));
  els.fxIntensity.addEventListener('input', (e) => updateSetting('fxIntensity', Number(e.target.value)));
  els.reduceMotion.addEventListener('change', (e) => updateSetting('reduceMotion', e.target.checked));

  window.addEventListener('resize', positionHint);

  // Skill buttons
  document.querySelectorAll('.skill-orb:not(.locked)').forEach((btn) => {
    btn.addEventListener('click', () => {
      ensureAudio();
      const kind = btn.dataset.skill;
      if (kind === 'burst')   triggerBurst();
      else if (kind === 'heal')    triggerHeal();
      else if (kind === 'refresh') triggerRefresh();
    });
  });
}

async function triggerBurst() {
  if (state.busy || state.currentScreen !== 'battle') return;
  state.busy = true;
  hideHint();
  // pick the most common piece type and clear them all
  const counts = new Array(PIECES.length).fill(0);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) counts[state.board[r][c]]++;
  let target = 0;
  for (let i = 1; i < counts.length; i++) if (counts[i] > counts[target]) target = i;
  const cells = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (state.board[r][c] === target) cells.push({ r, c });
  if (cells.length === 0) { state.busy = false; return; }
  const damage = cells.length * 220;
  state.score += damage;
  state.lastDamage = damage;
  state.enemyHP = Math.max(0, state.enemyHP - damage);
  setTip(`バースト発動！ ${formatNumber(damage)} ダメージ！`, 1000);
  playTone('combo');
  renderBoard({ matching: cells });
  await sleep(360);
  cells.forEach(({ r, c }) => { state.board[r][c] = null; });
  collapseBoard();
  updateHUD();
  renderBoard();
  await sleep(240);
  if (state.enemyHP <= 0) { endBattle(true); return; }
  await resolveBoard();
  if (state.enemyHP <= 0) { endBattle(true); return; }
  state.busy = false;
  showHintSoon();
}

async function triggerHeal() {
  if (state.busy || state.currentScreen !== 'battle') return;
  const heal = Math.round(START_HP * 0.2);
  const before = state.playerHP;
  state.playerHP = Math.min(START_HP, state.playerHP + heal);
  const gained = state.playerHP - before;
  updateHUD();
  setTip(`ヒール！ HP +${formatNumber(gained)}`, 1000);
  playTone('match');
}

async function triggerRefresh() {
  if (state.busy || state.currentScreen !== 'battle') return;
  state.busy = true;
  hideHint();
  shuffleBoard();
  renderBoard();
  setTip('盤面を再配置！', 900);
  playTone('shuffle');
  await sleep(320);
  state.busy = false;
  showHintSoon();
}

function init() {
  initBoardDom();
  syncSettingsUI();
  updateHUD();
  setupEvents();
  startTipLoop();
  showScreen('title');
}

init();
