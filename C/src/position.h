#ifndef __POSITION_H__

#define __POSITION_H__

// #define DEBUG

#ifdef __cplusplus
extern "C" {
#endif

#include "common.h"

// BITBOARD pow2(BITBOARD n);
#define pow2(n) ((BITBOARD)1 << (n))
#define first_bit(n) (__builtin_ctzll((n)))

#define FULL_BOARD (BITBOARD)18446744073709551615
#define EMPTY_BOARD (BITBOARD)0

#define DEFAULT_FEN "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
#define ENPASSANT_FEN "rnbqkbnr/ppp12ppp/4p3/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 1"
#define CASTLING_FEN "r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1"
#define SICILIAN_FEN "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2"
#define CAROKAN_FEN "rnbqkbnr/pp2pppp/2p5/3p4/4P3/2N5/PPPP1PPP/R1BQKBNR w KQkq d6 0 3"
#define FRENCH_FEN "rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2"
#define QP_FEN "rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2"
#define MATE_LOCO_FEN "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3"
#define STALEMATE_FEN "4k3/4P3/4K3/8/8/8/8/8 b - - 5 50"
#define NON_STALEMATE_FEN "4k3/4P3/4K3/8/8/8/8/8 w - - 5 50"
#define PROMOTION_FEN "2kn4/4P3/5K2/8/8/8/8/8 w - - 5 50"
#define GOING_N_FEN "r1bqkbnr/pppnpppp/7P/3p4/8/8/PPPPPPP1/RNBQKBNR b KQkq - 0 3"
#define PRE_N_FEN "r1bqnbnr/pppkppPp/7R/3p4/8/8/PPPPPPP1/RNBQKBN1 w Q - 3 6"
#define TEST_1_FEN "rn1qkbnr/1bpp1ppp/p3p3/1p1P1P2/8/8/PPP1P1PP/RNBQKBNR w KQkq - 0 5"


extern const char* san_squares[];
#define SQ2SAN(sq) san_squares[(sq)]
extern const char* castlingOptions[16];
extern const char square_colors[64];
char get_square_color(unsigned int);

extern BITBOARD DARK_SQUARES; // (BITBOARD)12273903644374837845
extern BITBOARD LIGHT_SQUARES; // (BITBOARD)6172840429334713770 

extern char defaultPromotion;

typedef struct figure_map {
    char original;
    wchar_t mapped;
} FigureMap;

extern FigureMap figurines[];
// extern FigureMap html_figurines[];
wchar_t get_figurine(char key);

typedef struct fen_parts {
    char piecePlacement[65];
        char activeColor;
        char castlingAvailability[5];
        char enPassant[3];
        int halfMoveClock;
        int fullMoveNumber;
} FenParts;
size_t fen_parts_size();

typedef struct moves_from {
    int sqFrom;
    BITBOARD sqsTo;
} movesFrom;

typedef struct position_info {
    BITBOARD K_bb;
    BITBOARD Q_bb;
    BITBOARD R_bb;
    BITBOARD B_bb;
    BITBOARD B_l_bb;
    BITBOARD B_d_bb;
    BITBOARD N_bb;
    BITBOARD P_bb;
    BITBOARD k_bb;
    BITBOARD q_bb;
    BITBOARD r_bb;
    BITBOARD b_bb;
    BITBOARD b_l_bb;
    BITBOARD b_d_bb;
    BITBOARD n_bb;
    BITBOARD p_bb;
    BITBOARD Wh_bb;
    BITBOARD Bl_bb;
    BITBOARD All_bb;
    int K_count;
    int Q_count;
    int R_count;
    int B_count;
    int B_l_count;
    int B_d_count;
    int N_count;
    int P_count;
    int k_count;
    int q_count;
    int r_count;
    int b_count;
    int b_l_count;
    int b_d_count;
    int n_count;
    int p_count;
    int Wh_count;
    int Bl_count;
    int All_count;
    int origin_coords;
    char origin_san[12];
    movesFrom possibleMoves[16];
} PositionInfo;
size_t position_info_size();


typedef struct chess_position {
    int piecePlacement[64];
    int activeColor;
    int castlingAvailability;
    int enPassant;
    int halfMoveClock;
    int fullMoveNumber;
    PositionInfo positionInfo;
} ChessPosition;
size_t chess_position_size();

const char* version();
FenParts* fen2fenparts(const char* fen);
char* fenparts2fen(const FenParts* fenparts);
char* piecePlacement2short(const char* longPiecePlacement);
char* piecePlacement2long(const char* shortPiecePlacement);
ChessPosition* fen2position(const char* fen);
char* position2fen(const ChessPosition* position);

char at(ChessPosition* pos, unsigned int sq);
const char* sq2san(int sq);
int san2sq(const char* san);

#define col(sq) (sq2san((sq))[0] - 97)
#define row(sq) (sq2san((sq))[1] - 49)

#define column_gap 1
#define row_gap 8
#define diagonal_gap 9
#define antidiagonal_gap 7

#define dif_col(sq1, sq2) (col((sq1)) - col((sq2)))
#define dif_row(sq1, sq2) (row((sq1)) - row((sq2)))

#define is_same_col(sq1, sq2) (dif_col(sq1, sq2) == 0)
#define is_same_row(sq1, sq2) (dif_row(sq1, sq2) == 0)
#define is_diagonal(sq1, sq2) (abs(dif_row((sq1), (sq2))) == abs(dif_col((sq1), (sq2))))
#define is_antidiagonal(sq1, sq2) (is_diagonal((sq1), (sq2)) && (dif_col((sq1), (sq2)) + dif_row((sq1), (sq2)) == 0))
#define is_L_shape(sq1, sq2) ((abs(dif_row((sq1), (sq2))) == 2 && abs(dif_col((sq1), (sq2))) == 1) || \
            (abs(dif_row((sq1), (sq2))) == 1 && abs(dif_col((sq1), (sq2))) == 2))
#define is_neighbour(sq1, sq2) ((abs(dif_row((sq1), (sq2))) < 2) && (abs(dif_col((sq1), (sq2))) < 2))

#define is_P_move(sqFrom, sqTo) (((sqTo) == (sqFrom) + 8) || ((row((sqFrom)) == 1) && ((sqTo) == (sqFrom) + 16))) 
#define is_p_move(sqFrom, sqTo) (((sqTo) == (sqFrom) - 8) || ((row((sqFrom)) == 6) && (sqTo == (sqFrom) - 16)) )
#define is_P_attack(sqFrom, sqTo) ((is_diagonal((sqFrom), (sqTo))) && (row((sqTo)) == (row((sqFrom) + 8)))) 
#define is_p_attack(sqFrom, sqTo) ((is_diagonal((sqFrom), (sqTo))) && (row((sqTo)) == (row((sqFrom) - 8))))
#define is_P_promotion(sqFrom, sqTo) ((is_P_move((sqFrom), (sqTo)) || is_P_attack((sqFrom), (sqTo))) && (row((sqTo)) == 7))  
#define is_p_promotion(sqFrom, sqTo) ((is_p_move((sqFrom), (sqTo)) || is_p_attack((sqFrom), (sqTo))) && (row((sqTo)) == 0))  
#define is_N_move(sqFrom, sqTo) (is_L_shape((sqFrom), (sqTo)))
#define is_B_move(sqFrom, sqTo) (is_diagonal((sqFrom), (sqTo)))
#define is_R_move(sqFrom, sqTo) (is_same_row((sqFrom), (sqTo)) || is_same_col((sqFrom), (sqTo)))
#define is_Q_move(sqFrom, sqTo) (is_R_move((sqFrom), (sqTo)) || is_B_move((sqFrom), (sqTo)))
#define is_K_move(sqFrom, sqTo) (is_neighbour(((sqFrom), (sqTo)) || ((sqFrom) == 4 && ((sqTo) == 2 || (sqTo) == 6))))
#define is_k_move(sqFrom, sqTo) (is_neighbour(((sqFrom), (sqTo)) || ((sqFrom) == 60 && ((sqTo) == 58 || (sqTo) == 62))))

BITBOARD figure_bitboard(const ChessPosition* cbp, char figure);
#define K_bitboard(pos) (figure_bitboard(pos, 'K'))
#define k_bitboard(pos) (figure_bitboard(pos, 'k'))
#define Q_bitboard(pos) (figure_bitboard(pos, 'Q'))
#define q_bitboard(pos) (figure_bitboard(pos, 'q'))
#define R_bitboard(pos) (figure_bitboard(pos, 'R'))
#define r_bitboard(pos) (figure_bitboard(pos, 'r'))
#define B_bitboard(pos) (figure_bitboard(pos, 'B'))
#define b_bitboard(pos) (figure_bitboard(pos, 'b'))
#define N_bitboard(pos) (figure_bitboard(pos, 'N'))
#define n_bitboard(pos) (figure_bitboard(pos, 'n'))
#define P_bitboard(pos) (figure_bitboard(pos, 'P'))
#define p_bitboard(pos) (figure_bitboard(pos, 'p'))
#define Wh_bitboard(pos) (figure_bitboard(pos, 'K') | figure_bitboard(pos, 'Q') | figure_bitboard(pos, 'R') \
            | figure_bitboard(pos, 'B') | figure_bitboard(pos, 'N') | figure_bitboard(pos, 'P')) 
#define Bl_bitboard(pos) (figure_bitboard(pos, 'k') | figure_bitboard(pos, 'q') | figure_bitboard(pos, 'r') \
            | figure_bitboard(pos, 'b') | figure_bitboard(pos, 'n') | figure_bitboard(pos, 'p')) 
#define All_bitboard(pos) (Bl_bitboard(pos) | Wh_bitboard(pos))

int bitlen(BITBOARD bb);
#define bitboard_count bitlen

void printBitboard(BITBOARD bb);

char* base_sprintPosition(const ChessPosition* pos, bool flipped);
char* sprintPosition(const ChessPosition* pos);
int printPosition(const ChessPosition* pos);
char* sprintPositionFlipped(const ChessPosition* pos);
int printPositionFlipped(const ChessPosition* pos);

const char* san_from_pos(const ChessPosition* pos);

void fillBitboardInfo(ChessPosition* cpp);

const char* castlingFromInt(int castling);

int square_step(int sq1, int sq2);
BITBOARD bitpath(int sq1, int sq2);
BITBOARD fullpath(int sq1, int sq2);
#define rowpath(row) (fullpath((row) * 8, (row) * 8 + 7))
#define colpath(col) (fullpath((col), (col) + 56) )
#define is_clear_path(pos, sq1, sq2) (!(pos->positionInfo.All_bb & bitpath((sq1), (sq2))))

bool is_empty(const ChessPosition* pos, int sq); 
bool is_white(const ChessPosition* pos, int sq); 
bool is_black(const ChessPosition* pos, int sq); 

bool is_foe(const ChessPosition* pos, unsigned int sq1, unsigned int sq2);
bool is_friend(const ChessPosition* pos, unsigned int sq1, unsigned int sq2);

#define IS_FOE(pos, sq1, sq2) ((is_white((pos), (sq1)) && (is_black((pos), (sq2)))) || (is_white((pos), (sq2)) && (is_black((pos), (sq1))))) 
#define IS_FRIEND(pos, sq1, sq2) ((is_white((pos), (sq1)) && (is_white((pos), (sq2)))) || (is_black((pos), (sq2)) && (is_black((pos), (sq1))))) 


void setSquare(ChessPosition* pos, unsigned int sq, char newFigure);

bool isLegalPosition(const ChessPosition* pos);
bool isAttacking(const ChessPosition* pos, int sqFrom, int sqTo);
bool canMove(const ChessPosition* pos, int sqFrom, int sqTo);

BITBOARD attacks_from_square(const ChessPosition* pos, int sqFrom);
BITBOARD figure_attacks(const ChessPosition* pos, char figure);
BITBOARD K_attacks(const ChessPosition* pos);
BITBOARD Q_attacks(const ChessPosition* pos);
BITBOARD R_attacks(const ChessPosition* pos);
BITBOARD B_attacks(const ChessPosition* pos);
BITBOARD N_attacks(const ChessPosition* pos);
BITBOARD P_attacks(const ChessPosition* pos);
BITBOARD k_attacks(const ChessPosition* pos);
BITBOARD q_attacks(const ChessPosition* pos);
BITBOARD r_attacks(const ChessPosition* pos);
BITBOARD b_attacks(const ChessPosition* pos);
BITBOARD n_attacks(const ChessPosition* pos);
BITBOARD p_attacks(const ChessPosition* pos);
BITBOARD Wh_attacks(const ChessPosition* pos);
BITBOARD Bl_attacks(const ChessPosition* pos);
BITBOARD All_attacks(const ChessPosition* pos);
BITBOARD Mix_attacks(const ChessPosition* pos);

int king_square(const ChessPosition* pos, char colour);

bool is_check(const ChessPosition* pos, char colour);
bool is_checkmate(const ChessPosition* pos, char colour);
bool is_stalemate(const ChessPosition* pos, char colour);

void init_possibleMoves(ChessPosition* pos);
int possibleMovesCount(ChessPosition* pos);

ChessPosition* positionMove(const ChessPosition* pos, int sqFrom, int sqTo, char);
ChessPosition* sansMove(const ChessPosition* pos, const char* san1, const char* san2, char promotion);

// #define doppio(n) (n) * (n)

/******************************************************************/

int test();

#ifdef __POSITION_EXE__
int main();
#endif

/******************************************************************/

#ifdef __cplusplus
}
#endif

#endif
