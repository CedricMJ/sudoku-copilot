import copy
import random
from typing import List, Tuple

SIZE = 9
EMPTY = 0


def deep_copy(board: List[List[int]]) -> List[List[int]]:
    return copy.deepcopy(board)


def create_empty_board() -> List[List[int]]:
    return [[EMPTY for _ in range(SIZE)] for _ in range(SIZE)]


def is_safe(board: List[List[int]], row: int, col: int, num: int) -> bool:
    """Return True if `num` can be placed at board[row][col]."""
    for x in range(SIZE):
        if board[row][x] == num or board[x][col] == num:
            return False
    start_row = row - row % 3
    start_col = col - col % 3
    for i in range(3):
        for j in range(3):
            if board[start_row + i][start_col + j] == num:
                return False
    return True


def fill_board(board: List[List[int]]) -> bool:
    """Fill a board completely using backtracking."""
    for row in range(SIZE):
        for col in range(SIZE):
            if board[row][col] == EMPTY:
                possible = list(range(1, SIZE + 1))
                random.shuffle(possible)
                for candidate in possible:
                    if is_safe(board, row, col, candidate):
                        board[row][col] = candidate
                        if fill_board(board):
                            return True
                        board[row][col] = EMPTY
                return False
    return True


def count_solutions(board: List[List[int]], limit: int = 2) -> int:
    """Count solutions for `board` up to `limit`. Early-exit once the limit is reached."""
    board_copy = deep_copy(board)

    def backtrack() -> int:
        for r in range(SIZE):
            for c in range(SIZE):
                if board_copy[r][c] == EMPTY:
                    total = 0
                    for n in range(1, SIZE + 1):
                        if is_safe(board_copy, r, c, n):
                            board_copy[r][c] = n
                            total += backtrack()
                            board_copy[r][c] = EMPTY
                            if total >= limit:
                                return total
                    return total
        return 1

    return backtrack()


def remove_cells(board: List[List[int]], clues: int) -> None:
    """Remove cells while preserving uniqueness of the solution."""
    cells = [(r, c) for r in range(SIZE) for c in range(SIZE)]
    random.shuffle(cells)
    to_remove = SIZE * SIZE - clues
    removed = 0
    for r, c in cells:
        if removed >= to_remove:
            break
        if board[r][c] == EMPTY:
            continue
        backup = board[r][c]
        board[r][c] = EMPTY
        if count_solutions(board, limit=2) != 1:
            board[r][c] = backup
        else:
            removed += 1


def generate_puzzle(clues: int = 35) -> Tuple[List[List[int]], List[List[int]]]:
    """Generate a puzzle and its solution."""
    if not (17 <= clues <= SIZE * SIZE):
        raise ValueError("clues must be between 17 and 81")
    board = create_empty_board()
    fill_board(board)
    solution = deep_copy(board)
    remove_cells(board, clues)
    puzzle = deep_copy(board)
    return puzzle, solution
