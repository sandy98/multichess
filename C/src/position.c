# include "position.h"

// inline BITBOARD pow2(BITBOARD n) {
//     // return n == 0 ? 1 : (BITBOARD)2 * pow2(n -1);
//     // return n == 0 ? 1 : (BITBOARD)2 <<(n -1);
//     return (BITBOARD)1 << n;
// }

const char* san_squares[] = {
  "a1", "b1", "c1", "d1", "e1" ,"f1", "g1", "h1",   
  "a2", "b2", "c2", "d2", "e2" ,"f2", "g2", "h2",   
  "a3", "b3", "c3", "d3", "e3" ,"f3", "g3", "h3",   
  "a4", "b4", "c4", "d4", "e4" ,"f4", "g4", "h4",   
  "a5", "b5", "c5", "d5", "e5" ,"f5", "g5", "h5",   
  "a6", "b6", "c6", "d6", "e6" ,"f6", "g6", "h6",   
  "a7", "b7", "c7", "d7", "e7" ,"f7", "g7", "h7",   
  "a8", "b8", "c8", "d8", "e8" ,"f8", "g8", "h8",   
};

FigureMap figurines[] = {
    {.original = 'p', .mapped = 0x265f},
    {.original = 'n', .mapped = 0x265e},
    {.original = 'b', .mapped = 0x265d},
    {.original = 'r', .mapped = 0x265c},
    {.original = 'q', .mapped = 0x265b},
    {.original = 'k', .mapped = 0x265a},
    {.original = 'P', .mapped = 0x2659},
    {.original = 'N', .mapped = 0x2658},
    {.original = 'B', .mapped = 0x2657},
    {.original = 'R', .mapped = 0x2656},
    {.original = 'Q', .mapped = 0x2655},
    {.original = 'K', .mapped = 0x2654},
};

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline wchar_t get_figurine(char key) {
    for (int n = 0; n < 12; n++) {
        if (figurines[n].original == key) return figurines[n].mapped;
    }
    return '\0';
}

// FigureMap html_figurines[];

BITBOARD DARK_SQUARES = 12273903644374837845ULL;
BITBOARD LIGHT_SQUARES = 6172840429334713770ULL;

char defaultPromotion = 'Q';

const char* castlingOptions[16] = {
    "-", "q", "k", "kq", "Q", "Qq", "Qk", "Qkq", 
    "K", "Kq", "Kk", "Kkq", "KQ", "KQq", "KQk", "KQkq"
};

const char square_colors[64] = {
    'd', 'l', 'd', 'l', 'd', 'l', 'd', 'l',
    'l', 'd', 'l', 'd', 'l', 'd', 'l', 'd',
    'd', 'l', 'd', 'l', 'd', 'l', 'd', 'l',
    'l', 'd', 'l', 'd', 'l', 'd', 'l', 'd',
    'd', 'l', 'd', 'l', 'd', 'l', 'd', 'l',
    'l', 'd', 'l', 'd', 'l', 'd', 'l', 'd',
    'd', 'l', 'd', 'l', 'd', 'l', 'd', 'l',
    'l', 'd', 'l', 'd', 'l', 'd', 'l', 'd'
};

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline char get_square_color(unsigned int sq) {
    if (sq > 63) return '\0';
    return square_colors[sq];
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline char at(ChessPosition* pos, unsigned int sq) {
    if (sq > 63) return '\0';
    return pos->piecePlacement[sq];
}


#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline const char* sq2san(int sq) {
  return (sq < 0 || sq > 63) ? NULL : san_squares[sq];
}


#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
int san2sq(const char* san) {
  if (strlen(san) != 2 || san[0] < 'a' || san[0] > 'h' || san[1] < '1' || san[1] > '8') return -1;
  for (int n = 0; n < 64; n += 1) {
  	if (!strcmp(san_squares[n], san)) return n;
  }
  return -1;
}


#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
const char* version () {
    return APP_VERSION;
}


FenParts* fen2fenparts(const char* fenptr) {
    char fen[128];
    memset(fen, 0, 128);
    if (!fenptr) {
        strcpy(fen, DEFAULT_FEN); 
    } else {
	strcpy(fen, fenptr);
    }
    FenParts* fenParts = (FenParts*)calloc(1, sizeof(FenParts));

    char* part = strtok((char*)fen, " ");
    if (!part) {
	 free(fenParts);
         return NULL;
    }
    strcpy(fenParts->piecePlacement, part);

    part = strtok(NULL, " ");
    if (!part) {
	 free(fenParts);
         return NULL;
    }
    fenParts->activeColor = part[0];

    part = strtok(NULL, " ");
    if (!part) {
	 free(fenParts);
         return NULL;
    }
    strcpy(fenParts->castlingAvailability, part);
 
    part = strtok(NULL, " ");
    if (!part) {
	 free(fenParts);
         return NULL;
    }
    strcpy(fenParts->enPassant, part);

    part = strtok(NULL, " ");
    if (!part) {
	 free(fenParts);
         return NULL;
    }
    fenParts->halfMoveClock = atoi(part);

    part = strtok(NULL, " ");
    if (!part) {
	 free(fenParts);
         return NULL;
    }
    fenParts->fullMoveNumber = atoi(part);

    return fenParts;
}

char* fenparts2fen(const FenParts* fenparts) {
    if (!fenparts) return NULL;
    char* buffer;
    FenParts fp = *fenparts;
    int len = asprintf(&buffer, "%s %c %s %s %d %d", fp.piecePlacement, fp.activeColor, fp.castlingAvailability,  
		    fp.enPassant, fp.halfMoveClock, fp.fullMoveNumber);
    if (len < 0) return NULL;
    return buffer;
}

char* piecePlacement2short(const char* longPiecePlacement) {
    if (strlen(longPiecePlacement) != 64) return NULL;
    const char* lpp = longPiecePlacement;
    char* buffer = (char*)calloc(1, 72 * sizeof(char));
    int li = 0;
    int buffi = 0;
    int emptyes = 0;
    while (li < 64) {
    	if (lpp[li] != '0') {
	    if (emptyes != 0) {
	        buffer[buffi++] = (char)(emptyes + 48);
		if (!(li % 8)) {
	            buffer[buffi++] = '/';
		}
	    }
	    emptyes = 0;
	    buffer[buffi++] = lpp[li++];
	    if (!(li % 8) && li != 64) {
	        buffer[buffi++] = '/';
	    }
	} else {
	  emptyes += 1;
	  li += 1;
	  if (!(li % 8)) {
	      buffer[buffi++] = (char)(emptyes + 48);
	      if (li != 64) {
	      	buffer[buffi++] = '/';
	      }
	      emptyes = 0;
	  }
	  continue;
	}

	if (li == 64 && emptyes != 0) {
	    buffer[buffi] = (char)(emptyes + 48);
	}
    }
    return buffer;
}

char* piecePlacement2long(const char* shortPiecePlacement) {
    char* shortPP = (char*)shortPiecePlacement;
    char* pp64 = (char*)calloc(1, 65 * sizeof(char));
    int i = 0;
    int limit = strlen(shortPP);
    int currentIndex = 0;
    int digits = 0;
    while (i < limit) {
        if (isdigit(shortPP[i])) {
	  digits = (int)shortPP[i] - 48;
	  for (int start = 0; start < digits; start++) {
	      pp64[currentIndex++] = '0';
	  } 	
	} else if (shortPP[i] != '/') {
	  pp64[currentIndex++] = shortPP[i];      
	}
	i += 1;
    }
    return pp64;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline size_t fen_parts_size() {return sizeof(FenParts);}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline size_t position_info_size() {return sizeof(PositionInfo);}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline size_t chess_position_size() {return sizeof(ChessPosition);}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
ChessPosition* fen2position(const char* fen) {
    const char* rfen = !fen ? DEFAULT_FEN : fen;
    ChessPosition* cp = (ChessPosition*)calloc(1, sizeof(ChessPosition));
    FenParts* fp = fen2fenparts(rfen);
    
    char* longfen = piecePlacement2long(fp->piecePlacement);
    for (int n = 0; n < 64; n += 1) {
        cp->piecePlacement[n ^ 56] = longfen[n];
    }
    free(longfen);

    cp->activeColor = fp->activeColor;
    
    cp->castlingAvailability |= strchr(fp->castlingAvailability, 'K') ? 8 : 0;
    cp->castlingAvailability |= strchr(fp->castlingAvailability, 'Q') ? 4 : 0;
    cp->castlingAvailability |= strchr(fp->castlingAvailability, 'k') ? 2 : 0;
    cp->castlingAvailability |=  strchr(fp->castlingAvailability, 'q') ? 1 : 0;
    
    cp->enPassant = !strcmp(fp->enPassant, "-") ? -1 : san2sq(fp->enPassant);

    cp->halfMoveClock = fp->halfMoveClock;

    cp->fullMoveNumber = fp->fullMoveNumber;
    
    memset(cp->positionInfo.origin_san, 0 , sizeof(cp->positionInfo.origin_san));
    cp->positionInfo.origin_coords = -1;
    strcpy(cp->positionInfo.origin_san, "-");

    fillBitboardInfo(cp);

    free(fp);
    return cp;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
char* position2fen(const ChessPosition* position) {
    
    FenParts fparts;
    memset(&fparts, 0, sizeof(FenParts));
    FenParts* pfparts = &fparts;

    char longfen[65];
    memset(longfen, 0, 65);
    for (int i = 0; i < 64; i += 1) {
    	longfen[i ^ 56] = (char)position->piecePlacement[i];
    }
    char* shortfen = piecePlacement2short(longfen); 
    strcpy(pfparts->piecePlacement, shortfen);
    free(shortfen);

    fparts.activeColor = position->activeColor;

    const char* castlingAv = castlingFromInt(position->castlingAvailability);
    strcpy(pfparts->castlingAvailability, castlingAv);

    if (position->enPassant == -1) {
	strcpy(pfparts->enPassant, "-");
    } else {
	strcpy(pfparts->enPassant, san_squares[position->enPassant]);
    }
    
    fparts.halfMoveClock = position->halfMoveClock;

    fparts.fullMoveNumber = position->fullMoveNumber;

    // char* fen = (char*)malloc((64 + 7 + 1) + 2 + 5 + 3 + 4 + 4 + 1);
    char* fen = fenparts2fen(&fparts);
    return fen;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
BITBOARD figure_bitboard(const ChessPosition* cbp, char figure) {
    	BITBOARD board = EMPTY_BOARD;
        for (int i = 0; i < 64; i += 1) {
	    board |= (char)cbp->piecePlacement[i] == figure ? pow2(i) : 0;
	}
	return board;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
void printBitboard(BITBOARD bb) {
    printf("%c", '\n');
    for (int y = 56; y >= 0; y -= 8) {
        for (int x = 0; x < 8; x += 1) {
	  printf("  %c  ", bb & pow2( (y + x)) ? 'X' : '.');
	}
        printf("%s", "\n\n");
    }
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
char* base_sprintPosition(const ChessPosition* pos, bool flipped) {
    char* buffer = (char*)calloc(1, 1400);
    if (!buffer) return NULL;
    const char*    top = "┌───┬───┬───┬───┬───┬───┬───┬───┐";
    const char* bottom = "└───┴───┴───┴───┴───┴───┴───┴───┘";
    const char* sep    = "├───┼───┼───┼───┼───┼───┼───┼───┤";
    // const char* sep = "+---+---+---+---+---+---+---+---+";
    sprintf((buffer + strlen(buffer)), "%c", '\n');
    sprintf((buffer + strlen(buffer)), "%s\n", top);
    if (!flipped) {
        for (int y = 56; y >= 0; y -= 8) {
            for (int x = 0; x < 8; x += 1) {
                char figure = pos->piecePlacement[y + x];
                sprintf((buffer + strlen(buffer)), "│ %c ", figure == '0' ? ' ' : figure);
            }
            sprintf((buffer + strlen(buffer)), "│ %c %s%s%s", '1' + (y / 8), "\n", y > 1 ? sep : bottom,"\n");
        }
        for (int x = 0; x < 8; x++) sprintf((buffer + strlen(buffer)), "  %c ", 'a' + x);
    } else {
        for (int y = 0; y <= 56; y += 8) {
            for (int x = 7; x >= 0; x -= 1) {
                char figure = pos->piecePlacement[y + x];
                sprintf((buffer + strlen(buffer)), "│ %c ", figure == '0' ? ' ' : figure);
            }
            sprintf((buffer + strlen(buffer)), "│ %c %s%s%s", '1' + (y / 8), "\n", y < 56 ? sep : bottom,"\n");
        }
        for (int x = 7; x >= 0; x--) sprintf((buffer + strlen(buffer)), "  %c ", 'a' + x);
    }
    sprintf((buffer + strlen(buffer)), "%s", "\n");
    buffer = (char*)realloc(buffer, strlen(buffer) + 1);
    return buffer;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline char* sprintPosition(const ChessPosition* pos) {
    return base_sprintPosition(pos, false);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline char* sprintPositionFlipped(const ChessPosition* pos) {
    return base_sprintPosition(pos, true);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline int printPosition(const ChessPosition* pos) {
    int result = 0;
    char *buffer = sprintPosition(pos);
    result += printf("%s", buffer);
    free(buffer);
    return result;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline int printPositionFlipped(const ChessPosition* pos) {
    int result = 0;
    char *buffer = sprintPositionFlipped(pos);
    result += printf("%s", buffer);
    free(buffer);
    return result;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
void fillBitboardInfo(ChessPosition* cpp) {
    BITBOARD bb;

    bb = K_bitboard(cpp);
    cpp->positionInfo.K_bb = bb;
    cpp->positionInfo.K_count = bitboard_count(bb);
     
    bb = Q_bitboard(cpp);
    cpp->positionInfo.Q_bb = bb;
    cpp->positionInfo.Q_count = bitboard_count(bb);
     
    bb = R_bitboard(cpp);
    cpp->positionInfo.R_bb = bb;
    cpp->positionInfo.R_count = bitboard_count(bb);
     
    bb = B_bitboard(cpp);
    cpp->positionInfo.B_bb = bb;
    cpp->positionInfo.B_l_bb = bb & LIGHT_SQUARES;
    cpp->positionInfo.B_d_bb = bb & DARK_SQUARES;
    cpp->positionInfo.B_count = bitboard_count(bb);
    cpp->positionInfo.B_l_count = bitboard_count(cpp->positionInfo.B_l_bb);
    cpp->positionInfo.B_d_count = bitboard_count(cpp->positionInfo.B_d_bb);

    bb = N_bitboard(cpp);
    cpp->positionInfo.N_bb = bb;
    cpp->positionInfo.N_count = bitboard_count(bb);
     
    bb = P_bitboard(cpp);
    cpp->positionInfo.P_bb = bb;
    cpp->positionInfo.P_count = bitboard_count(bb);
     
    bb = k_bitboard(cpp);
    cpp->positionInfo.k_bb = bb;
    cpp->positionInfo.k_count = bitboard_count(bb);
     
    bb = q_bitboard(cpp);
    cpp->positionInfo.q_bb = bb;
    cpp->positionInfo.q_count = bitboard_count(bb);
     
    bb = r_bitboard(cpp);
    cpp->positionInfo.r_bb = bb;
    cpp->positionInfo.r_count = bitboard_count(bb);
     
    bb = b_bitboard(cpp);
    cpp->positionInfo.b_bb = bb;
    cpp->positionInfo.b_count = bitboard_count(bb);
    cpp->positionInfo.b_l_bb = bb & LIGHT_SQUARES;
    cpp->positionInfo.b_d_bb = bb & DARK_SQUARES;
    cpp->positionInfo.b_count = bitboard_count(bb);
    cpp->positionInfo.b_l_count = bitboard_count(cpp->positionInfo.b_l_bb);
    cpp->positionInfo.b_d_count = bitboard_count(cpp->positionInfo.b_d_bb);
     
    bb = n_bitboard(cpp);
    cpp->positionInfo.n_bb = bb;
    cpp->positionInfo.n_count = bitboard_count(bb);
     
    bb = p_bitboard(cpp);
    cpp->positionInfo.p_bb = bb;
    cpp->positionInfo.p_count = bitboard_count(bb);
     
    bb = Wh_bitboard(cpp);
    cpp->positionInfo.Wh_bb = bb;
    cpp->positionInfo.Wh_count = bitboard_count(bb);
     
    bb = Bl_bitboard(cpp);
    cpp->positionInfo.Bl_bb = bb;
    cpp->positionInfo.Bl_count = bitboard_count(bb);
     
    bb = All_bitboard(cpp);
    cpp->positionInfo.All_bb = bb;
    cpp->positionInfo.All_count = bitboard_count(bb);

    for (int i = 0; i < 16; i += 1) {
        cpp->positionInfo.possibleMoves[i].sqFrom = -1;
    //  cpp->positionInfo.possibleMoves[i].sqsTo = 0;
    }
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline const char* san_from_pos(const ChessPosition* pos) {
    return pos->positionInfo.origin_san;
}

const char* castlingFromInt(int castling) {
    if (castling < 0 || castling > 15) return NULL;
    return castlingOptions[castling];
}

int square_step(int sq1, int sq2) {
    if (sq1 == sq2) return 64;
    if (is_same_row(sq1, sq2)) return column_gap;
    if (is_same_col(sq1, sq2)) return row_gap;
    if (is_diagonal(sq1,sq2)) {
        if (is_antidiagonal(sq1, sq2)) return antidiagonal_gap;
        return diagonal_gap;
    }
 return 64;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
BITBOARD bitpath(int sq1, int sq2) {
    BITBOARD result = 0;
    int start = sq1 <= sq2 ? sq1 : sq2;
    int end = sq1 > sq2 ? sq1 : sq2;
    int step = square_step(sq1, sq2);
    if (step > 63) return result;
    int pathstart = start + step;
    int pathend = end - step;
    for (int pointer = pathstart; pointer <= pathend; pointer += step) {
        result |= pow2(pointer);
    }
    return result;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline BITBOARD fullpath(int sq1, int sq2) {
    return bitpath(sq1, sq2) | pow2(sq1) | pow2(sq2);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
int bitlen(BITBOARD bb) {
    // int result = 0;
    // int n = 0;
    // while (n < 64) result += !!(pow2(n++) & bb) ? 1 : 0;
    // return result;
    return bb ? __builtin_popcountll(bb) : 0;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool is_empty(const ChessPosition* pos, int sq) { return pos->piecePlacement[sq] == '0';}
#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool is_white(const ChessPosition* pos, int sq) { return !!strchr("KQRBNP", pos->piecePlacement[sq]);}
#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool is_black(const ChessPosition* pos, int sq) { return !!strchr("kqrbnp", pos->piecePlacement[sq]);}
#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool is_foe(const ChessPosition* pos, unsigned int sq1, unsigned int sq2) { 
    if (is_empty(pos, sq1) || is_empty(pos, sq2)) return false;
    return (is_white(pos, sq1) && is_black(pos, sq2)) || (is_black(pos, sq1) && is_white(pos, sq2));
}
#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool is_friend(const ChessPosition* pos, unsigned int sq1, unsigned int sq2) {
    if (is_empty(pos, sq1) || is_empty(pos, sq2)) return false;
    return (is_white(pos, sq1) && is_white(pos, sq2)) || (is_black(pos, sq1) && is_black(pos, sq2));
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
void setSquare(ChessPosition* pos, unsigned int sq, char newFigure) {
    // printf("DEBUG: Setting square %d to figure %c\n", sq, newFigure);
    if (!strchr("KQRBNPkqrbnp0", newFigure)) return;
    if (sq > 63) return;
    pos->piecePlacement[sq] = newFigure;
    fillBitboardInfo(pos);
    init_possibleMoves(pos);
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline bool isLegalPosition(const ChessPosition* pos) {
    if (!pos) return false;
    return pos->activeColor == 'w' ? !(is_check(pos, 'b'))  : !(is_check(pos, 'w'));
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool isAttacking(const ChessPosition* pos, int sqFrom, int sqTo) {
    if (sqFrom == sqTo) return false;
    if (is_empty(pos, sqFrom)) return false;
    if (!is_clear_path(pos, sqFrom, sqTo)) return false;
    char figure = pos->piecePlacement[sqFrom];
    if (!!strchr("Kk", figure)) return is_neighbour(sqFrom, sqTo);
    if (!!strchr("Qq", figure)) return is_Q_move(sqFrom, sqTo);
    if (!!strchr("Rr", figure)) return is_R_move(sqFrom, sqTo);
    if (!!strchr("Bb", figure)) return is_B_move(sqFrom, sqTo);
    if (!!strchr("Nn", figure)) return is_N_move(sqFrom, sqTo);
    if (figure == 'P') return is_P_attack(sqFrom, sqTo);
    if (figure == 'p') return is_p_attack(sqFrom, sqTo);
    return false;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
void init_possibleMoves(ChessPosition* pos) {
    movesFrom* mf = pos->positionInfo.possibleMoves;
//    if (mf[0].sqFrom != -1) return;
    const char* figureset = pos->activeColor == 'w' ? "KQRBNP" : "kqrbnp";
    int figures_limit = pos->activeColor == 'w' ? pos->positionInfo.Wh_count : pos->positionInfo.Bl_count;
    int figures_index = 0;
    for (int i = 0; i < 64; i++) {
        if (!!(strchr(figureset, pos->piecePlacement[i]))) {
            mf[figures_index].sqFrom = i;
            mf[figures_index].sqsTo = 0;
            for (int inner = 0; inner < 64; inner += 1) {
                ChessPosition* cp = positionMove(pos, i, inner, 0);
                if (cp) {
#ifdef DEBUG
                    printf("Detected possible movement from %s (%c) to %s\n", sq2san(i), 
                    (char)pos->piecePlacement[i], sq2san(inner));
#endif
                    free(cp);
                    mf[figures_index].sqsTo |= pow2(inner);
                }
            }
            figures_index += 1;
            if (figures_index == figures_limit) break;
        }
    }
} 

 
#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
int possibleMovesCount(ChessPosition* pos) {
    int count = 0;
    int figures_limit = pos->activeColor == 'w' ? pos->positionInfo.Wh_count : pos->positionInfo.Bl_count;
    const movesFrom* mf = pos->positionInfo.possibleMoves;
    if (mf[0].sqFrom == -1) {
        init_possibleMoves(pos);
    }
    for (int i = 0; i < figures_limit; i += 1) count += bitlen(mf[i].sqsTo);
    return count;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool canMove(const ChessPosition* pos, int sqFrom, int sqTo) {
    if (is_empty(pos, sqFrom)) return false;
    if (is_friend(pos, sqFrom, sqTo)) return false;
   
    char figureFrom = pos->piecePlacement[sqFrom];
    char figureTo = pos->piecePlacement[sqTo];
    if (figureTo == 'K' || figureTo == 'k') return false;

    if (!!((strchr("KQRBNP", figureFrom)) && pos->activeColor == 'b') || 
        (!!((strchr("kqrbnp", figureFrom)) && pos->activeColor == 'w'))) {
        return false;
    } 
    bool bcan_attack = isAttacking(pos, sqFrom, sqTo);
    if (bcan_attack) {
        if (!!(strchr("KkQqRrBbNn", figureFrom))) {
            return true;
        } else {
            if (!!(strchr("Pp", figureFrom))) {
                return (is_foe(pos, sqFrom, sqTo)) || (sqTo == pos->enPassant);
            } else {
                return false;
            } 
        }
    } else {
        switch(figureFrom) {
            case 'P':
                if ((row(sqFrom)) >= (row(sqTo))) return false; 
                if (row(sqFrom) == 1 && row(sqTo) == 3) {
                    return ((is_empty(pos, sqFrom + 8)) && 
                        (is_empty(pos, sqFrom + 16))) &&
                        (abs(dif_row(sqFrom, sqTo))) < 3  && (is_same_col(sqFrom, sqTo)) ;
                } else {
                    return (is_empty(pos, sqFrom + 8))  && (is_same_col(sqFrom, sqTo))
                        && (abs(dif_row(sqFrom, sqTo)) == 1);
                }
            case 'p':
                if ((row(sqFrom)) <= (row(sqTo))) return false; 
                if (row(sqFrom) == 6 && row(sqTo) == 4) {
                    return ((is_empty(pos, sqFrom - 8)) && 
                        (is_empty(pos, sqFrom - 16))) && 
                        ((abs(dif_row(sqFrom, sqTo))) < 3) && (is_same_col(sqFrom, sqTo)) ;
                } else {
                    return (is_empty(pos, sqFrom - 8))  && (is_same_col(sqFrom, sqTo)) 
                        && (abs(dif_row(sqFrom, sqTo)) == 1);
                }
            case 'K':
                if (is_check(pos, 'w')) return false;
                if (sqFrom != 4) return false; 
                if (sqTo == 6) {
                    if ((Bl_attacks(pos)) & (bitpath(4, 6))) { return false; } else { 
                        return pos->castlingAvailability & 8 ? true : false; 
                    }
                } else if (sqTo == 2) {
                    if ((Bl_attacks(pos)) & (bitpath(4, 2))) { return false; } else { 
                        return pos->castlingAvailability & 4 ? true : false; 
                    }
                } else {
                    return false;
                }
            case 'k':
                if (is_check(pos, 'b')) return false;
                if (sqFrom != 60) return false; 
                if (sqTo == 62) {
                    if ((Wh_attacks(pos)) & (bitpath(60, 62))) { return false; } else { 
                        return pos->castlingAvailability & 2 ? true : false; 
                    }
                } else if (sqTo == 58) {
                    if ((Wh_attacks(pos)) & (bitpath(60, 58))) { return false; } else { 
                        return pos->castlingAvailability & 1 ? true : false; 
                    }
                } else {
                    return false;
                }
            default:
                return false;
        } 
    }
    return true;
}


#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
BITBOARD attacks_from_square(const ChessPosition* pos, int sqFrom) {
    BITBOARD result = EMPTY_BOARD;
    if (is_empty(pos, sqFrom)) return result;
    for (int sqTo = 0; sqTo < 64; sqTo += 1) {
        result |= isAttacking(pos, sqFrom, sqTo) ? pow2(sqTo) : 0;
    }
    return result;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
BITBOARD figure_attacks(const ChessPosition* pos, char figure){
    BITBOARD attacks = EMPTY_BOARD;
    for (int i = 0; i < 64; i += 1) {
        if (pos->piecePlacement[i] == figure) {
            attacks |= attacks_from_square(pos, i);
        }
    }
    return attacks;
}

inline BITBOARD K_attacks(const ChessPosition* pos) {return figure_attacks(pos, 'K');}
inline BITBOARD Q_attacks(const ChessPosition* pos) {return figure_attacks(pos, 'Q');}
inline BITBOARD R_attacks(const ChessPosition* pos) {return figure_attacks(pos, 'R');}
inline BITBOARD B_attacks(const ChessPosition* pos) {return figure_attacks(pos, 'B');}
inline BITBOARD N_attacks(const ChessPosition* pos) {return figure_attacks(pos, 'N');}
inline BITBOARD P_attacks(const ChessPosition* pos) {return figure_attacks(pos, 'P');}
inline BITBOARD k_attacks(const ChessPosition* pos) {return figure_attacks(pos, 'k');}
inline BITBOARD q_attacks(const ChessPosition* pos) {return figure_attacks(pos, 'q');}
inline BITBOARD r_attacks(const ChessPosition* pos) {return figure_attacks(pos, 'r');}
inline BITBOARD b_attacks(const ChessPosition* pos) {return figure_attacks(pos, 'b');}
inline BITBOARD n_attacks(const ChessPosition* pos) {return figure_attacks(pos, 'n');}
inline BITBOARD p_attacks(const ChessPosition* pos) {return figure_attacks(pos, 'p');}
inline BITBOARD Wh_attacks(const ChessPosition* pos) {return K_attacks(pos) | Q_attacks(pos) | 
    R_attacks(pos) | B_attacks(pos) | N_attacks(pos) | P_attacks(pos);}
inline BITBOARD Bl_attacks(const ChessPosition* pos) {return k_attacks(pos) | q_attacks(pos) |
    r_attacks(pos) | b_attacks(pos) | n_attacks(pos) | p_attacks(pos);}
inline BITBOARD All_attacks(const ChessPosition* pos) {return Wh_attacks(pos) | Bl_attacks(pos);}
inline BITBOARD Mix_attacks(const ChessPosition* pos) {return Wh_attacks(pos) & Bl_attacks(pos);}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool is_check(const ChessPosition* pos, char colour) { return colour == 'b' ? !!(pos->positionInfo.k_bb & (Wh_attacks(pos))) \
    : !!(pos->positionInfo.K_bb & (Bl_attacks(pos)));}
#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool is_checkmate(const ChessPosition* pos, char colour) { return is_check(pos, colour) && (possibleMovesCount((ChessPosition*)pos) == 0);}
#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool is_stalemate(const ChessPosition* pos, char colour) { return !is_check(pos, colour) && (possibleMovesCount((ChessPosition*)pos) == 0) \
    && (pos->activeColor == colour);}


#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
int king_square(const ChessPosition* pos, char colour) {
    char target;
    if (colour == 'w' || colour == 'K') {
        target = 'K';
    } else if (colour == 'b' || colour == 'k') {
        target = 'k';
    } else {
        return -1;
    }
    for (int i = 0; i < 64; i += 1) {
        if (pos->piecePlacement[i] == target) return i;
    }
    return -1;
}

ChessPosition* positionMove(const ChessPosition* pos, int sqFrom, int sqTo, char promotion) {
    if (sqFrom < 0 || sqFrom > 63 || sqTo < 0 || sqTo > 63) return NULL;
    if (!canMove(pos, sqFrom, sqTo)) return NULL;
    ChessPosition* newpos = (ChessPosition*)calloc(1, sizeof(ChessPosition));
    memcpy(newpos, pos, sizeof(ChessPosition));

    char figFrom = pos->piecePlacement[sqFrom];
    char figTo = pos-> piecePlacement[sqTo];

    newpos->piecePlacement[sqFrom] = '0';
    
    if (figFrom == 'P' && sqTo > 55) {
        newpos->piecePlacement[sqTo] = toupper(promotion ? promotion : defaultPromotion);
    } else if (figFrom == 'p' && sqTo < 8) {
        newpos->piecePlacement[sqTo] = tolower(promotion ? promotion : defaultPromotion);
    } else {
        newpos->piecePlacement[sqTo] = figFrom;
    }

    if (figFrom == 'K' && sqFrom == 4 && sqTo == 6) {
        newpos->piecePlacement[7] = '0';
        newpos->piecePlacement[5] = 'R';
    } else if (figFrom == 'K' && sqFrom == 4 && sqTo == 2) {
        newpos->piecePlacement[0] = '0';
        newpos->piecePlacement[3] = 'R';
    } else if (figFrom == 'k' && sqFrom == 60 && sqTo == 62) {
        newpos->piecePlacement[63] = '0';
        newpos->piecePlacement[61] = 'r';
    } else if (figFrom == 'k' && sqFrom == 60 && sqTo == 58) {
        newpos->piecePlacement[56] = '0';
        newpos->piecePlacement[59] = 'r';
    }

    newpos->halfMoveClock =  (figFrom == 'P' || figFrom == 'p' || figTo != '0') ? 
        0 : newpos->halfMoveClock + 1;
   
    newpos->fullMoveNumber = newpos->activeColor == 'b' ? newpos->fullMoveNumber + 1 : newpos->fullMoveNumber;

    if (sqFrom == 0 && figFrom == 'R' && (newpos->castlingAvailability & 4)) newpos->castlingAvailability ^= 4;
    if (sqFrom == 7 && figFrom == 'R' && (newpos->castlingAvailability & 8)) newpos->castlingAvailability ^= 8;
    if (sqFrom == 4 && figFrom == 'K' && (newpos->castlingAvailability & 12)) newpos->castlingAvailability ^= 12;
    if (sqFrom == 4 && figFrom == 'K' && (newpos->castlingAvailability & 8)) newpos->castlingAvailability ^= 8;
    if (sqFrom == 4 && figFrom == 'K' && (newpos->castlingAvailability & 4)) newpos->castlingAvailability ^= 4;
    if (sqFrom == 56 && figFrom == 'r' && (newpos->castlingAvailability & 1)) newpos->castlingAvailability ^= 1;
    if (sqFrom == 63 && figFrom == 'r' && (newpos->castlingAvailability & 2)) newpos->castlingAvailability ^= 2;
    if (sqFrom == 60 && figFrom == 'k' && (newpos->castlingAvailability & 3)) newpos->castlingAvailability ^= 3;
    if (sqFrom == 60 && figFrom == 'k' && (newpos->castlingAvailability & 2)) newpos->castlingAvailability ^= 2;
    if (sqFrom == 60 && figFrom == 'k' && (newpos->castlingAvailability & 1)) newpos->castlingAvailability ^= 1;

    if (newpos->castlingAvailability < 0) newpos->castlingAvailability = 0;

    if (figFrom == 'P' && (sqTo - sqFrom) == 16) {
	newpos->enPassant = sqTo - 8;
    } else if (figFrom == 'p' && (sqFrom - sqTo) == 16) {
	newpos->enPassant = sqFrom - 8;
    } else {
	newpos->enPassant = -1;
    }
    
    if(sqTo == pos->enPassant) {
        if (figFrom == 'P') {
            newpos->piecePlacement[sqTo - 8] = '0';
        } else if (figFrom == 'p') {
            newpos->piecePlacement[sqTo + 8] = '0';
        }
    } 

    newpos->activeColor = newpos->activeColor == 'w' ? 'b' : 'w';
 
    fillBitboardInfo(newpos);
 
    if (!(isLegalPosition(newpos))) {
        free(newpos);
        return NULL;
    }
    return newpos;
}

ChessPosition* sansMove(const ChessPosition* pos, const char* san1, const char* san2, char promotion) {
    if (!promotion) promotion = defaultPromotion;
    char oldPromotion = defaultPromotion;
    defaultPromotion = promotion;
    ChessPosition* newpos =  positionMove(pos, san2sq(san1), san2sq(san2), promotion);
    defaultPromotion = oldPromotion;
    return newpos;
}


/******************************************************************/

int test() {

   printf("\n\n\n%s%s%s\n\n", "Position test v", version(), "\n__________________");

//    const char* moves[] = {"h4", "d5", "h5", "Nd7", "h6", "Ndf6",
//         "hxg7", "Kd7", "Rh6", "Ne8", "gxf8=N"
//    }; 

//    ChessPosition* pos0 = fen2position(DEFAULT_FEN);
//    char* fen = position2fen(pos0);
//    printPosition(pos0);
//    printf("\nInitial FEN position:\n%s\n", fen); 
//    free(fen);
//    fen = NULL;

//    ChessPosition* pos1 = sansMove(pos0, moves[0], moves[1], 0);
//    fen = position2fen(pos1);
//    printPosition(pos1);
//    printf("\nFEN position after: h4 \n%s\n", fen); 
//    free(fen);
//    fen = NULL;

//    ChessPosition* pos2 = sansMove(pos1, moves[2], moves[3], 0);
//    fen = position2fen(pos2);
//    printPosition(pos2);
//    printf("\nFEN position after: d7 \n%s\n", fen); 
//    free(fen);
//    fen = NULL;

//    ChessPosition* pos3 = sansMove(pos2, moves[4], moves[5], 0);
//    fen = position2fen(pos3);
//    printPosition(pos3);
//    printf("\nFEN position after: h5 \n%s\n", fen); 
//    free(fen);
//    fen = NULL;

//    ChessPosition* pos4 = sansMove(pos3, moves[6], moves[7], 0);
//    fen = position2fen(pos4);
//    printPosition(pos4);
//    printf("\nFEN position after: Nd7 \n%s\n", fen); 
//    free(fen);
//    fen = NULL;

//    ChessPosition* pos5 = sansMove(pos4, moves[8], moves[9], 0);
//    fen = position2fen(pos5);
//    printPosition(pos5);
//    printf("\nFEN position after: h6 \n%s\n", fen); 
//    free(fen);
//    fen = NULL;

//    ChessPosition* pos6 = sansMove(pos5, moves[10], moves[11], 0);
//    fen = position2fen(pos6);
//    printPosition(pos6);
//    printf("\nFEN position after: Nf6 \n%s\n", fen); 
//    free(fen);
//    fen = NULL;

//    ChessPosition* pos7 = sansMove(pos6, moves[12], moves[13], 0);
//    fen = position2fen(pos7);
//    printPosition(pos7);
//    printf("\nFEN position after: hxg7 \n%s\n", fen); 
//    free(fen);
//    fen = NULL;

//    ChessPosition* pos8 = sansMove(pos7, moves[14], moves[15], 0);
//    fen = position2fen(pos8);
//    printPosition(pos8);
//    printf("\nFEN position after: Kd7 \n%s\n", fen); 
//    free(fen);
//    fen = NULL;

//    ChessPosition* pos9 = sansMove(pos8, moves[16], moves[17], 0);
//    fen = position2fen(pos9);
//    printPosition(pos9);
//    printf("\nFEN position after: Rh6 \n%s\n", fen); 
//    free(fen);
//    fen = NULL;

//    ChessPosition* pos10 = sansMove(pos9, moves[18], moves[19], 0);
//    fen = position2fen(pos10);
//    printPosition(pos10);
//    printf("\nFEN position after: Ne8 \n%s\n", fen); 
//    free(fen);
//    fen = NULL;

//    ChessPosition* pos11 = sansMove(pos10, moves[20], moves[21], 'N');
//    fen = position2fen(pos11);
//    printPosition(pos11);
//    printf("\nFEN position after: gxf8=%c# \n%s\n\n\n", 'N', fen); 
//    free(fen);
//    fen = NULL;

//    free(pos0);
//    free(pos1);
//    free(pos2);
//    free(pos3);
//    free(pos4);
//    free(pos5);
//    free(pos6);
//    free(pos7);
//    free(pos8);
//    free(pos9);
//    free(pos10);
//    free(pos11);

   return 0;
}


#ifdef __POSITION_EXE__
int main() {
   return test();
}
#endif


/******************************************************************/

