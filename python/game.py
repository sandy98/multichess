# -*- coding: utf-8 -*-
from ctypes import *
import os
import sys
import shutil
import readline
import json

default_fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

_local_lib = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "C", "lib", "libchess.so"))
games_lib_file = "/usr/local/lib/libchess.so" if os.path.exists("/usr/local/lib/libchess.so") else _local_lib


class EcoEntry(Structure):
    _fields_ = [
        ("eco", c_char * 8),
        ("description", c_char * 128),
        ("moves", c_char * 256),
        ("move_count", c_int),
        ("fen", c_char * 96),
    ]


class MoveCoords(Structure):
    _fields_ = [
        ("null", c_char),
        ("sqFrom", c_char),
        ("sqTo", c_char),
        ("promotion", c_char),
    ]


class PackedCoords(Union):
    _fields_ = [
        ("coords", MoveCoords),
        ("packed_coords", c_int),
    ]


class MovesFrom(Structure):
    _fields_ = [
        ("sqFrom", c_int),
        ("sqsTo", c_uint64),
    ]


class PositionInfo(Structure):
    _fields_ = [
        ("K_bb", c_uint64),
        ("Q_bb", c_uint64),
        ("R_bb", c_uint64),
        ("B_bb", c_uint64),
        ("B_l_bb", c_uint64),
        ("B_d_bb", c_uint64),
        ("N_bb", c_uint64),
        ("P_bb", c_uint64),
        ("k_bb", c_uint64),
        ("q_bb", c_uint64),
        ("r_bb", c_uint64),
        ("b_bb", c_uint64),
        ("b_l_bb", c_uint64),
        ("b_d_bb", c_uint64),
        ("n_bb", c_uint64),
        ("p_bb", c_uint64),
        ("Wh_bb", c_uint64),
        ("Bl_bb", c_uint64),
        ("All_bb", c_uint64),
        ("K_count", c_int),
        ("Q_count", c_int),
        ("R_count", c_int),
        ("B_count", c_int),
        ("B_l_count", c_int),
        ("B_d_count", c_int),
        ("N_count", c_int),
        ("P_count", c_int),
        ("k_count", c_int),
        ("q_count", c_int),
        ("r_count", c_int),
        ("b_count", c_int),
        ("b_l_count", c_int),
        ("b_d_count", c_int),
        ("n_count", c_int),
        ("p_count", c_int),
        ("Wh_count", c_int),
        ("Bl_count", c_int),
        ("All_count", c_int),
        ("origin_coords", c_int),
        ("origin_san", c_char * 12),
        ("possibleMoves", MovesFrom * 16),
    ]


class ChessPosition(Structure):
    _fields_ = [
        ("piecePlacement", c_int * 64),
        ("activeColor", c_int),
        ("castlingAvailability", c_int),
        ("enPassant", c_int),
        ("halfMoveClock", c_int),
        ("fullMoveNumber", c_int),
        ("positionInfo", PositionInfo),
    ]


class GameHeader(Structure):
    _fields_ = [
        ("label", c_char * 25),
        ("value", c_char * 128),
    ]


class ChessGame(Structure):
    _fields_ = [
        ("headers", GameHeader * 20),
        ("positions_count", c_int),
        ("claimed_draw", c_int),
        ("resigned", c_int),
        ("forfeit_on_time", c_int),
        ("positions", ChessPosition * 600),
    ]


try:
    chesslib = CDLL(games_lib_file)
except OSError as error:
    print(f"\nChess library file (libchess.so) not available.\n{error}\n\nExiting now...\n\n")
    sys.exit(1)

DARK_SQUARES = c_uint64.in_dll(chesslib, "DARK_SQUARES").value
LIGHT_SQUARES = c_uint64.in_dll(chesslib, "LIGHT_SQUARES").value

# --- C function bindings ---

safe_free = chesslib.safe_free
safe_free.argtypes = [c_void_p]
safe_free.restype = None


def _consume_c_str(ptr) -> str:
    if not ptr:
        return ""
    try:
        return string_at(ptr).decode("utf-8")
    finally:
        safe_free(ptr)


def _to_c_bytes(val):
    if val is None:
        return None
    return val if isinstance(val, bytes) else str(val).encode("utf-8")


load_moves = chesslib.load_moves
load_moves.argtypes = [c_char_p]
load_moves.restype = POINTER(ChessGame)

from_pgn = chesslib.from_pgn
from_pgn.argtypes = [c_char_p]
from_pgn.restype = POINTER(ChessGame)

to_uci = chesslib.to_uci
to_uci.argtypes = [c_int]
to_uci.restype = c_char_p

pack = chesslib.pack
pack.argtypes = [c_int, c_int, c_char]
pack.restype = c_int

unpack = chesslib.unpack
unpack.argtypes = [c_int]
unpack.restype = MoveCoords

chessversion = chesslib.version
chessversion.argtypes = []
chessversion.restype = c_char_p

can_be_draw = chesslib.can_be_draw
can_be_draw.argtypes = [POINTER(ChessGame)]
can_be_draw.restype = c_bool

is_draw = chesslib.is_draw
is_draw.argtypes = [POINTER(ChessGame)]
is_draw.restype = c_bool

is_defined = chesslib.is_defined
is_defined.argtypes = [POINTER(ChessGame)]
is_defined.restype = c_bool

san_move = chesslib.san_move
san_move.argtypes = [POINTER(ChessPosition), c_char_p]
san_move.restype = POINTER(ChessPosition)

is_equal_position = chesslib.is_equal_position
is_equal_position.argtypes = [POINTER(ChessPosition), POINTER(ChessPosition)]
is_equal_position.restype = c_bool

is_threefold_repetition = chesslib.is_threefold_repetition
is_threefold_repetition.argtypes = [POINTER(ChessGame)]
is_threefold_repetition.restype = c_bool

is_fivefold_repetition = chesslib.is_fivefold_repetition
is_fivefold_repetition.argtypes = [POINTER(ChessGame)]
is_fivefold_repetition.restype = c_bool

is_50_moves_rule = chesslib.is_50_moves_rule
is_50_moves_rule.argtypes = [POINTER(ChessGame)]
is_50_moves_rule.restype = c_bool

is_75_moves_rule = chesslib.is_75_moves_rule
is_75_moves_rule.argtypes = [POINTER(ChessGame)]
is_75_moves_rule.restype = c_bool

lowmaterial = chesslib.lowmaterial
lowmaterial.argtypes = [POINTER(ChessGame)]
lowmaterial.restype = c_bool

game_position = chesslib.game_position
game_position.argtypes = [POINTER(ChessGame), c_uint]
game_position.restype = POINTER(ChessPosition)

_raw_position2fen = chesslib.position2fen
_raw_position2fen.argtypes = [POINTER(ChessPosition)]
_raw_position2fen.restype = c_void_p


def position2fen(pos) -> bytes:
    return _consume_c_str(_raw_position2fen(pos)).encode("utf-8")


fen2position = chesslib.fen2position
fen2position.argtypes = [c_char_p]
fen2position.restype = POINTER(ChessPosition)

init_game = chesslib.init_game
init_game.argtypes = [c_char_p]
init_game.restype = POINTER(ChessGame)

free_game = chesslib.free_game
free_game.argtypes = [POINTER(ChessGame)]
free_game.restype = None

move = chesslib.move
move.argtypes = [POINTER(ChessGame), c_char_p]
move.restype = c_bool

is_check = chesslib.is_check
is_check.argtypes = [POINTER(ChessPosition), c_char]
is_check.restype = c_bool

is_checkmate = chesslib.is_checkmate
is_checkmate.argtypes = [POINTER(ChessPosition), c_char]
is_checkmate.restype = c_bool

is_stalemate = chesslib.is_stalemate
is_stalemate.argtypes = [POINTER(ChessPosition), c_char]
is_stalemate.restype = c_bool

check = chesslib.check
check.argtypes = [POINTER(ChessGame)]
check.restype = c_bool

checkmate = chesslib.checkmate
checkmate.argtypes = [POINTER(ChessGame)]
checkmate.restype = c_bool

stalemate = chesslib.stalemate
stalemate.argtypes = [POINTER(ChessGame)]
stalemate.restype = c_bool

get_result_string = chesslib.get_result_string
get_result_string.argtypes = [POINTER(ChessGame)]
get_result_string.restype = c_char_p

get_game_header = chesslib.get_game_header
get_game_header.argtypes = [POINTER(ChessGame), c_char_p]
get_game_header.restype = c_char_p

set_game_header = chesslib.set_game_header
set_game_header.argtypes = [POINTER(ChessGame), c_char_p, c_char_p]
set_game_header.restype = c_bool

_resign_c = chesslib.resign
_resign_c.argtypes = [POINTER(ChessGame), c_char]
_resign_c.restype = None

_forfeit_on_time_c = chesslib.forfeit_on_time
_forfeit_on_time_c.argtypes = [POINTER(ChessGame), c_char]
_forfeit_on_time_c.restype = None

_resigned_c = chesslib.resigned
_resigned_c.argtypes = [POINTER(ChessGame)]
_resigned_c.restype = c_char

_timedout_c = chesslib.timedout
_timedout_c.argtypes = [POINTER(ChessGame)]
_timedout_c.restype = c_char

san_by_number = chesslib.san_by_number
san_by_number.argtypes = [POINTER(ChessGame), c_int]
san_by_number.restype = c_char_p

activeColor_by_number = chesslib.activeColor_by_number
activeColor_by_number.argtypes = [POINTER(ChessGame), c_int]
activeColor_by_number.restype = c_char

classify_game = chesslib.classify_game
classify_game.argtypes = [POINTER(ChessGame)]
classify_game.restype = c_char_p

printPosition = chesslib.printPosition
printPosition.argtypes = [POINTER(ChessPosition)]
printPosition.restype = None

printPositionFlipped = chesslib.printPositionFlipped
printPositionFlipped.argtypes = [POINTER(ChessPosition)]
printPositionFlipped.restype = None

printGamePosition = chesslib.printGamePosition
printGamePosition.argtypes = [POINTER(ChessGame), c_int]
printGamePosition.restype = None

printGamePositionFlipped = chesslib.printGamePositionFlipped
printGamePositionFlipped.argtypes = [POINTER(ChessGame), c_int]
printGamePositionFlipped.restype = None

_raw_sprintPosition = chesslib.sprintPosition
_raw_sprintPosition.argtypes = [POINTER(ChessPosition)]
_raw_sprintPosition.restype = c_void_p

_raw_sprintPositionFlipped = chesslib.sprintPositionFlipped
_raw_sprintPositionFlipped.argtypes = [POINTER(ChessPosition)]
_raw_sprintPositionFlipped.restype = c_void_p

printBitboard = chesslib.printBitboard
printBitboard.argtypes = [c_uint64]
printBitboard.restype = None

possibleMovesCount = chesslib.possibleMovesCount
possibleMovesCount.argtypes = [POINTER(ChessPosition)]
possibleMovesCount.restype = c_int

_raw_to_pgn = chesslib.to_pgn
_raw_to_pgn.argtypes = [POINTER(ChessGame)]
_raw_to_pgn.restype = c_void_p


def to_pgn(game) -> bytes:
    return _consume_c_str(_raw_to_pgn(game)).encode("utf-8")


_raw_game_label = chesslib.game_label
_raw_game_label.argtypes = [POINTER(ChessGame)]
_raw_game_label.restype = c_void_p

_raw_game_moves = chesslib.game_moves
_raw_game_moves.argtypes = [POINTER(ChessGame)]
_raw_game_moves.restype = c_void_p


def game_moves(game) -> bytes:
    return _consume_c_str(_raw_game_moves(game)).encode("utf-8")


game_length = chesslib.game_length
game_length.argtypes = [POINTER(ChessGame)]
game_length.restype = c_int


# --- ECO dataset generation helpers ---

def tsv2tsve(infile: str, outfile: str):
    try:
        in_fp = open(infile, "rb")
    except OSError:
        print(f"File {infile} not found.", file=sys.stderr)
        return None
    out_fp = open(outfile, "wb")

    with in_fp:
        lines = in_fp.readlines()

    lines = (line.strip() for line in lines)

    for l in lines:
        [eco, description, moves] = l.split(b"\t")
        game = load_moves(moves)
        if not game:
            print(f"{eco}/{description} could not be loaded.\n", file=sys.stderr)
            continue
        moves_count = game_length(game) - 1
        movestr = game_moves(game)
        position = game_position(game, moves_count)
        fen = position2fen(position)
        print(f"Recording {eco.decode()} / {description.decode()}")
        out_fp.write(
            f"{eco.decode()}\t{description.decode()}\t{movestr.decode()}\t{moves_count}\t{fen.decode()}\n".encode()
        )
        free_game(game)

    out_fp.close()


def make_obj(line: str):
    [eco, description, moves, move_count, fen] = line.split("\t")
    return {
        "eco": eco,
        "description": description,
        "moves": moves.strip(),
        "move_count": int(move_count),
        "fen": fen,
    }


def tsv2json(infile: str):
    try:
        fd = open(infile, "r")
    except OSError:
        print(f"El archivo {infile} no pudo ser abierto.\n", file=sys.stderr)
        return None
    lines = (l.strip() for l in fd.readlines())
    fd.close()
    return [make_obj(l) for l in lines]


def make_json_ecofiles():
    infile: str = "../ECO/eco.tsvp"
    json_ecos: list = tsv2json(infile)
    if json_ecos is None:
        return
    with open("../ECO/eco.json", "w") as fd:
        json.dump(json_ecos, fd)
    json_ecos.sort(key=lambda eco: eco["move_count"], reverse=True)
    with open("../ECO/eco_sorted_by_mc_desc.json", "w") as fd:
        json.dump(json_ecos, fd)
    move_counts = sorted({eco["move_count"] for eco in json_ecos}, reverse=True)
    with open("../ECO/move_counts.json", "w") as fd:
        json.dump(move_counts, fd)
    shutil.copy2("../ECO/eco.json", "../emcc/eco.json")
    shutil.copy2("../ECO/eco_sorted_by_mc_desc.json", "../emcc/eco_sorted_by_mc_desc.json")
    shutil.copy2("../ECO/move_counts.json", "../emcc/move_counts.json")


def make_c_ecoentries():
    with open("../ECO/eco_sorted_by_mc_desc.json", "r") as fd:
        entries = json.load(fd)
    print(f"Writing {len(entries)} eco entries\n")
    with open("../C/src/eco.c", "a") as cfd:
        cfd.write("\nEcoEntry ecocodes[] = {\n")
        for entry in entries:
            print(f"""Writing {entry.get("eco")} / {entry.get("description")}""")
            cfd.write(
                f"""\t{{ .eco = "{entry['eco']}", .description = "{entry['description']}", .moves = "{entry['moves']}", .move_count = {entry['move_count']}, .fen = "{entry['fen']}" }},\n"""
            )
        cfd.write("};\n\n")


# --- Aligned Python Game Wrapper ---

class PyChessGame:
    results = ["*", "1-0", "0-1", "1/2-1/2"]

    def __init__(self, fen=None, _ptr=None, show=True):
        self._flipped = False
        self._game = _ptr if _ptr is not None else init_game(_to_c_bytes(fen))
        if not self._game:
            raise MemoryError("Failed to initialize the chess game.")
        if show:
            self.show_last_position()

    @classmethod
    def from_pgn(cls, pgn: str, show=False):
        ptr = from_pgn(_to_c_bytes(pgn))
        return cls(_ptr=ptr, show=show) if ptr else None

    @classmethod
    def load_moves(cls, moves: str, show=False):
        ptr = load_moves(_to_c_bytes(moves))
        return cls(_ptr=ptr, show=show) if ptr else None

    def free(self):
        if getattr(self, "_game", None):
            free_game(self._game)
            self._game = None

    def __del__(self):
        self.free()

    def _normalize_index(self, index=None) -> int:
        count = self.length
        if count <= 0:
            return 0
        if index is None or index < 0 or index >= count:
            return count - 1
        return index

    def __len__(self):
        return self.length

    def __getitem__(self, index):
        if index < 0 or index >= self.length:
            print("Position index out of range")
            return None
        return self.position(index)

    @property
    def length(self) -> int:
        return game_length(self._game) if self._game else 0

    def flip(self):
        self._flipped = not self._flipped
        self.show_last_position()

    @property
    def flipped(self) -> bool:
        return self._flipped

    @flipped.setter
    def flipped(self, value: bool):
        self._flipped = value
        self.show_last_position()

    def position(self, index=-1):
        return game_position(self._game, self._normalize_index(index))

    def game_position(self, index=None):
        return self.position(index)

    def possible_moves_count(self, index=-1) -> int:
        return possibleMovesCount(self.position(index))

    def fen_at(self, index=-1) -> str:
        return _consume_c_str(_raw_position2fen(self.position(index)))

    def fen(self, index=None):
        if index is not None and (index < 0 or index >= self.length):
            print("Position index out of range")
            return None
        return self.fen_at(index)

    def san_at(self, index=-1) -> str:
        raw = san_by_number(self._game, self._normalize_index(index))
        return raw.decode("utf-8") if raw else ""

    def san(self, index=None):
        if index is not None and (index < 0 or index >= self.length):
            print("Position index out of range")
            return None
        return self.san_at(index)

    def active_color_at(self, index=-1) -> str:
        raw = activeColor_by_number(self._game, self._normalize_index(index))
        return raw.decode("utf-8") if raw else ""

    @property
    def active_color(self) -> str:
        return self.active_color_at(-1)

    @property
    def activeColor(self) -> str:
        return self.active_color

    @property
    def check(self) -> bool:
        return bool(check(self._game)) if self._game else False

    @property
    def checkmate(self) -> bool:
        return bool(checkmate(self._game)) if self._game else False

    @property
    def stalemate(self) -> bool:
        return bool(stalemate(self._game)) if self._game else False

    @property
    def draw(self) -> bool:
        return bool(is_draw(self._game)) if self._game else False

    @property
    def can_be_draw(self) -> bool:
        return bool(can_be_draw(self._game)) if self._game else False

    @property
    def defined(self) -> bool:
        return bool(is_defined(self._game)) if self._game else False

    @property
    def threefold_repetition(self) -> bool:
        return bool(is_threefold_repetition(self._game)) if self._game else False

    @property
    def isThreefoldRepetition(self) -> bool:
        return self.threefold_repetition

    @property
    def fivefold_repetition(self) -> bool:
        return bool(is_fivefold_repetition(self._game)) if self._game else False

    @property
    def fifty_moves_rule(self) -> bool:
        return bool(is_50_moves_rule(self._game)) if self._game else False

    @property
    def seventyfive_moves_rule(self) -> bool:
        return bool(is_75_moves_rule(self._game)) if self._game else False

    @property
    def low_material(self) -> bool:
        return bool(lowmaterial(self._game)) if self._game else False

    @property
    def resigned(self) -> str:
        if not self._game:
            return ""
        raw = _resigned_c(self._game)
        return raw.decode("utf-8") if raw and raw != b"\x00" else ""

    @property
    def timed_out(self) -> str:
        if not self._game:
            return ""
        raw = _timedout_c(self._game)
        return raw.decode("utf-8") if raw and raw != b"\x00" else ""

    @property
    def result(self) -> str:
        if not self._game:
            return "*"
        raw = get_result_string(self._game)
        return raw.decode("utf-8") if raw else "*"

    @property
    def pgn(self) -> str:
        return _consume_c_str(_raw_to_pgn(self._game)) if self._game else ""

    @property
    def label(self) -> str:
        return _consume_c_str(_raw_game_label(self._game)) if self._game else ""

    @property
    def eco(self) -> str:
        if not self._game:
            return ""
        raw = classify_game(self._game)
        return raw.decode("utf-8") if raw else ""

    def get_header(self, label: str) -> str:
        if not self._game:
            return ""
        raw = get_game_header(self._game, _to_c_bytes(label))
        return raw.decode("utf-8") if raw else ""

    def set_header(self, label: str, value: str) -> bool:
        if not self._game:
            return False
        return bool(set_game_header(self._game, _to_c_bytes(label), _to_c_bytes(value)))

    def resign(self, colour: str):
        if self._game and colour:
            _resign_c(self._game, colour[0].encode("utf-8"))

    def forfeit_on_time(self, colour: str):
        if self._game and colour:
            _forfeit_on_time_c(self._game, colour[0].encode("utf-8"))

    def move(self, san: str, show=True) -> bool:
        res = bool(move(self._game, _to_c_bytes(san)))
        if not res:
            print(f"\nInvalid move: {san}")
        elif show:
            self.show_last_position()
        return res

    def sprint_position(self, index=-1) -> str:
        pos = self.position(index)
        raw_fn = _raw_sprintPositionFlipped if self._flipped else _raw_sprintPosition
        return _consume_c_str(raw_fn(pos))

    def show_position(self, n=0):
        func = printGamePositionFlipped if self.flipped else printGamePosition
        if n < 0 or n >= self.length:
            print(f"Position {n} index out of range")
            return
        func(self._game, n)
        print(f"\n   {self.san(n)} / FEN after move {n}: {self.fen(n)}")

    def show_last_position(self):
        if self.length == 0:
            print("No positions in the game.")
            return
        self.show_position(self.length - 1)
        if self.checkmate:
            print(f"\nCheckmate! {self.result}\n")
        elif self.stalemate:
            print(f"\nStalemate! {self.result}\n")
        elif self.threefold_repetition:
            print(f"\nThreefold repetition! {self.result}\n")
        elif self.check:
            print(f"\nCheck! {self.result}\n")
        else:
            print(f"\n{self.result}\n")


def playgame(fen=default_fen):
    import subprocess
    subprocess.run("clear" if os.name == "posix" else "cls", shell=True)

    print(f"Welcome to PyChess!\nVersion: {chessversion().decode('utf-8')}\nStarting a new game...\n")

    game = PyChessGame(fen=fen)
    while True:
        move_input = input("Enter your move: ")
        if move_input.lower() in ["exit", "quit"]:
            print("Exiting game.")
            game.free()
            break
        try:
            if not game.move(move_input):
                print("Please enter a valid move.")
            else:
                if game.checkmate or game.stalemate or game.threefold_repetition:
                    print("\n\nGame over!")
                    game.free()
                    break
        except ValueError:
            print("Invalid input format. Please enter moves in the format: 'Nf3'.")


def main():
    try:
        readline.read_history_file(".game_history.txt")
        readline.set_history_length(1000)
    except FileNotFoundError as e:
        sys.stderr.write(f"History file not found: {e}\nCreating a new history file...\n")
        sys.stderr.flush()
        with open(".game_history.txt", "w") as f:
            f.write("")
        readline.read_history_file(".game_history.txt")
        readline.set_history_length(1000)

    print(f"Chess library version: {chessversion().decode('utf-8')}")
    fen_to_use = (sys.argv[1] if len(sys.argv) > 1 else default_fen).encode("utf-8")
    playgame(fen=fen_to_use)
    while True:
        cont = input("Do you want to play another game? (y/n): ")
        if cont.lower() == "y":
            playgame(fen=fen_to_use)
        elif cont.lower() == "n":
            print("Thanks for playing!")
            break
        else:
            print("Please enter 'y' or 'n'.")
    try:
        readline.write_history_file(".game_history.txt")
    except OSError:
        sys.stderr.write("\n\nError saving history file.\n")
        sys.stderr.flush()


if __name__ == "__main__":
    main()
