#ifndef __ECO_H__
#define __ECO_H__

#ifdef __cplusplus
extern "C" {
#endif
#include "common.h"
#include "game.h"
#include "pgn.h"

typedef struct eco_entry {
    char eco[8];
    char description[128];
    char moves[256];
    int move_count;
    char fen[96];
} EcoEntry;

extern int move_counts[];
extern EcoEntry ecocodes[];

EcoEntry* read_eco_line(const char* filename);

int write_eco_line(FILE* fp, const EcoEntry* ecoentry);

int eco2ecoe(const char* inputfile, const char* outputfile);

bool test_move_counts(int);
const char* classify_game(ChessGame* game);

#ifdef __cplusplus
}
#endif

#endif


