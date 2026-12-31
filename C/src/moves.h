#ifndef __MOVES_H__
#define __MOVES_H__

#ifdef __cplusplus
extern "C" {
#endif

#include "common.h"
#include "position.h"
// Function declarations for move-related operations

extern const char* SAN_CHARS;

typedef struct move_coords {
    char null; // Placeholder for alignment
    char sqFrom; // The starting square of the move
    char sqTo;   // The ending square of the move
    char promotion; // The piece to promote to (if applicable)
} MoveCoords;

typedef union packed_coords {
    MoveCoords coords; // The move represented as coordinates
    int packed_coords;    // The move represented as an integer (for efficient storage)
} PackedCoords;

int pack(int sqFrom, int sqTo, char promotion);
MoveCoords unpack(int packed);
char* to_uci(int packed);

extern const char* FILES;
extern const char* RANKS;

void showPackedMove(int packed);

int parse_uci(const ChessPosition* position, const char* uci);

int parse_san(const ChessPosition* position, const char* san);

void move_to_san(const ChessPosition* pos1, ChessPosition* pos2, int sqFrom, int sqTo, char promotion);

ChessPosition* san_move(const ChessPosition* pos, const char* san);

bool is_san_syntax_valid(const char* san);
size_t normalize_san_token(const char* san, char* out, size_t out_size);
int san_castling_type(const char* san);

#ifdef __cplusplus
}
#endif

#endif // __MOVES_H__