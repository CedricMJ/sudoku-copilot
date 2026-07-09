from flask import Flask, render_template, jsonify, request
from typing import Any
import random
import sudoku_logic

app = Flask(__name__)

# Keep a simple in-memory store for current puzzle and solution
CURRENT = {
    'puzzle': None,
    'solution': None,
    'difficulty': None
}


def validate_board_payload(board):
    if not (isinstance(board, list) and len(board) == sudoku_logic.SIZE):
        return False
    for row in board:
        if not (isinstance(row, list) and len(row) == sudoku_logic.SIZE):
            return False
        for value in row:
            if value is None:
                continue
            if not isinstance(value, int) or not (0 <= value <= sudoku_logic.SIZE):
                return False
    return True


@app.route('/')
def index() -> Any:
    return render_template('index.html')


DIFFICULTY_LEVELS = {
    'easy': 40,
    'medium': 35,
    'hard': 28,
}


@app.route('/new')
def new_game() -> Any:
    """Create a new game.

    Query params:
      - difficulty: easy, medium, or hard
    """
    difficulty = request.args.get('difficulty', 'medium').lower()
    if difficulty not in DIFFICULTY_LEVELS:
        return jsonify({'error': 'Invalid difficulty; choose easy, medium, or hard'}), 400

    clues = DIFFICULTY_LEVELS[difficulty]

    try:
        puzzle, solution = sudoku_logic.generate_puzzle(clues)
    except Exception as exc:
        return jsonify({'error': f'Failed to generate puzzle: {exc}'}), 500

    CURRENT['puzzle'] = puzzle
    CURRENT['solution'] = solution
    CURRENT['difficulty'] = difficulty
    return jsonify({'puzzle': puzzle, 'difficulty': difficulty})


@app.route('/hint', methods=['POST'])
def hint_cell() -> Any:
    """Return one valid hint cell based on the current solution."""
    try:
        data = request.get_json()
    except Exception:
        return jsonify({'error': 'Invalid JSON payload'}), 400

    if not data or 'board' not in data:
        return jsonify({'error': 'Missing board in request'}), 400

    board = data.get('board')
    if not validate_board_payload(board):
        return jsonify({'error': 'Board must be a 9x9 array of integers 0-9'}), 400

    solution = CURRENT.get('solution')
    puzzle = CURRENT.get('puzzle')
    if solution is None or puzzle is None:
        return jsonify({'error': 'No game in progress'}), 400

    empties = [
        (i, j)
        for i in range(sudoku_logic.SIZE)
        for j in range(sudoku_logic.SIZE)
        if puzzle[i][j] == 0 and board[i][j] == 0
    ]
    if not empties:
        return jsonify({'error': 'No empty cells available for a hint'}), 400

    row, col = random.choice(empties)
    return jsonify({'row': row, 'col': col, 'value': solution[row][col]})


@app.route('/check', methods=['POST'])
def check_solution() -> Any:
    """Check the submitted board and return a list of incorrect cell coordinates.

    The server ignores prefilled cells from the original puzzle when deciding
    which entries to treat as user-provided.
    """
    try:
        data = request.get_json()
    except Exception:
        return jsonify({'error': 'Invalid JSON payload'}), 400

    if not data or 'board' not in data:
        return jsonify({'error': 'Missing board in request'}), 400

    board = data.get('board')
    if not validate_board_payload(board):
        return jsonify({'error': 'Board must be a 9x9 array of integers 0-9'}), 400

    solution = CURRENT.get('solution')
    puzzle = CURRENT.get('puzzle')
    if solution is None or puzzle is None:
        return jsonify({'error': 'No game in progress'}), 400

    incorrect = []
    for i in range(sudoku_logic.SIZE):
        for j in range(sudoku_logic.SIZE):
            val = board[i][j] if board[i][j] is not None else 0
            if puzzle[i][j] != 0:
                continue
            if val != solution[i][j]:
                incorrect.append([i, j])

    return jsonify({'incorrect': incorrect})


if __name__ == '__main__':
    app.run(debug=True)