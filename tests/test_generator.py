import os
import sys

import pytest

# make `starter` importable
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'starter'))
sys.path.insert(0, ROOT)

import sudoku_logic as sl


def count_filled(board):
    return sum(1 for row in board for v in row if v != sl.EMPTY)


@pytest.mark.parametrize('clues', [40, 34, 26])
def test_generated_puzzle_uniqueness_and_clues(clues):
    puzzle, solution = sl.generate_puzzle(clues=clues)
    filled = count_filled(puzzle)
    # allow some tolerance: generator aims for `clues` prefilled cells
    assert abs(filled - clues) <= 2
    # uniqueness check
    sols = sl.count_solutions(sl.deep_copy(puzzle), limit=2)
    assert sols == 1
