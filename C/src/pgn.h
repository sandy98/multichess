#ifndef __PGN_H__
#define __PGN_H__

#ifdef __cplusplus
extern "C" {
#endif

#include "common.h"
#include "position.h"
#include "moves.h"
#include "game.h"

int fast_parse_san(const ChessPosition* position, const char* san);

const char* strip_move_number(const char* san);

void suprimir_parentesis(char* str, char opentag, char closetag);

char* to_pgn(const ChessGame* game);

ChessGame* from_pgn(const char* pgn);

char* from_pgn_file_to_pgn(const char* filename);
ChessGame* from_pgn_file(const char* filename);
char* game_label_from_pgn(const char* pgn);

ChessGame* load_moves(const char* pgn_moves);

#ifdef __cplusplus
}
#endif

#endif