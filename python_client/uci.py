# -*- coding: utf-8 -*-
import sys, subprocess, asyncio, readline
from game import *

SF_PATH = '/usr/games/stockfish'

async def play(human: str, engine, chessgame: PyChessGame):
    chessgame.flipped = human == 'b'
    engine.stdin.write(b'uci\n')
    await engine.stdin.drain()
    while True:
        sfline = await engine.stdout.readline()
        if sfline.decode().startswith('uciok'):
            print("Stockfish started.")
            break;
    engine.stdin.write(b'isready\n')
    await engine.stdin.drain()
    while True:
        if chessgame.checkmate or chessgame.stalemate or chessgame.isThreefoldRepetition:
            print("\n\nGame over!")
            break
        if chessgame.activeColor == human:
            move_input = input("Enter your move: ")
            if move_input.lower() in ['exit', 'quit']:
                break
            try:
                if not chessgame.move(move_input):
                    print("Please enter a valid move.")
                else:
                    if chessgame.checkmate or chessgame.stalemate or chessgame.isThreefoldRepetition:
                        print("\n\nGame over!")
                        break
            except ValueError:
                print("Invalid input format. Please enter moves in the format: 'Nf3'.")
        else:
            position = chessgame.game_position()
            fen = chessgame.fen()
            if len(chessgame) > 1:
                ucimove = to_uci(position.contents.positionInfo.origin_coords)
                ucistr = f"position fen {fen} moves {ucimove}\n".encode()
            else:
                ucistr = f"position fen {fen}\n".encode()
            engine.stdin.write(ucistr)
            await engine.stdin.drain()
            engine.stdin.write(b"go movetime 1000\n")
            sfline = b''
            while not sfline.startswith(b'bestmove'):
                sfline = await engine.stdout.readline()
                if (sfline.startswith(b'bestmove')):
                    [_, move] = sfline.decode().split(" ")[:2]
                    if (not chessgame.move(move)):
                        print("|nBUG: stockfish sent an invalid move!\n")                
                    break


    print("Exiting game.")
    del chessgame
    engine.stdin.write(b'quit\n')
    await engine.wait()
    print("Stockfish finished.")


async def uci_game(pygame=None):
    if pygame is None:
        print("\nBye, thanks for NOT playing...")
        return
    
    human = None
    while not human:
        colorchoice = input("Choose 1 to play white, 2 black, Q for exit: ")
        if (colorchoice == 'Q' or colorchoice == 'q'):
            print("\nBye, thanks for NOT playing...")
            return
        human = 'w' if colorchoice == '1' else 'b'  if colorchoice == '2' else None

    sf = await asyncio.create_subprocess_exec(SF_PATH, 
                                                     stdin=asyncio.subprocess.PIPE,
                                                     stdout=asyncio.subprocess.PIPE)

    await play(human, sf, pygame)

    print(f"\nBye, thanks for playing {'white' if human == 'w' else 'black'} vs Stockfish...")
    

def main():
    subprocess.run(["clear"])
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
    print(f"\nStarting new game vs. Stockfish...\n\n")
    asyncio.run(uci_game(PyChessGame()))

if __name__ == '__main__':
    main()

