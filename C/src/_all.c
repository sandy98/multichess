#include "common.h"
#include "position.h"
#include "moves.h"
#include "game.h"
#include "pgn.h"
#include "eco.h"

#include "position.c"
#include "moves.c"
#include "game.c"
#include "pgn.c"
#include "eco.c"

ChessGame* test_test() {
    ChessGame* g = init_game(STALEMATE_FEN);
    ChessPosition* p = &g->positions[0];

    FILE* f1 = fopen("/home/ernesto/Programas/2026/chess/games/1.pgn", "r");
    FILE* f2 = fopen("/home/ernesto/Programas/2026/chess/games/2.pgn", "r");

    char* buffer1 = (char*)malloc(4096 * sizeof(char));
    char* buffer2 = (char*)malloc(4096 * sizeof(char));

    fread(buffer1, sizeof(char), 4096, f1);
    fread(buffer2, sizeof(char), 4096, f2);
    fclose(f1);
    fclose(f2);

    printf("Buffer 1:\n%s\n", buffer1);
    printf("Buffer 2:\n%s\n", buffer2); 

    ChessGame* game1 = from_pgn(buffer1);
    ChessGame* game2 = from_pgn(buffer2);   

    if (game1) {
        printf("Game 1, final Position:\n");
        printPosition(&game1->positions[game1->positions_count - 1]);
    }
    if (game2) {
        printf("Game 2, final Position:\n");
        printPosition(&game2->positions[game2->positions_count - 1]);
    }

    if (game1) {
        char* fen1 = position2fen(&game1->positions[game1->positions_count - 1]);
        printf("Game 1, final FEN: %s\n", fen1);
        free(fen1);
    }
    if (game2) {
        char* fen2 = position2fen(&game2->positions[game2->positions_count - 1]);
        printf("Game 2, final FEN: %s\n", fen2);
        free(fen2);
    }

    if (game1) {
        char* pgn1 = to_pgn(game1);
        printf("Game 1, PGN:\n%s\n", pgn1);
        free(pgn1);
    }
    if (game2) {
        char* pgn2 = to_pgn(game2);
        printf("Game 2, PGN:\n%s\n", pgn2);
        free(pgn2);
    }

    free(buffer1);
    free(buffer2);

    if (game1) { 
        free_game(game2);
        return game1;
    } else if (game2) {
        free_game(game1);
        return game2;
    } else {
        fprintf(stderr, "Failed to parse both games from PGN.\n");
        return NULL;
    }
}
