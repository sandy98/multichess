/*
 * =====================================================================================
 *
 *       Filename:  game.h
 *
 *    Description:  
 *
 *        Version:  0.1
 *        Created:  17/03/26 00:19:57
 *       Revision:  none
 *       Compiler:  gcc
 *
 *         Author:  Domingo Savoretti (), esavoretti@gmail.com
 *   Organization:  
 *
 * =====================================================================================
 */
#ifndef __GAME_H__
#define __GAME_H__

#ifdef __cplusplus
extern "C" {
#endif

#include "common.h"
#include "position.h"
#include "moves.h"

typedef struct game_header {
    char label[25];
    char value[128];
} GameHeader;
size_t game_header_size();

extern GameHeader seven_tag_roster[];
extern GameHeader additional_tags[];

extern const char* results[];

typedef struct chess_game {
  GameHeader headers[20];
  int positions_count;
  int claimed_draw;
  int resigned;
  int forfeit_on_time;
  ChessPosition positions[600];
} ChessGame;

size_t chess_game_size();
size_t real_game_size(const ChessGame* game);

typedef struct bin_game {
    size_t size;
    char* data;
} BinGame;

BinGame to_binary(const ChessGame* game);
BinGame* to_binary_ptr(const ChessGame* game);
ChessGame* from_binary(const BinGame bingame);
ChessGame* from_binary_ptr(const BinGame* bingame);
size_t get_binary_size(const BinGame* bingame);
size_t get_binary_data(const BinGame* bingame);
void free_binary(BinGame* bingame);

const char* get_game_header(const ChessGame*, const char* label);
bool set_game_header(ChessGame*, const char* label, const char* value);

int game_length(ChessGame*);
ChessPosition* game_position(ChessGame* g, unsigned int n); 

ChessGame* init_game(const char* fen);

void chess_date(char* buffer);

bool move(ChessGame* game, const char* san);

void free_game(ChessGame* game);
void safe_free(void* ptr);

/**/

#define CHECK(game) (is_check(game->positions[game->current_position], \
    game->positions[game->current_position]->activeColor))
#define CHECKMATE(game) (is_checkmate(game->positions[game->positions_count - 1], \
    game->positions[game->positions_count - 1]->activeColor))
#define STALEMATE(game) (is_stalemate(game->positions[game->positions_count - 1], \
    game->positions[game->positions_count - 1]->activeColor))

bool check(ChessGame* game);
bool checkmate(ChessGame* game);
bool stalemate(ChessGame* game);

void printGamePosition(ChessGame* game, int n);
void printGamePositionFlipped(ChessGame* game, int n);

bool is_equal_position(ChessPosition* pos1, ChessPosition* pos2);

bool is_threefold_repetition(ChessGame* game);
bool is_fivefold_repetition(ChessGame* game);
bool is_50_moves_rule(ChessGame* game);
bool is_75_moves_rule(ChessGame* game);

bool is_low_material(ChessPosition* pos, char colour);
#define is_low_material_w(pos) (is_low_material((pos), 'w'))
#define is_low_material_b(pos) (is_low_material((pos), 'b'))
#define is_low_material_both(pos) (is_low_material_w((pos)) && is_low_material_b((pos)))

bool lowmaterial(ChessGame* game);

bool can_be_draw(ChessGame* game);
bool is_draw(ChessGame* game);
bool is_defined(ChessGame* game);

bool is_result(const char* result);
bool has_result(const char* line);
const char* get_result_string(ChessGame* game);

char* game_label(ChessGame* game);

char* game_moves(ChessGame* game);

char* piece_placement_by_number(const ChessGame* game, int n);
char* piece_placement(const ChessGame* game);

char* fen_by_number(const ChessGame* game, int n);
char* fen(const ChessGame* game);

const char* san_by_number(const ChessGame* game, int n);
const char* san(const ChessGame* game);

int move_coords_by_number(const ChessGame* game, int n);
int move_coords(const ChessGame* game);

char activeColor_by_number(const ChessGame* game, int n);
char activeColor(const ChessGame* game);

bool is_valid_colour(const char colour);
char resigned(const ChessGame* game);
char timedout(const ChessGame* game);
void resign(ChessGame* game, char colour);
void forfeit_on_time(ChessGame* game, char colour);

int test_game();

#ifdef __GAME_EXE__
int main();
#endif

#ifdef __cplusplus
}
#endif

#endif

/**/
