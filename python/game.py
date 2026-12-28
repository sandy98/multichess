# -*- coding: utf-8 -*-
from ctypes import *
import os
import sys
import shutil
import readline
import json

default_fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

games_lib_file = '/usr/local/lib/libchess.so'

class EcoEntry(Structure):
    _fields_ = [
    ("eco", c_char * 128),
    ("description", c_char * 2048),
    ("moves", c_char * 2048),
    ("len", c_int),
    ("last_fen", c_char * 1024),
    ]

class MoveCoords(Structure):
    _fields_ = [
    ("null", c_char),
    ("sqFrom", c_char),
    ("sqTo", c_char),
    ("promotion", c_char)
    ]

class PackedCoords(Union):
    _fields_ = [
        ("coords", MoveCoords),
        ("packed_coords", c_int)
    ]

class  MovesFrom(Structure):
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
    ("possibleMoves", MovesFrom * 16)
    ]

class ChessPosition(Structure):
    _fields_ = [
    ("piecePlacement", c_int * 64),
    ("activeColor", c_int),
    ("castlingAvailability", c_int),
    ("enPassant", c_int),
    ("halfMoveClock", c_int),
    ("fullMoveNumber", c_int),
    ("positionInfo", PositionInfo)
    ]

class GameHeader(Structure):
    _fields_ = [
    ("label", c_char * 25),
    ("value", c_char * 25)
    ]

class ChessGame(Structure):
    _fields_ = [
    ("headers", GameHeader * 20),
    ("positions", ChessPosition * 600),
    ("positions_count", c_int),
    ("claimed_draw", c_bool)
    ]

try:
    chesslib = CDLL(games_lib_file)
except OSError as error:
    print(f"\nChess library file (libchess.so) not available.\n{error}\n\nExiting now...\n\n")
    sys.exit(1)

DARK_SQUARES = c_uint64.in_dll(chesslib, "DARK_SQUARES").value 
LIGHT_SQUARES = c_uint64.in_dll(chesslib, "LIGHT_SQUARES").value 

load_moves = chesslib.load_moves
load_moves.argtypes = [c_char_p]
load_moves.restype = POINTER(ChessGame)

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

san_move = chesslib.san_move
san_move.argtypes = [POINTER(ChessPosition), c_char_p]
san_move.restype = POINTER(ChessPosition)

is_equal_position = chesslib.is_equal_position
is_equal_position.argtypes = [POINTER(ChessPosition), POINTER(ChessPosition)]
is_equal_position.restype = c_bool

is_threefold_repetition = chesslib.is_threefold_repetition
is_threefold_repetition.argtypes = [POINTER(ChessGame)]
is_threefold_repetition.restype = c_bool

game_position = chesslib.game_position
game_position.argtypes = [POINTER(ChessGame), c_int]
game_position.restype = POINTER(ChessPosition)

position2fen = chesslib.position2fen
position2fen.argtypes = [POINTER(ChessPosition)]
position2fen.restype = c_char_p

fen2position = chesslib.fen2position
fen2position.argtypes = [c_char_p]
fen2position.restype = POINTER(ChessPosition)

init_game = chesslib.init_game
init_game.argtypes = [c_char_p]
init_game.restype = POINTER(ChessGame)

free_game = chesslib.free_game
free_game.argtypes = [POINTER(ChessGame)]
free_game.restype = None

safe_free = chesslib.safe_free
safe_free.argtypes = [c_char_p]
safe_free.restype = None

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

printBitboard = chesslib.printBitboard
printBitboard.argtypes = [c_uint64]
printBitboard.restype = None

possibleMovesCount = chesslib.possibleMovesCount
possibleMovesCount.argtypes = [POINTER(ChessPosition)]
possibleMovesCount.restype = c_int

to_pgn = chesslib.to_pgn
to_pgn.argtypes = [POINTER(ChessGame)]
to_pgn.restype = c_char_p

game_length = chesslib.game_length
game_length.argtypes = [POINTER(ChessGame)]
game_length.restype = c_int

game_moves = chesslib.game_moves
game_moves.argtypes = [POINTER(ChessGame)]
game_moves.restype = c_char_p

def tsv2tsve(infile:str, outfile:str):
    in_fp = None
    out_fp = None
    lines = None

    try:
        in_fp = open(infile, "rb")
    except:
        print(f"File {infile} not found.", file=os.sys.stderr)
        return None
    out_fp = open(outfile, "wb")

    with in_fp:
        lines = in_fp.readlines()

    lines = (line.strip() for line in lines)

    for l in lines:
        [eco, description, moves] = l.split(b"\t")
        game = load_moves(moves)
        if not game:
            print(f"{eco}/{description} could not be loaded.\n", file=os.sys.stderr)
            continue
        moves_count = game_length(game) - 1
        movestr = game_moves(game)
        position = game_position(game, moves_count)
        fen = position2fen(position)
        print(f"Recording {eco.decode()} / {description.decode()}")
        out_fp.write(f"{eco.decode()}\t{description.decode()}\t{movestr.decode()}\t{moves_count}\t{fen.decode()}\n".encode())
        # safe_free(fen)
        free_game(game)

    out_fp.close()

def make_obj(line: str):
    [eco, description, moves, move_count, fen] = line.split('\t')
    return {"eco": eco, "description": description, "moves": moves.strip(), "move_count": int(move_count), "fen": fen}

def tsv2json(infile:str):
    try:
        fd = open(infile, "r")
    except:
        print(f"El archivo {infile} no pudo ser abierto.\n", file=os.sys.stderr)
        return None
    lines = (l.strip() for l in fd.readlines())
    fd.close()
    return [make_obj(l) for l in lines]

def make_json_ecofiles():
    infile:str="../ECO/eco.tsvp"
    json_ecos:list = tsv2json(infile)
    if json_ecos is None:
        return
    outfile:str = "../ECO/eco.json"
    fd = open(outfile, "w")
    json.dump(json_ecos,fd)
    fd.close()
    json_ecos.sort(key=lambda eco: eco['move_count'], reverse=True)
    fd = open("../ECO/eco_sorted_by_mc_desc.json", "w")
    json.dump(json_ecos, fd)
    fd.close()
    s = set()
    for eco in json_ecos:
        s.add(eco['move_count'])
    move_counts = list(s)
    move_counts.sort(reverse=True)
    fd = open("../ECO/move_counts.json", "w")
    json.dump(move_counts, fd)
    fd.close()
    shutil.copy2("../ECO/eco.json", "../emcc/eco.json")
    shutil.copy2("../ECO/eco_sorted_by_mc_desc.json", "../emcc/eco_sorted_by_mc_desc.json")
    shutil.copy2("../ECO/move_counts.json", "../emcc/move_counts.json")
    
def make_c_ecoentries():
    entries = None;
    with open("../ECO/eco_sorted_by_mc_desc.json", "r") as fd:
        entries = json.load(fd)
    print(f"Writing {len(entries)} eco entries\n")
    with open("../C/src/eco.c", "a") as cfd:
        cfd.write("\nEcoEntry ecocodes[] = {\n")
        for entry in entries:
            print(f"""Writing {entry.get("eco")} / {entry.get("description")}""")
            cfd.write(f"""\t{{ .eco = "{entry['eco']}", .description = "{entry['description']}", .moves = "{entry['moves']}", .move_count = {entry['move_count']}, .fen = "{entry['fen']}" }},\n""")
        cfd.write("};\n\n")

class PyChessGame:
    def __init__(self, fen=None):
        self._game = init_game(fen)
        self._flipped = False;
        if not self._game:
            raise MemoryError("Failed to initialize the chess game.")
        if self._game.contents.positions_count == 0:
            self._game.contents.positions_count = 1
        self.show_last_position()

    def __del__(self):
        # print("\nFreeing game resources...")
        free_game(self._game)

    def __len__(self):
        return self._game.contents.positions_count

    def __getitem__(self, index):
        if  index < 0 or index >= self._game.contents.positions_count:
            print("Position index out of range")
            return None
        return self.game_position(index)
    
    def flip(self):
        self._flipped = not self._flipped
        self.show_last_position()
    
    @property
    def flipped(self):
        return self._flipped
    
    @flipped.setter
    def flipped(self, value: bool):
        self._flipped = value;
        self.show_last_position()
    
    def game_position(self, index= None):
        if  index is None or index < 0 or index >= self._game.contents.positions_count:
            index = self._game.contents.positions_count - 1
        return game_position(self._game, index)
    
    def fen(self, index=None):
        if index is not None:
            if index < 0 or index >= self._game.contents.positions_count:
                print("Position index out of range")
                return None
            return position2fen(self.game_position(index)).decode('utf-8')
        return position2fen(self.game_position(self._game.contents.positions_count - 1)).decode('utf-8')

    def san(self, index=None):
        if index is not None:
            if index < 0 or index >= self._game.contents.positions_count:
                print("Position index out of range")
                return None
        else:
            index = self._game.contents.positions_count - 1
        pos = self.game_position(index);
        return pos.contents.positionInfo.origin_san.decode('utf-8')

    @property
    def isThreefoldRepetition(self):
        return is_threefold_repetition(self._game)
        
    @property
    def activeColor(self):
        # return chr(self.game_position().activeColor)
        return chr(self.game_position().contents.activeColor)

    @property
    def check(self):
        return check(self._game)
    
    @property
    def checkmate(self):
        return checkmate(self._game)

    @property
    def stalemate(self):
        return stalemate(self._game)

    results = ["*", "1-0", "0-1", "1/2-1/2"]
    
    @property
    def result(self):
        if self.checkmate:
            pos = self.game_position()
            ac = chr(pos.contents.activeColor)
            return self.results[1] if ac == 'b' else self.results[2]
        elif self.stalemate:
            return self.results[3]
        elif self.isThreefoldRepetition:
            return self.results[3]
        else:
            return self.results[0]
    
    def move(self, san):
        oldnumpos = self._game.contents.positions_count
        result = move(self._game, san.encode('utf-8'))
        if not result:
            print(f"\nInvalid move: {san}")
        else:
            if self._game.contents.positions_count == oldnumpos:
                self._game.contents.positions_count += 1
            self.show_last_position()
        return result
    
    def show_position(self, n=0):
        func = printGamePositionFlipped if self.flipped else printGamePosition
        if n < 0 or n >= self._game.contents.positions_count:
            print(f"Position {n} index out of range")
            return
        func(self._game, n)
        print(f"\n   {self.san(n)} / FEN after move {n}: {self.fen(n)}")

    def show_last_position(self):
        if self._game.contents.positions_count == 0:
            print("No positions in the game.")
            return
        self.show_position(self._game.contents.positions_count - 1)
        if self.checkmate:
            print(f"\nCheckmate! {self.result}\n")
        elif self.stalemate:
            print(f"\nStalemate! {self.result}\n")
        elif self.isThreefoldRepetition:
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
        if move_input.lower() in ['exit', 'quit']:
            print("Exiting game.")
            del game
            break
        try:
            if not game.move(move_input):
                print("Please enter a valid move.")
            else:
                if game.checkmate or game.stalemate or game.isThreefoldRepetition:
                    print("\n\nGame over!")
                    del game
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
            f.write("")  # Create an empty history file
        readline.read_history_file(".game_history.txt")
        readline.set_history_length(1000)
        

    print(f"Chess library version: {chessversion().decode('utf-8')}")
    fen_to_use = (sys.argv[1] if len(sys.argv) > 1 else default_fen).encode('utf-8')
    playgame(fen=fen_to_use)
    while True:
        cont = input("Do you want to play another game? (y/n): ")
        if cont.lower() == 'y':
            playgame(fen=fen_to_use)
        elif cont.lower() == 'n':
            print("Thanks for playing!")
            break
        else:
            print("Please enter 'y' or 'n'.")
    try:
        readline.write_history_file(".game_history.txt")
    except:
        sys.stderr.write("\n\nError saving history file.\n")
        sys.stderr.flush()

if __name__ == "__main__":
    main()
