**Project Overview**

This repository is a small Flask-backed Sudoku web game currently in a refactor state. The app serves a single-page UI from `starter/templates/index.html` and exposes minimal JSON routes in `starter/app.py` to create a new puzzle and to check the board. The front end is plain HTML/CSS/vanilla JavaScript (`starter/static/main.js`, `starter/static/styles.css`). The current code renders puzzles, locks prefilled cells, and provides a server-side solution check — but several features (timer, difficulty selector, hints, unique-solution generator, local Top 10 leaderboard, dark mode, accessibility improvements, and tests) are missing or incomplete and should be added via refactor.

**Tech Stack & Conventions**

- **Backend**: Python 3.11+ (target), Flask. Key file: [starter/app.py](starter/app.py#L1-L400).
- **Frontend**: HTML templates with Jinja2 (single `index.html`), plain CSS, vanilla ES6+ JavaScript. Files: [starter/templates/index.html](starter/templates/index.html#L1-L400), [starter/static/main.js](starter/static/main.js#L1-L400), [starter/static/styles.css](starter/static/styles.css#L1-L400).
- **Persistence**: Browser `localStorage` for Top 10 scoreboard (not present yet — implement in JS). No database; server should remain stateless beyond serving puzzles and checking against an in-memory current solution for the active session.
- **Testing**: Use `pytest` for backend logic (generator, validator). For frontend persistence and hint logic, use JS unit tests or mocks (Jest or simple test harness) — no tests exist currently.
- **Code style**: Follow PEP8, use type hints for public functions, add docstrings for non-trivial functions, prefer explicit variable names and small functions. JavaScript should use ES6+ features, avoid inline scripts in templates, and keep DOM and game logic modular.

**Current structure found (summary)**

- `starter/app.py` — routes: `/` (serves UI), `/new` (GET -> calls `sudoku_logic.generate_puzzle(clues)`), `/check` (POST -> compares client board to stored solution). Uses an in-memory `CURRENT` dict to hold puzzle & solution.
- `starter/sudoku_logic.py` — backtracking `fill_board` to create a full solution, then `remove_cells` to drop cells to a target number of `clues`. `generate_puzzle(clues)` returns `(puzzle, solution)` but does not enforce uniqueness.
- `starter/templates/index.html` — minimal page that loads `/static/main.js` and `/static/styles.css`.
- `starter/static/main.js` — builds the 9×9 input grid, fetches `/new`, renders and disables prefilled cells, and POSTs current board to `/check`. Provides immediate input sanitization and highlights incorrect cells returned from `/check`.
- `starter/static/styles.css` — plain CSS, responsive-ish, uses simple selectors to render 3×3 box borders.
- No tests found in the repository.

**Code Quality Rules (enforced by this instructions file)**

- Modular functions: keep single-responsibility functions in `sudoku_logic.py` and break UI code into small modules in `main.js` (render, input handling, validation, timer, persistence).
- Type hints & docstrings: add type hints to all public Python functions and docstrings explaining algorithmic choices.
- Error handling: all server endpoints must validate inputs and return meaningful JSON errors with appropriate HTTP status codes (no silent failures). Wrap file/IO and algorithmic operations in try/except where appropriate and log errors.
- No duplicated logic: move shared validation (row/col/box checks) to reusable helpers, used both by generator and by any validator endpoints.
- No inline scripts in templates: keep JavaScript in `starter/static/main.js` and load it from templates.
- Configuration: avoid hardcoded magic numbers; expose defaults (e.g., `DEFAULT_CLUES`, `SIZE`) as module-level constants and read `clues` via request args with validation.

Concrete legacy issues to fix (observed in scan):

- `sudoku_logic.remove_cells()` removes values randomly without checking whether the resulting puzzle keeps a unique solution. Fix: implement a removal stage that tests uniqueness and stops removing a cell if it creates multiple solutions.
- `generate_puzzle()` returns a puzzle/solution pair but does not guarantee uniqueness — this is critical. Replace or augment it with a solver that counts solutions and stops after 2 (early exit) to confirm uniqueness.
- `starter/app.py` stores the solution in a global `CURRENT` dict. This is acceptable for a single-session demo but should be guarded and validated; add checks for board shape, value ranges, and missing game state. Consider moving to per-session storage (Flask sessions) if multi-user local testing is desired, but do not introduce a DB.
- No timer, difficulty selector, hints, dark mode, or `localStorage` scoreboard in the frontend — these must be added in `main.js` and `index.html`/templates.
- Add frontend hints, timer, dark mode, and Top 10 persistence if you want.
- I can also update CSS for the selector and add a scoreboard panel.
- Minimal error handling in `/new` and `/check` (no validation of `clues` query param, no JSON schema checks). Add validation and clear error messages.
- Accessibility gaps: inputs lack `aria-label`s and the grid lacks proper keyboard navigation helpers. Add keyboard focus movement (arrow keys), `role` attributes for the grid, and ensure contrast meets WCAG 2.1 AA.

**Core Game Logic Requirements (explicit)**

Copilot must implement or fix the following in `sudoku_logic.py` and related modules:

- Puzzle generator with uniqueness guarantee: use a backtracking generator for a full solution, then remove cells one-by-one; after each removal, run a solver that counts solutions but stops when it finds >1 (early exit). Only accept removals that keep the solution unique.
  - Implement a `count_solutions(board, limit=2)` solver that backtracks and returns the count up to the limit.
  - Removal loop should iterate candidate cells in randomized order and attempt removal; if `count_solutions()` > 1, revert the removal.
- Difficulty levels: support `Easy/Medium/Hard` by mapping to `clues` counts (suggested: Easy 40–45, Medium 32–36, Hard 24–28). Keep these values configurable constants.
- Lock prefilled cells: prefilled must be marked and `disabled` in UI (already present) and the server should ignore changes to disabled cells when validating.
- Real-time validation & conflict highlighting: expose a lightweight endpoint or handle validation entirely client-side using the same validation logic (row/col/box checks); maintain a single validation helper function shared or ported to JS.
- Invalid moves should trigger visual feedback, such as highlighting conflicted cells immediately when the user enters a duplicate or invalid number.
- Completion detection: on zero conflicts and all cells filled, detect completion client-side and verify against the server/stored solution to avoid false positives; then trigger congratulatory UI flow.
- On completion, show a clear congratulatory message and optionally prompt the player to save their score to the Top 10 leaderboard.

Status note: `generate_puzzle()` exists but does not enforce uniqueness — it must be updated to include the solver count-check described above.

**Interactive Features & Data Persistence**

- Hint: `Hint` button fills one valid empty cell (choose a random empty cell from the solution), locks it as prefilled, and increments a hint counter for the run.
- Check: `Check` highlights incorrect entries (existing `/check` endpoint can be reused but add server-side validation and better error responses). The check operation must never reveal the full solution.
- Timer: start on puzzle load (or first cell edit) and stop on completion (or when user hits a `Stop` action). Persist elapsed time on completion.
- Dark mode: add a `dark-mode` toggle in UI and persist preference to `localStorage` (apply CSS variables or a `.dark` body class). Remember WCAG contrast rules for both modes.
- On completion: prompt user for name, then save `{name, time, difficulty, hintsUsed, date}` to `localStorage`. Maintain top 10 per difficulty sorted by best (lowest) time. If duplicate times, prefer fewer hints then earlier date.

Implementation notes:

- Keep all leaderboard logic client-side in `main.js`. Provide `loadScores()` and `saveScores()` wrappers around `localStorage` with defensive parsing.
- Persisted schema example: `sudoku_top10_v1` → { easy: [...], medium: [...], hard: [...] } where each entry is `{name, timeMs, hints, dateISO}`.

**UI & Accessibility Requirements**

- 3×3 boxes must be visually distinct (alternate subtle background or thicker borders) without layout shifts; use CSS grid or flex with fixed cell sizes.
- Responsive: grid scales for mobile (`max-width` and touch-friendly cell sizes) and desktop. Provide breakpoints for <480px and >=480px.
- WCAG 2.1 AA: ensure text/button contrast in both light and dark modes; check color tokens before finalizing palettes.
- Keyboard: arrow-key navigation, Enter to edit, Esc to clear cell, Tab to move, and screen-reader accessible labels (`aria-label="Row X Col Y"` on inputs).

**Testing Guidance**

- Add `tests/test_generator.py` (pytest) to verify:
  - `count_solutions()` returns 1 for produced puzzles (uniqueness).
  - Generated puzzles meet the prefilled cell counts for each difficulty range.
  - `is_safe()` and other validators catch row/col/box conflicts.
- Add `tests/test_solver.py` for solver correctness.
- Frontend tests (optional): add a small JS test harness or Jest tests that mock `localStorage` to assert scoreboard read/write and hint behavior.
- If no tests exist, create minimal fixtures that generate 10 puzzles and assert uniqueness for each (fast path: early-exit solver with `limit=2`).

Reference: No test files were found in the repository — create `tests/` as part of the refactor.

**Copilot Collaboration Notes**

- Always prefer generator+counter approach for uniqueness; reject suggestions that only remove cells randomly without solution checks.
- Reject hardcoded magic numbers. If a suggested value is required, surface it as a configurable constant and add a comment explaining the choice.
- Require meaningful error handling for all endpoints and file/IO operations. If Copilot proposes a change without try/except or input validation, revise it.

## Suggestions to Make Your Project Stand Out

- Add a feature to keep track of numbers that have been used and where they are. For example, highlight all the 2's and show when they've all been used.
- Make your interface **accessible** using **WCAG 2.1 AA** standards.
- Add a **“Note Mode”** so players can jot down possible numbers.
- Build a **visual solver animation** that shows how the puzzle logic works.
- Create a **`prompts.json`** file that stores your favorite Copilot prompt templates.

**Rubric Guidance & Evidence**

- **Milestones & Screenshots (what to capture):**
  - **Testing framework setup:** show Copilot assisting with installing/configuring the test runner (e.g., `pytest`), adding `tests/` and a sample test. Example screenshot files: `copilot_instruction_prompt.png` or `copilot_apply_instruction.png`.
  - **Unique-solution generator:** show the prompt and resulting code flow where Copilot suggested generator/solver logic and you enforced uniqueness via a `count_solutions()` early-exit check. Example screenshot files: `copilot_fixerror.png` or `copilot_instruction_prompt.png`.
  - **Top-10 leaderboard + persistence:** show Copilot helping implement `localStorage` save/load, the UI table, and sorting logic. Example screenshot files: `copilot_add_additional_features.png` or `copilot_add_additional_features2.png`.
  - **3×3 grid styling:** show before/after CSS and Copilot-assisted suggestions that produced the alternating 3×3 block styling. Example screenshot file: `before-refactor.png`.

- **Responsible Copilot usage (what to document):**
  - **Evaluate suggestions:** document that you ran, read, and tested Copilot-proposed code instead of accepting it verbatim.
  - **Reject or modify incorrect outputs:** give concrete examples (for instance, replacing a naive random removal approach with a uniqueness-checked removal loop; adding input validation to endpoints).
  - **Use Copilot as an assistant:** record the prompts you used, explain why a particular suggestion was accepted, and note edits applied to correct logic or style.

- **Screenshot labeling & context:**
  - Use clear filenames as shown above and add short captions describing: (1) the Copilot prompt used, (2) the suggestion produced, and (3) the edits you made.
  - Include short before/after code snippets in the same image or adjacent text to make it easy for reviewers to see changes.

Run the full test suite locally after installing dependencies with:

```
pip install -r starter/requirements.txt
pytest -q
```

These steps and screenshots will make it explicit how Copilot assisted, what you validated, and how the final implementation meets the rubric.

---

Files inspected for this summary: [starter/app.py](starter/app.py#L1-L400), [starter/sudoku_logic.py](starter/sudoku_logic.py#L1-L400), [starter/templates/index.html](starter/templates/index.html#L1-L400), [starter/static/main.js](starter/static/main.js#L1-L400), [starter/static/styles.css](starter/static/styles.css#L1-L400), [README.md](README.md#L1-L400).
