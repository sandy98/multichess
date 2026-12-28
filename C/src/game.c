/*
 * =====================================================================================
 *
 *       Filename:  game.c
 *
 *    Description:  
 *
 *        Version:  0.1
 *        Created:  17/03/26 00:45:25
 *       Revision:  none
 *       Compiler:  gcc
 *
 *         Author:  Domingo Savoretti (c), esavoretti@gmail.com
 *   Organization:  
 *
 * =====================================================================================
 */

#include "game.h"

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline size_t game_header_size() {return sizeof(GameHeader);}

const char* results[] = {"*", "1-0", "1/2-1/2", "0-1"};

GameHeader seven_tag_roster[] = {
    {.label = "Event", .value = "Internet Game" },
    {.label = "Site", .value = "?" },
    {.label = "Date", .value = "" },
    {.label = "Round", .value = "?" },
    {.label = "White", .value = "White Player" },
    {.label = "Black", .value = "Black Player" },
    {.label = "Result", .value = "*" }
};

GameHeader additional_tags[] = {
    {.label = "PlyCount", .value = "0" },
    {.label = "Annotator", .value = "" },
    {.label = "ECO", .value = "" },
    {.label = "WhiteElo", .value = "" },
    {.label = "BlackElo", .value = "" },
    {.label = "FEN", .value = "" },
    {.label = "Setup", .value = "" },
    {.label = "TimeControl", .value = "" },
    {.label = "Time", .value = "" },
    {.label = "Termination", .value = "" },
    {.label = "Mode", .value = "" }
};

int total_tags = 18;

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline const char* get_game_header(const ChessGame* g, const char* label) {
    for (int i = 0; i < 20; i++) {
        if (!strcasecmp(label, g->headers[i].label)) return g->headers[i].value;
    }
    return NULL;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool set_game_header(ChessGame* g, const char* label, const char* value) {
    GameHeader* header = NULL;
    for (int i = 0; i < 20; i++) {
        if (!strcasecmp(label, g->headers[i].label)) {
            header = &g->headers[i];
            break;
        }
    }
    if (header) {
        strcpy(header->value, value);
        return true;
    } else {
        for (int i = 0; i < 20; i++) {
            if (g->headers[i].label[0] == '\0') {
                strcpy(g->headers[i].label, label);
                strcpy(g->headers[i].value, value);
                return true;
            }
        }   
    }
    return false;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline void chess_date(char* buffer) {
    time_t t = time(NULL);
    struct tm* tmx = gmtime(&t);  
    sprintf(buffer + strlen(buffer), "%04d", (tmx->tm_year + 1900));
    strcat(buffer, ".");
    sprintf(buffer + strlen(buffer), "%02d", (tmx->tm_mon + 1));
    strcat(buffer, ".");
    sprintf(buffer + strlen(buffer), "%02d", tmx->tm_mday);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline size_t chess_game_size() {return sizeof(ChessGame);}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline size_t real_game_size(const ChessGame* game) {
    return sizeof(ChessGame) - (600 * sizeof(ChessPosition)) + (sizeof(ChessPosition) * game->positions_count);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline BinGame to_binary(const ChessGame* game) {
    size_t size = real_game_size(game);
    char* binary = (char*)malloc(size); // User must free this memory after use
    if (!binary) return (BinGame){0, NULL};
    memcpy(binary, game, size);
    BinGame binGame = {.size = size, .data = binary};
    return binGame;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline BinGame* to_binary_ptr(const ChessGame* game) {
    BinGame binGame = to_binary(game);
    BinGame* binGamePtr = (BinGame*)malloc(sizeof(BinGame)); // User must free this memory after use
    *binGamePtr = binGame;
    return binGamePtr;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline ChessGame* from_binary(BinGame bingame) {
    ChessGame* game = (ChessGame*)malloc(sizeof(ChessGame));
    if (!game) return NULL;
    memcpy(game, bingame.data, bingame.size);
    return game;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline ChessGame* from_binary_ptr(const BinGame* bingame) {
    return from_binary(*bingame);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
size_t get_binary_size(const BinGame* bingame){
    return bingame->size;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
size_t get_binary_data(const BinGame* bingame){
    return (size_t)bingame->data;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
void free_binary(BinGame* bingame) {
    if (bingame) {
        if (bingame->data) {
            free(bingame->data);
            bingame->data = NULL;
        }
        free(bingame);
        bingame = NULL;
    }
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline int game_length(ChessGame* g) {return g->positions_count;};

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline ChessPosition* game_position(ChessGame* g, unsigned int n) 
{
    if (n >= g->positions_count) n = g->positions_count -1;
    return &g->positions[n];
};

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
ChessGame* init_game(const char* fen) {
    if (!fen) fen = DEFAULT_FEN;
    ChessGame* game = (ChessGame*)calloc(1, sizeof(ChessGame));
    if (!game) return NULL;
    game->positions_count = 1;
    ChessPosition* pos = fen2position(fen);
    // memcpy(&game->positions[0], pos, sizeof(ChessPosition));
    game->positions[0] = *pos;
    free(pos);
    int index = 0;
    for (int n = 0; n < 7; n++) {
        strcpy(game->headers[index].label, seven_tag_roster[n].label);
        strcpy(game->headers[index++].value, seven_tag_roster[n].value);
    }
    for (int n = 0; n < 11; n++) {
        strcpy(game->headers[index].label, additional_tags[n].label);
        strcpy(game->headers[index++].value, additional_tags[n].value);
    }
    chess_date(game->headers[2].value);
    strcpy(game->headers[6].value, get_result_string(game));
    if (strcmp(fen, DEFAULT_FEN)) {
        strcpy(game->headers[12].value, fen);
        strcpy(game->headers[13].value, "1");
    }
    set_game_header(game, "PlyCount", "0");
    return game;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool move(ChessGame* game, const char* san) {
    ChessPosition* newpos = san_move(&game->positions[game->positions_count - 1], san);
    if (newpos) {
        game->positions_count += 1;
        game->positions[game->positions_count - 1] = *newpos;
        free(newpos);
        strcpy(game->headers[6].value, get_result_string(game));
        char ply_count_str[16];
        sprintf(ply_count_str, "%d", game->positions_count - 1);
        set_game_header(game, "PlyCount", ply_count_str);
        return true;
    }
    return false;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
void free_game(ChessGame* game) {
    if (game == NULL) return;
    // printf("DEBUG: Trying to free game 0x%lx\n", (long)game);
    // for (int n = 0; n < game->positions_count; n++) {
    //     free(game->positions[n]);
    //     game->positions[n] = NULL;
    // }
    free(game);
    game = NULL;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
const char* get_result_string(ChessGame* game) {
    if (checkmate(game)) {
        return game->positions[game->positions_count - 1].activeColor == 'w' ? results[3] : results[1];
    } else if (is_draw(game)) {
        return results[2];
    } else {
        return get_game_header(game, "Result") ? get_game_header(game, "Result") : results[0];
    }
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
void safe_free(void* ptr) {
    if (ptr != NULL) {
        // printf("DEBUG: Trying to free 0x%lx\n", (long)ptr);
        free(ptr);
        ptr = NULL;
    }
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool check(ChessGame* game) {
    return is_check(&game->positions[game->positions_count - 1], 
    game->positions[game->positions_count - 1].activeColor);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool checkmate(ChessGame* game){
    //  printf("\nChecking for checkmate at position %d\n", game->positions_count - 1);
     return (is_checkmate(&game->positions[game->positions_count - 1], \
    game->positions[game->positions_count - 1].activeColor));
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool stalemate(ChessGame* game) {
    return is_stalemate(&game->positions[game->positions_count - 1], \
        game->positions[game->positions_count - 1].activeColor);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
void printGamePosition(ChessGame* game, int n) {
    if (n < 0 || n >= game->positions_count) {
        printf("Invalid position number.\n");
        return;
    }
    printPosition(&game->positions[n]);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
void printGamePositionFlipped(ChessGame* game, int n) {
    if (n < 0 || n >= game->positions_count) {
        printf("Invalid position number.\n");
        return;
    }
    printPositionFlipped(&game->positions[n]);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool is_equal_position(ChessPosition* pos1, ChessPosition* pos2) {
    if (!pos1 || !pos2) return false;
    return memcmp(pos1, pos2, 268 ) == 0;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool is_threefold_repetition(ChessGame* game) {
    if (game->positions_count < 3) return false;
    ChessPosition* current = &game->positions[game->positions_count - 1];
    int repetitions = 0;
    for (int i = game->positions_count - 1; i >= 0; i -= 2) {
        if (is_equal_position(current, &game->positions[i])) {
            repetitions += 1;
            if (repetitions == 3) return true;
        }
    }
    return false;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool is_fivefold_repetition(ChessGame* game) {
    if (game->positions_count < 5) return false;
    ChessPosition* current = &game->positions[game->positions_count - 1];
    int repetitions = 0;
    for (int i = game->positions_count - 1; i >= 0; i -= 2) {
        if (is_equal_position(current, &game->positions[i])) {
            repetitions += 1;
            if (repetitions == 5) return true;
        }
    }
    return false;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool is_low_material(ChessPosition* pos, char colour) {
    if (!strchr("wb", colour)) return false;
    int friend_P_count;
    int foe_P_count;
    int friend_N_count;
    int foe_N_count;
    int friend_B_l_count;
    int foe_B_l_count;
    int friend_B_d_count;
    int foe_B_d_count;
    int friend_R_count;
    int foe_R_count;
    int friend_Q_count;
    int foe_Q_count;
    
    if (colour == 'w') {
        friend_P_count = pos->positionInfo.P_count;
        foe_P_count = pos->positionInfo.p_count;
        friend_N_count = pos->positionInfo.N_count;
        foe_N_count = pos->positionInfo.n_count;
        friend_B_l_count = pos->positionInfo.B_l_count;
        foe_B_l_count = pos->positionInfo.b_l_count;
        friend_B_d_count = pos->positionInfo.B_d_count;
        foe_B_d_count = pos->positionInfo.b_d_count;
        friend_R_count = pos->positionInfo.R_count;
        foe_R_count = pos->positionInfo.r_bb;
        friend_Q_count = pos->positionInfo.Q_count;
        foe_Q_count = pos->positionInfo.q_count;
    } else {
        friend_P_count = pos->positionInfo.p_count;
        foe_P_count = pos->positionInfo.P_count;
        friend_N_count = pos->positionInfo.n_count;
        foe_N_count = pos->positionInfo.N_count;
        friend_B_l_count = pos->positionInfo.b_l_count;
        foe_B_l_count = pos->positionInfo.B_l_count;
        friend_B_d_count = pos->positionInfo.b_d_count;
        foe_B_d_count = pos->positionInfo.B_d_count;
        friend_R_count = pos->positionInfo.r_count;
        foe_R_count = pos->positionInfo.R_bb;
        friend_Q_count = pos->positionInfo.q_count;
        foe_Q_count = pos->positionInfo.Q_count;
    }
    int foe_count = foe_Q_count + foe_R_count + foe_B_d_count + foe_B_l_count + foe_N_count + foe_P_count;

    if (friend_P_count | friend_R_count | friend_Q_count) return false;
    if (friend_B_l_count && friend_B_d_count) return false;
    if (friend_B_l_count == 1) {
        // printf("%s\n", "DEBUG: Testing for possible victory with only 1 light squares bishop.");
        BITBOARD h_pawns_count = colour == 'w' ?
            bitlen(pos->positionInfo.p_bb & colpath(0)) :
            bitlen(pos->positionInfo.P_bb & colpath(7));
        if (h_pawns_count || foe_N_count || foe_B_d_count) return false; 
    }
    if (friend_B_d_count == 1) {
        BITBOARD h_pawns_count = colour == 'w' ?
            bitlen(pos->positionInfo.p_bb & colpath(7)) :
            bitlen(pos->positionInfo.P_bb & colpath(0));
        if (h_pawns_count || foe_N_count || foe_B_l_count) return false; 
    }
    if (friend_N_count > 2) return false;
    if ((friend_N_count == 2) && foe_count) return false;
    if (friend_N_count && (friend_B_l_count || friend_B_d_count)) return false;
    if (friend_N_count == 1) {
        BITBOARD h_pawns_count = colour == 'w' ?
            bitlen(pos->positionInfo.p_bb & (colpath(7) | colpath(0))) :
            bitlen(pos->positionInfo.P_bb & (colpath(0) | colpath(7)));
        if (h_pawns_count || foe_N_count || foe_B_l_count|| foe_B_d_count || foe_R_count) return false; 
    }
    return true;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool is_50_moves_rule(ChessGame* game) {
    ChessPosition* pos = &game->positions[game->positions_count - 1];
    return pos->halfMoveClock >= 100;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool is_75_moves_rule(ChessGame* game) {
    ChessPosition* pos = &game->positions[game->positions_count - 1];
    return pos->halfMoveClock >= 150;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool can_be_draw(ChessGame* game) {
    return is_50_moves_rule(game) || is_threefold_repetition(game);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool is_draw(ChessGame* game) {
    bool claimed = game->claimed_draw;
    return (is_low_material_both((&game->positions[game->positions_count -1]))) ||
    is_75_moves_rule(game) || 
    is_fivefold_repetition(game) ||
    stalemate(game) || 
    (can_be_draw(game) && claimed) ||
    (game->forfeit_on_time == 'w' && is_low_material_b(&game->positions[game->positions_count - 1])) ||
    (game->forfeit_on_time == 'b' && is_low_material_w(&game->positions[game->positions_count - 1])); 
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool lowmaterial(ChessGame* game) {
    return (is_low_material_both((&game->positions[game->positions_count -1])));
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool is_defined(ChessGame* game) {
    return (is_draw(game) || checkmate(game) || resigned(game) || timedout(game));
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool is_result(const char* result) {
    for (int i = 0; i < 4; i++) {
        if (!strcmp(result, results[i])) return true;
    }
    return false;
}


#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool has_result(const char* line) {
    for (int i = 0; i < 4; i++) {
        if (!!strstr(line, results[i])) return true;
    }
    return false;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
char* game_label(ChessGame* game) {
    const char* white = get_game_header(game, "White");
    const char* black = get_game_header(game, "Black");
    const char* result = get_game_header(game, "Result");
    char* label = (char*)malloc(1024 * sizeof(char));
    snprintf(label, 1024, "%s vs %s (%s)", white ? white : "Unknown", black ? black : "Unknown", result ? result : "*");
    label = (char*)realloc(label, (strlen(label) + 1) * sizeof(char));
    return label;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
char* game_moves(ChessGame* game) {
    char buffer[4096] = {'\0'};
    for (int n = 1; n < game->positions_count; n++) {
        sprintf(buffer + strlen(buffer),
        "%s ", game->positions[n].positionInfo.origin_san);
    }
    buffer[strlen(buffer) - 1] = '\0';
    return strdup(buffer);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline char* piece_placement_by_number(const ChessGame* game, int n) {
    if (n == -1 || n >= game->positions_count) n = game->positions_count - 1;
    char* pp = (char*)calloc(1, 65);
    if (!pp) return NULL;
    for (int i = 0; i < 64; i++) pp[i] = (char)game->positions[n].piecePlacement[i];
    return pp;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline char* piece_placement(const ChessGame* game) {
    return piece_placement_by_number(game, -1);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline char* fen_by_number(const ChessGame* game, int n) {
    if (n == -1 || n >= game->positions_count) n = game->positions_count - 1;
    return position2fen(&game->positions[n]);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline char* fen(const ChessGame* game) {
    return fen_by_number(game, -1);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline const char* san_by_number(const ChessGame* game, int n) {
    if (n == -1 || n >= game->positions_count) n = game->positions_count - 1;
    return game->positions[n].positionInfo.origin_san;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline const char* san(const ChessGame* game) {
    return san_by_number(game, -1);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline int move_coords_by_number(const ChessGame* game, int n) {
    if (n == -1 || n >= game->positions_count) n = game->positions_count - 1;
    return game->positions[n].positionInfo.origin_coords;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline int move_coords(const ChessGame* game) {
    return move_coords_by_number(game, -1);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline char activeColor_by_number(const ChessGame* game, int n) {
    if (n == -1 || n >= game->positions_count) n = game->positions_count - 1;
    return (char)game->positions[n].activeColor;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline char activeColor(const ChessGame* game) {
    return activeColor_by_number(game, -1);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool is_valid_colour(const char colour) {
    return colour == 'w' || colour == 'b';
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline char resigned(const ChessGame* game) {
    return (char)game->resigned;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline char timedout(const ChessGame* game) {
    return (char)game->forfeit_on_time;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline void resign(ChessGame* game, char colour) {
    if (is_valid_colour(colour)) {
        game->resigned = colour;
    }
    set_game_header(game, "Termination", "Resignation.");
    set_game_header(game, "Result", colour == 'w' ? results[3] : results[1]);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline void forfeit_on_time(ChessGame* game, char colour){
    if (is_valid_colour(colour)) {
        game->forfeit_on_time = colour;
    }
    ChessPosition* current = &game->positions[game->positions_count - 1];
    bool is_low = is_low_material(current, colour == 'w' ? 'b' : 'w');
    if (is_low) {
        set_game_header(game, "Termination", "Forfeit on time with insufficient material");
        set_game_header(game, "Result", results[2]);
    } else {
        set_game_header(game, "Termination", "Forfeit on time.");
        set_game_header(game, "Result", colour == 'w' ? results[3] : results[1]);
    }
}


#ifdef __TEST_EXE__
EMSCRIPTEN_KEEPALIVE
int test_game() {
    ChessGame* game = init_game(NULL);
    move(game, "h2", "h4", 0);
    printPosition(game->positions[game->positions_count - 1]);
    char* fen = position2fen(game->positions[game->positions_count - 1]);
    printf("FEN: %s\n", fen);
    free(fen);
    move(game, "d7", "d5", 0);
    printPosition(game->positions[game->positions_count - 1]);
    fen = position2fen(game->positions[game->positions_count - 1]);
    printf("FEN: %s\n", fen);
    free(fen);
    move(game, "h4", "h5", 0);
    printPosition(game->positions[game->positions_count - 1]);
    fen = position2fen(game->positions[game->positions_count - 1]);
    printf("FEN: %s\n", fen);
    free(fen);
    move(game, "b8", "d7", 0);
    printPosition(game->positions[game->positions_count - 1]);
    fen = position2fen(game->positions[game->positions_count - 1]);
    printf("FEN: %s\n", fen);
    free(fen);
    move(game, "h5", "h6", 0);
    printPosition(game->positions[game->positions_count - 1]);
    fen = position2fen(game->positions[game->positions_count - 1]);
    printf("FEN: %s\n", fen);
    free(fen);
    move(game, "d7", "f6", 0);
    printPosition(game->positions[game->positions_count - 1]);
    fen = position2fen(game->positions[game->positions_count - 1]);
    printf("FEN: %s\n", fen);
    free(fen);
    move(game, "h6", "g7", 0);
    printPosition(game->positions[game->positions_count - 1]);
    fen = position2fen(game->positions[game->positions_count - 1]);
    printf("FEN: %s\n", fen);
    free(fen);
    move(game, "e8", "d7", 0);
    printPosition(game->positions[game->positions_count - 1]);
    fen = position2fen(game->positions[game->positions_count - 1]);
    printf("FEN: %s\n", fen);
    free(fen);
    move(game, "h1", "h6", 0);
    printPosition(game->positions[game->positions_count - 1]);
    fen = position2fen(game->positions[game->positions_count - 1]);
    printf("FEN: %s\n", fen);
    free(fen);
    move(game, "f6", "e8", 0);
    printPosition(game->positions[game->positions_count - 1]);
    fen = position2fen(game->positions[game->positions_count - 1]);
    printf("FEN: %s\n", fen);
    free(fen);
    move(game, "g7", "f8", 'N');
    printPosition(game->positions[game->positions_count - 1]);
    fen = position2fen(game->positions[game->positions_count - 1]);
    printf("FEN: %s\n", fen);
    free(fen);
    if (checkmate(game)) {
        printf("Checkmate detected.\n\n\n");
    } else {
        printf("Checkmate detection failed.\n\n\n");
    }

    free_game(game);
    return 0;
}
#endif

#ifdef __GAME_EXE__
int main() {
    return test_game();
}
#endif

