// Client-side rendering and interaction for the Flask-backed Sudoku
const SIZE = 9;
const STORAGE_KEY = 'sudoku_top10_v1';
let puzzle = [];
let currentDifficulty = 'medium';
let hintsUsed = 0;
let timerInterval = null;
let startTime = null;
let noteMode = false;
let selectedNumber = null;
let notes = Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => new Set()));

function pad(number) {
  return number.toString().padStart(2, '0');
}

function formatTime(milliseconds) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${pad(minutes)}:${pad(seconds)}`;
}

function updateTimerDisplay() {
  const display = document.getElementById('timer');
  if (!display) return;
  if (!startTime) {
    display.innerText = 'Time: 00:00';
    return;
  }
  display.innerText = `Time: ${formatTime(Date.now() - startTime)}`;
}

function resetTimer() {
  stopTimer();
  startTime = Date.now();
  updateTimerDisplay();
  timerInterval = setInterval(updateTimerDisplay, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function showMessage(text, color = '#333') {
  const msg = document.getElementById('message');
  msg.style.color = color;
  msg.innerText = text;
}

function updateHintCount() {
  const hintCount = document.getElementById('hint-count');
  if (hintCount) {
    hintCount.innerText = `Hints: ${hintsUsed}`;
  }
}

function getAllInputs() {
  return Array.from(document.querySelectorAll('#sudoku-board input.sudoku-cell'));
}

function moveFocus(row, col) {
  const input = document.querySelector(`input[data-row="${row}"][data-col="${col}"]`);
  if (input) input.focus();
}

function handleNavigationKeydown(event) {
  const input = event.target;
  const row = Number(input.dataset.row);
  const col = Number(input.dataset.col);
  if (event.key === 'ArrowUp') {
    event.preventDefault();
    moveFocus(Math.max(row - 1, 0), col);
  } else if (event.key === 'ArrowDown') {
    event.preventDefault();
    moveFocus(Math.min(row + 1, SIZE - 1), col);
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    moveFocus(row, Math.max(col - 1, 0));
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    moveFocus(row, Math.min(col + 1, SIZE - 1));
  } else if (event.key === 'Escape') {
    event.target.value = '';
    if (noteMode) {
      notes[row][col].clear();
      renderNotes();
    }
  }
}

function createBoardElement() {
  const boardDiv = document.getElementById('sudoku-board');
  boardDiv.innerHTML = '';
  boardDiv.setAttribute('role', 'grid');

  for (let i = 0; i < SIZE; i++) {
    for (let j = 0; j < SIZE; j++) {
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 1;
      input.className = 'sudoku-cell';
      input.dataset.row = i;
      input.dataset.col = j;
      input.setAttribute('role', 'gridcell');
      input.setAttribute('aria-label', `Row ${i + 1} Col ${j + 1}`);
      input.addEventListener('keydown', handleNavigationKeydown);
      input.addEventListener('input', handleCellInput);
      input.addEventListener('focus', () => highlightNumberOccurrences(input.value));
      const container = document.createElement('div');
      const blockRow = Math.floor(i / 3);
      const blockCol = Math.floor(j / 3);
      const blockClass = (blockRow + blockCol) % 2 === 0 ? 'block-even' : 'block-odd';
      container.className = `cell-container ${blockClass}`;
      container.appendChild(input);
      const noteOverlay = document.createElement('div');
      noteOverlay.className = 'note-overlay';
      container.appendChild(noteOverlay);
      boardDiv.appendChild(container);
    }
  }
}

function renderPuzzle(puz) {
  puzzle = puz;
  createBoardElement();
  const inputs = getAllInputs();
  inputs.forEach((input, idx) => {
    const row = Math.floor(idx / SIZE);
    const col = idx % SIZE;
    const val = puzzle[row][col];
    input.className = 'sudoku-cell';
    input.value = val === 0 ? '' : val;
    input.disabled = val !== 0;
    if (val !== 0) input.classList.add('prefilled');
  });
  notes = Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => new Set()));
  renderNotes();
  renderNumberUsage();
}

function getBoardState() {
  const board = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  getAllInputs().forEach((input) => {
    const row = Number(input.dataset.row);
    const col = Number(input.dataset.col);
    board[row][col] = input.value ? parseInt(input.value, 10) : 0;
  });
  return board;
}

function isBoardComplete(board) {
  return board.every((row) => row.every((value) => value !== 0));
}

function getInvalidCells(board) {
  const invalid = new Set();

  const markDuplicate = (row, col, positions) => {
    invalid.add(row * SIZE + col);
    positions.forEach((pos) => invalid.add(row * SIZE + pos));
  };

  for (let row = 0; row < SIZE; row += 1) {
    const seen = {};
    for (let col = 0; col < SIZE; col += 1) {
      const value = board[row][col];
      if (!value) continue;
      if (!seen[value]) {
        seen[value] = [col];
      } else {
        markDuplicate(row, col, seen[value]);
        seen[value].push(col);
      }
    }
  }

  for (let col = 0; col < SIZE; col += 1) {
    const seen = {};
    for (let row = 0; row < SIZE; row += 1) {
      const value = board[row][col];
      if (!value) continue;
      if (!seen[value]) {
        seen[value] = [row];
      } else {
        markDuplicate(row, col, seen[value]);
        seen[value].push(row);
      }
    }
  }

  for (let blockRow = 0; blockRow < 3; blockRow += 1) {
    for (let blockCol = 0; blockCol < 3; blockCol += 1) {
      const seen = {};
      for (let row = blockRow * 3; row < blockRow * 3 + 3; row += 1) {
        for (let col = blockCol * 3; col < blockCol * 3 + 3; col += 1) {
          const value = board[row][col];
          if (!value) continue;
          if (!seen[value]) {
            seen[value] = [{ row, col }];
          } else {
            seen[value].forEach((pos) => invalid.add(pos.row * SIZE + pos.col));
            invalid.add(row * SIZE + col);
            seen[value].push({ row, col });
          }
        }
      }
    }
  }

  return invalid;
}

function validateBoard() {
  const board = getBoardState();
  const invalid = getInvalidCells(board);
  getAllInputs().forEach((input, index) => {
    input.classList.toggle('incorrect', invalid.has(index));
  });
  if (invalid.size > 0) {
    showMessage('Invalid move: conflict detected.', '#d32f2f');
    return false;
  }
  showMessage('');
  return true;
}

function loadScores() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : { easy: [], medium: [], hard: [] };
  } catch (error) {
    console.error('Error reading scores from storage', error);
    return { easy: [], medium: [], hard: [] };
  }
}

function saveScores(scores) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
}

function addScoreEntry(name, timeMs, difficulty, hints) {
  const scores = loadScores();
  const entry = {
    name: name || 'Anonymous',
    timeMs,
    hints,
    dateISO: new Date().toISOString(),
  };
  scores[difficulty].push(entry);
  scores[difficulty].sort((a, b) => {
    if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
    return a.hints - b.hints;
  });
  scores[difficulty] = scores[difficulty].slice(0, 10);
  saveScores(scores);
}

function renderScoreboard() {
  currentDifficulty = document.getElementById('difficulty').value;
  const scores = loadScores();
  const rows = scores[currentDifficulty] || [];
  const tbody = document.querySelector('#scoreboard-table tbody');
  const message = document.getElementById('scoreboard-message');
  tbody.innerHTML = '';

  if (!rows.length) {
    message.innerText = 'No scores yet for this difficulty. Play a game to add your time.';
    return;
  }

  message.innerText = '';
  rows.forEach((entry, index) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${index + 1}</td>
      <td>${entry.name}</td>
      <td>${formatTime(entry.timeMs)}</td>
      <td>${entry.hints}</td>
      <td>${new Date(entry.dateISO).toLocaleDateString()}</td>
    `;
    tbody.appendChild(tr);
  });
}

function renderNumberUsage() {
  const frequency = Array(SIZE + 1).fill(0);
  getAllInputs().forEach((input) => {
    const value = input.value ? parseInt(input.value, 10) : 0;
    if (value >= 1 && value <= SIZE) frequency[value] += 1;
  });

  document.querySelectorAll('.number-chip').forEach((chip) => {
    const number = Number(chip.dataset.number);
    chip.querySelector('.count').innerText = frequency[number];
    chip.classList.toggle('full', frequency[number] === SIZE);
  });
}

function highlightNumberOccurrences(value) {
  document.querySelectorAll('.number-chip').forEach((chip) => {
    chip.classList.toggle('selected', chip.dataset.number === value);
  });
  getAllInputs().forEach((input) => {
    input.classList.toggle('highlighted', input.value === value && value !== '');
  });
}

function renderNotes() {
  getAllInputs().forEach((input) => {
    const row = Number(input.dataset.row);
    const col = Number(input.dataset.col);
    const container = input.parentElement;
    const overlay = container.querySelector('.note-overlay');
    const noteSet = notes[row][col];
    if (noteSet.size > 0) {
      container.classList.add('has-notes');
      overlay.innerText = Array.from(noteSet).sort().join('');
    } else {
      container.classList.remove('has-notes');
      overlay.innerText = '';
    }
  });
}

async function loadNewGame() {
  currentDifficulty = document.getElementById('difficulty').value;
  const response = await fetch(`/new?difficulty=${encodeURIComponent(currentDifficulty)}`);
  const data = await response.json();
  if (response.status !== 200 || data.error) {
    showMessage(data.error || 'Unable to start new game.', '#d32f2f');
    return;
  }

  hintsUsed = 0;
  noteMode = false;
  selectedNumber = null;
  document.getElementById('note-mode-toggle').checked = false;
  updateHintCount();
  renderPuzzle(data.puzzle);
  renderScoreboard();
  renderNumberUsage();
  showMessage('New puzzle loaded.', '#333');
  resetTimer();
}

function handleCellInput(event) {
  const input = event.target;
  const row = Number(input.dataset.row);
  const col = Number(input.dataset.col);
  const rawValue = input.value.replace(/[^1-9]/g, '');
  input.value = rawValue;

  if (noteMode && rawValue) {
    const number = Number(rawValue);
    if (!notes[row][col].has(number)) {
      notes[row][col].add(number);
    }
    input.value = '';
    renderNotes();
    return;
  }

  if (!rawValue) {
    renderNumberUsage();
    validateBoard();
    return;
  }

  if (noteMode) {
    notes[row][col].add(Number(rawValue));
    input.value = '';
    renderNotes();
    return;
  }

  renderNumberUsage();
  validateBoard();
}

async function checkSolution() {
  const board = getBoardState();
  const response = await fetch('/check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ board }),
  });
  const data = await response.json();
  if (response.status !== 200 || data.error) {
    showMessage(data.error || 'Unable to validate board.', '#d32f2f');
    return;
  }

  const incorrectIndexes = new Set(data.incorrect.map(([r, c]) => r * SIZE + c));
  getAllInputs().forEach((input, index) => {
    input.classList.toggle('incorrect', incorrectIndexes.has(index));
  });

  if (incorrectIndexes.size === 0) {
    const complete = isBoardComplete(board);
    if (complete) {
      await completeGame();
      return;
    }
    showMessage('No conflicts detected so far.', '#388e3c');
  } else {
    showMessage('Some cells are incorrect.', '#d32f2f');
  }
}

function createCompletionPopup() {
  let popup = document.getElementById('completion-popup');
  if (!popup) {
    popup = document.createElement('div');
    popup.id = 'completion-popup';
    popup.className = 'completion-popup';
    document.body.appendChild(popup);
  }
  return popup;
}

function showCompletionPopup(text) {
  const popup = createCompletionPopup();
  popup.textContent = text;
  popup.classList.add('visible');
  setTimeout(() => popup.classList.remove('visible'), 3200);
}

async function requestHint() {
  const board = getBoardState();
  const response = await fetch('/hint', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ board }),
  });
  const data = await response.json();
  if (response.status !== 200 || data.error) {
    showMessage(data.error || 'Unable to get hint.', '#d32f2f');
    return;
  }

  const input = document.querySelector(`input[data-row="${data.row}"][data-col="${data.col}"]`);
  if (input) {
    input.value = data.value;
    input.disabled = true;
    input.classList.add('prefilled');
  }

  hintsUsed += 1;
  updateHintCount();
  renderNumberUsage();
  showMessage('Hint applied.', '#333');
}

async function completeGame() {
  stopTimer();
  const elapsed = Date.now() - startTime;
  const name = window.prompt('Enter your name for the Top 10 list:', 'Player') || 'Anonymous';
  addScoreEntry(name, elapsed, currentDifficulty, hintsUsed);
  renderScoreboard();
  showCompletionPopup(`Congratulations ${name}! Puzzle complete in ${formatTime(elapsed)}.`);
  showMessage(`Puzzle complete! ${name} finished in ${formatTime(elapsed)}.`, '#388e3c');
}

function applyDarkMode(enabled) {
  document.body.classList.toggle('dark', enabled);
  document.getElementById('dark-mode-toggle').checked = enabled;
  localStorage.setItem('sudoku_dark_mode', enabled ? '1' : '0');
}

function loadDarkModePreference() {
  const stored = localStorage.getItem('sudoku_dark_mode');
  const enabled = stored === '1';
  applyDarkMode(enabled);
}

function toggleNoteMode(enabled) {
  noteMode = enabled;
  document.getElementById('note-mode-toggle').checked = enabled;
  showMessage(enabled ? 'Note mode enabled.' : 'Note mode disabled.', '#333');
}

function setSelectedNumber(number) {
  selectedNumber = number;
  document.querySelectorAll('.number-chip').forEach((chip) => {
    chip.classList.toggle('selected', Number(chip.dataset.number) === number);
  });
}

function solveAnimation() {
  const inputs = getAllInputs();
  let step = 0;
  const filled = inputs.filter((input) => input.value !== '');
  if (filled.length === SIZE * SIZE) {
    showMessage('Board already filled.', '#d32f2f');
    return;
  }

  const intervalId = setInterval(async () => {
    if (step >= inputs.length) {
      clearInterval(intervalId);
      showMessage('Solver animation complete.', '#388e3c');
      return;
    }

    const input = inputs[step];
    input.classList.add('animating');
    setTimeout(() => input.classList.remove('animating'), 250);
    step += 1;
  }, 80);
}

window.addEventListener('load', () => {
  document.getElementById('new-game').addEventListener('click', loadNewGame);
  document.getElementById('check-solution').addEventListener('click', checkSolution);
  document.getElementById('hint-button').addEventListener('click', requestHint);
  document.getElementById('solve-animation').addEventListener('click', solveAnimation);
  document.getElementById('difficulty').addEventListener('change', () => {
    renderScoreboard();
    loadNewGame();
  });
  document.getElementById('dark-mode-toggle').addEventListener('change', (event) => applyDarkMode(event.target.checked));
  document.getElementById('note-mode-toggle').addEventListener('change', (event) => toggleNoteMode(event.target.checked));
  document.querySelectorAll('.number-chip').forEach((chip) => {
    chip.addEventListener('click', () => setSelectedNumber(Number(chip.dataset.number)));
  });
  loadDarkModePreference();
  renderScoreboard();
  loadNewGame();
});
