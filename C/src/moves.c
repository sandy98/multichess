#include    "moves.h"

const char* SAN_CHARS = "KQRBNPkqrbnpabcdefgh12345678";

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline int pack(int sqFrom, int sqTo, char promotion) {
    PackedCoords pm;
    memset(&pm, 0, sizeof(PackedCoords)); // Initialize the union to zero
    pm.coords.sqFrom = (char)sqFrom;
    pm.coords.sqTo = (char)sqTo;
    pm.coords.promotion = promotion;
    return pm.packed_coords;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
inline MoveCoords unpack(int packed) {
    PackedCoords pc;
    memset(&pc, 0, sizeof(PackedCoords)); // Initialize the union to zero
    pc.packed_coords = packed;
    return pc.coords;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
char* to_uci(int packed) {
    PackedCoords mc = {.packed_coords = packed};
    char* retval = (char*)calloc(1, 6);
    if (!retval) return NULL;
    sprintf(retval, "%s%s%c", sq2san(mc.coords.sqFrom), sq2san(mc.coords.sqTo), 
        mc.coords.promotion);
    return retval;
}

const char* FILES = "abcdefgh";
const char* RANKS = "12345678";

void showPackedMove(int packed) {
    MoveCoords mc = unpack(packed);
    printf("Packed move: from %s to %s, promotion: %c\n", sq2san(mc.sqFrom), sq2san(mc.sqTo), mc.promotion);
}

int parse_uci(const ChessPosition* position, const char* uci) {\
    int len = strlen(uci);
    if (len < 4) return -1; // UCI moves must be at least 4 characters long (e.g., e2e4)
    if (len > 5) return -1; // UCI moves with promotion must be exactly 5 characters long (e.g., e7e8Q)
    if (!(strchr(FILES, uci[0]) && strchr(RANKS, uci[1]) && strchr(FILES, uci[2]) && strchr(RANKS, uci[3]))) {
        return -1; // Invalid UCI move format
    }
    PackedCoords pc;
    pc.coords.sqFrom = (uci[1] - '1') * 8 + (uci[0] - 'a');
    pc.coords.sqTo = (uci[3] - '1') * 8 + (uci[2] - 'a');
    char figure_at_from = position->piecePlacement[(int)pc.coords.sqFrom];
    if (len == 5) {
        char promotion_figure = uci[4];
        if (!strchr("KQRBN", promotion_figure)) {
            return -1; // Invalid promotion figure
        }
        if (!strchr("Pp", position->piecePlacement[(int)pc.coords.sqFrom])) return -1; // Only pawns can promote
        if (figure_at_from == 'P' && !is_P_promotion(pc.coords.sqFrom, pc.coords.sqTo)) {
            return -1; // Move is not a valid promotion move for a white pawn
        }
        if (figure_at_from == 'p' && !is_p_promotion(pc.coords.sqFrom, pc.coords.sqTo)) {
            return -1; // Move is not a valid promotion move for a black pawn
        }
        pc.coords.promotion = promotion_figure;
    } else {
        if (figure_at_from == 'P' && is_P_promotion(pc.coords.sqFrom, pc.coords.sqTo)) {
            return -1; // Move is not a valid promotion move for a white pawn
        }
        if (figure_at_from == 'p' && is_p_promotion(pc.coords.sqFrom, pc.coords.sqTo)) {
            return -1; // Move is not a valid promotion move for a black pawn
        }
        pc.coords.promotion = 0; // No promotion
    }
    if (!canMove(position, pc.coords.sqFrom, pc.coords.sqTo)) {
        return -1; // Move is not legal in the given position
    } 
    return pc.packed_coords;
}

size_t normalize_san_token(const char* san, char* out, size_t out_size) {
    if (!san || out_size < 2) return 0;
    size_t len = strlen(san);
    if (len >= out_size) len = out_size - 1;
    memcpy(out, san, len);
    out[len] = '\0';

    // Strip trailing annotation glyphs (!, ?)
    while (len > 0 && (out[len - 1] == '!' || out[len - 1] == '?')) {
        out[--len] = '\0';
    }

    // Strip en-passant markers ("e.p." or "ep") without mutating caller's const buffer
    char* ep_pos = strstr(out, "e.p.");
    if (ep_pos) {
        *ep_pos = '\0';
        len = strlen(out);
    } else {
        ep_pos = strstr(out, "ep");
        if (ep_pos) {
            *ep_pos = '\0';
            len = strlen(out);
        }
    }

    while (len > 0 && (out[len - 1] == '!' || out[len - 1] == '?' || out[len - 1] == ' ')) {
        out[--len] = '\0';
    }
    return len;
}

int san_castling_type(const char* san) {
    char buf[32];
    size_t len = normalize_san_token(san, buf, sizeof(buf));
    if (len < 2) return 0;
    while (len > 0 && (buf[len - 1] == '+' || buf[len - 1] == '#')) {
        buf[--len] = '\0';
    }
    if (strcmp(buf, "OO") == 0 || strcmp(buf, "00") == 0 ||
        strcmp(buf, "O-O") == 0 || strcmp(buf, "0-0") == 0) {
        return 1;
    }
    if (strcmp(buf, "OOO") == 0 || strcmp(buf, "000") == 0 ||
        strcmp(buf, "O-O-O") == 0 || strcmp(buf, "0-0-0") == 0) {
        return 2;
    }
    return 0;
}

int parse_san(const ChessPosition* position, const char* san) {
    int response = -1; // Default to -1 for invalid move
    PackedCoords pc;
    memset(&pc, 0, sizeof(PackedCoords)); // Initialize the union to zero

    char active_color = position->activeColor;
    // First of all, check for castling moves (OO, OOO, O-O, O-O-O, 00, 000, 0-0, 0-0-0 + optional +#!?)
    int castle = san_castling_type(san);
    if (castle == 1) {
        int orig_sq = active_color == 'w' ? 4 : 60; // e1 for white, e8 for black
        int dest_sq = active_color == 'w' ? 6 : 62; // g1 for white, g8 for black
        if (canMove(position, orig_sq, dest_sq)) {
            pc.coords.sqFrom = (char)orig_sq;
            pc.coords.sqTo = (char)dest_sq;
            pc.coords.promotion = 0; // No promotion in castling
            return pc.packed_coords;
        } else {
            return -1; // Castling move is not legal in the given position
        }
    } else if (castle == 2) {
        int orig_sq = active_color == 'w' ? 4 : 60; // e1 for white, e8 for black
        int dest_sq = active_color == 'w' ? 2 : 58; // c1 for white, c8 for black
        if (canMove(position, orig_sq, dest_sq)) {
            pc.coords.sqFrom = (char)orig_sq;
            pc.coords.sqTo = (char)dest_sq;
            pc.coords.promotion = 0; // No promotion in castling
            return pc.packed_coords;
        } else {
            return -1; // Castling move is not legal in the given position
        }
    }

    char clean[32];
    int len = (int)normalize_san_token(san, clean, sizeof(clean));
    if (len < 2) return response; // SAN moves must be at least 2 characters long (e.g., e4)

    bool is_capture = strchr(clean, 'x') != NULL; // Check if the move is a capture
    bool is_valid_san = is_san_syntax_valid(clean);
    char pp_san[8] = {0}; // Buffer to hold the pp SAN string
    for (int i = 0; i < len; i += 1) {
        if (strchr(SAN_CHARS, clean[i]) && strlen(pp_san) < sizeof(pp_san) - 1) {
            pp_san[strlen(pp_san)] = clean[i];
            pp_san[strlen(pp_san)] = '\0'; // Null-terminate the string
        }
    }
    len = strlen(pp_san);
    
    if ((len > 3) && (len < 6)) {
        response = parse_uci(position, pp_san);
        if (response != -1) return response; // If it's a valid UCI move, return it
    }
    if (!is_valid_san) return response; // If SAN syntax is not valid, return -1

    char sq[3] = {'\0', '\0', '\0'}; // To hold the squares in SAN
    // char promotion = 0; // To hold the promotion piece if any
    char figure = 0; // To hold the piece type if specified
    BITBOARD candidates = EMPTY_BOARD;
    int colFrom = -1;
    if (strchr("abcdefgh", pp_san[0])) { // It's a pawn move.
        figure = active_color == 'w' ? 'P' : 'p';
        colFrom = pp_san[0] - 'a'; // The file of the pawn move can help narrow down candidates
        candidates = figure == 'P' ? position->positionInfo.P_bb : position->positionInfo.p_bb;
        if (strchr("12345678", pp_san[1])) {
            sq[0] = pp_san[0]; // The first two characters are the destination square
            sq[1] = pp_san[1];
            pc.coords.sqTo = san2sq(sq);
            for (int i = 0; i < 64; i += 1) {
                if ((pow2(i) & candidates) && canMove(position, i, pc.coords.sqTo)) {
                    if (col(i) == colFrom) { // Ensure the candidate pawn is in the correct file
                        pc.coords.sqFrom = (char)i;
                        break;
                    }
                }
            }
            if (pc.coords.sqFrom == 0) return response; // No valid source square found
        } else { // Maybe it's a pawn capture without the 'x' (e.g., exd5)
            if (len < 3) return response; // Not enough information for a pawn capture
            sq[0] = pp_san[1]; // The second character is the destination file
            sq[1] = pp_san[2]; // The third character is the destination rank
            if (!(strchr("abcdefgh", sq[0]) && strchr("12345678", sq[1]))) return response; // Invalid destination square
            pc.coords.sqTo = san2sq(sq);
            for (int i = 0; i < 64; i += 1) {
                if (isAttacking(position, i, pc.coords.sqTo) && (col(i) == colFrom) &&
                  (pow2(i) & candidates) && canMove(position, i, pc.coords.sqTo)) {
                    pc.coords.sqFrom = (char)i;
                    break;
                }
            }
            if (pc.coords.sqFrom == 0) return response; // No valid source square found
        }
        if ((is_P_promotion(pc.coords.sqFrom, pc.coords.sqTo)) || (is_p_promotion(pc.coords.sqFrom, pc.coords.sqTo))) {
            if (!strchr("QRBN", pp_san[len - 1])) return response; // Invalid promotion piece
            pc.coords.promotion = pp_san[len - 1];
        } else {
            if (strchr("QRBN", pp_san[len - 1])) return response;
            pc.coords.promotion = 0; // No promotion
        }
        response = pc.packed_coords;
    } else { // It is a figure move (e.g., Nf3, R1e2, Qh5, etc.)
        if (!strchr("KQRBN", pp_san[0])) return response; // Invalid piece type
        figure = pp_san[0];
        if (active_color == 'b') {
            figure = (char)tolower(figure);
        }
        switch (figure) {
            case 'K': candidates = position->positionInfo.K_bb; break;
            case 'Q': candidates = position->positionInfo.Q_bb; break;
            case 'R': candidates = position->positionInfo.R_bb; break;
            case 'B': candidates = position->positionInfo.B_bb; break;
            case 'N': candidates = position->positionInfo.N_bb; break;
            case 'k': candidates = position->positionInfo.k_bb; break;
            case 'q': candidates = position->positionInfo.q_bb; break;
            case 'r': candidates = position->positionInfo.r_bb; break;
            case 'b': candidates = position->positionInfo.b_bb; break;
            case 'n': candidates = position->positionInfo.n_bb; break;
            default: return response; // Invalid piece type
        }

        if (strchr("abcdefgh", pp_san[len - 2]) && strchr("12345678", pp_san[len - 1])) {
            sq[0] = pp_san[len - 2]; // The last two characters are the destination square
            sq[1] = pp_san[len - 1];
            BITBOARD confirmed_candidates = EMPTY_BOARD;
            pc.coords.sqTo = san2sq(sq);
            for (int i = 0; i < 64; i += 1) {
                if ((pow2(i) & candidates)) {
                    ChessPosition* temp_pos = positionMove(position, i, pc.coords.sqTo, 0); // Simulate the move to check for legality
                    if (temp_pos && isLegalPosition(temp_pos)) confirmed_candidates |= pow2(i);
                    free(temp_pos);
                }
            }
            if (bitlen(confirmed_candidates) == 0) return response; // No valid source square found
            if (bitlen(confirmed_candidates) == 1) {
                pc.coords.sqFrom = (char)__builtin_ctzll(confirmed_candidates); // Get the index of the single candidate
            if (is_capture && (!is_foe(position, pc.coords.sqFrom, pc.coords.sqTo))) {
                return response; // If it's a capture, there must be an opponent's piece on the destination square
            }
                // printf("Single candidate found: %s\n", sq2san(pc.coords.sqFrom));
            } else { // Multiple candidates, need to disambiguate using the SAN string  
                // printf("Multiple candidates found: %d\n", bitlen(confirmed_candidates));
                if (strlen(pp_san) < 4) return response; // Not enough disambiguation information
                if (strlen(pp_san) == 5) {
                    // printf("Disambiguation string: %c%c\n", pp_san[1], pp_san[2]);
                    if (strchr("abcdefgh", pp_san[1]) && strchr("12345678", pp_san[2])) {
                        sq[0] = pp_san[1]; // The second and third characters are the source square
                        sq[1] = pp_san[2];
                        int sqFrom = san2sq(sq);
                        // printf("Origin square:according to disambiguation: %s\n", sq2san(sqFrom));
                        if ((pow2(sqFrom) & confirmed_candidates) && canMove(position, sqFrom, pc.coords.sqTo)) {
                            pc.coords.sqFrom = (char)sqFrom;
                            if (is_capture && (!is_foe(position, pc.coords.sqFrom, pc.coords.sqTo))) {
                                return response; // If it's a capture, there must be an opponent's piece on the destination square
                            }
                            return pc.packed_coords;
                        } else {
                            return response; // Invalid source square in disambiguation
                        }
                    } else {
                        return response; // Invalid disambiguation format
                    }
                }
                if (strlen(pp_san) == 4) {
                    if (strchr("abcdefgh", pp_san[1])) {
                        char file = pp_san[1]; // The second character is the source file
                        BITBOARD file_candidates = 0;
                        for (int i = 0; i < 64; i += 1) {
                            if ((pow2(i) & confirmed_candidates) && (file == FILES[i % 8]) && canMove(position, i, pc.coords.sqTo)) {
                                file_candidates |= pow2(i);
                            }
                        }
                        if (bitlen(file_candidates) == 1) {
                            pc.coords.sqFrom = (char)__builtin_ctzll(file_candidates); // Get the index of the single candidate
                            if (is_capture && (!is_foe(position, pc.coords.sqFrom, pc.coords.sqTo))) {
                                return response; // If it's a capture, there must be an opponent's piece on the destination square
                            }
                        } else {
                            return response; // Invalid disambiguation: multiple candidates with the same file
                        }
                    } else if (strchr("12345678", pp_san[1])) {
                        char rank = pp_san[1]; // The second character is the source rank
                        BITBOARD rank_candidates = 0;
                        for (int i = 0; i < 64; i += 1) {
                            if ((pow2(i) & confirmed_candidates) && (rank == RANKS[i / 8]) && canMove(position, i, pc.coords.sqTo)) {
                                rank_candidates |= pow2(i);
                            }
                        }
                        if (bitlen(rank_candidates) == 1) {
                            pc.coords.sqFrom = (char)__builtin_ctzll(rank_candidates); // Get the index of the single candidate
                            if (is_capture && (!is_foe(position, pc.coords.sqFrom, pc.coords.sqTo))) {
                                return response; // If it's a capture, there must be an opponent's piece on the destination square
                            }
                        } else {
                            return response; // Invalid disambiguation: multiple candidates with the same rank
                        }
                    } else {
                        return response; // Invalid disambiguation format
                    }
                } else { // More than 5 characters in SAN is not valid for a figure move
                    return response; // Invalid SAN format for a figure move
                }
            }
        } else { 
            return response; // Invalid SAN format for a figure move
        }
        response = pc.packed_coords;
        // printf("Final figure move: %s to %s\n", sq2san(pc.coords.sqFrom), sq2san(pc.coords.sqTo));
    }
    
    // printf("Final move: %s to %s\n", sq2san(pc.coords.sqFrom), sq2san(pc.coords.sqTo));

    return response; 
}

void move_to_san(const ChessPosition* pos1, ChessPosition* pos2, int sqFrom, int sqTo, char promotion) {
    char san[32];
    memset(san, 0, sizeof(san)); // Initialize the SAN string buffer

    int colFrom = col(sqFrom);
    // int rowFrom = row(sqFrom);
    // int colTo = col(sqTo);
    int rowTo = row(sqTo);
    char figureFrom = (char)pos1->piecePlacement[sqFrom];
    char figureTo = (char)pos1->piecePlacement[sqTo];
    const char* sanFrom = sq2san(sqFrom);
    const char* sanTo = sq2san(sqTo);
    char newActiveColor = (char)pos2->activeColor;

    PackedCoords pc;
    pc.coords.promotion = promotion;
    pc.coords.sqFrom = sqFrom;
    pc.coords.sqTo = sqTo;
    pos2->positionInfo.origin_coords = pc.packed_coords;

    bool isCastling = false;
    if (sqFrom == 4 && figureFrom == 'K') {
        if (sqTo == 2) {
            strcpy(san, "O-O-O");
            isCastling = true;
        } else if (sqTo == 6) {
            strcpy(san, "O-O");
            isCastling = true;
        }
    } else if (sqFrom == 60 && figureFrom == 'k') {
        if (sqTo == 58) {
            strcpy(san, "O-O-O");
            isCastling = true;
        } else if (sqTo == 62) {
            strcpy(san, "O-O");
            isCastling = true;
        }
    }

    if (!isCastling) {
    bool isPawnMovement = !!strchr("Pp", figureFrom);
    bool isCapture = (figureTo != '0') || (isPawnMovement && (sqTo == pos1->enPassant));
    
    if (isPawnMovement) {
        san[0] = 'a' + colFrom;
    } else {
        san[0] = toupper(figureFrom);
    }
    if (isCapture) {
        if (isPawnMovement) {
            san[strlen(san)] = 'x';
            strcat(san, sanTo);
        }
    } else {
        if (isPawnMovement) {
            san[strlen(san)] = '1' + rowTo;
        }
    }
    if (isPawnMovement && promotion) {
        san[strlen(san)] = '=';
        san[strlen(san)] = toupper(promotion);
    }
    if (!isPawnMovement) {
        //Checks if disambiguation is needed.
        BITBOARD army;
        BITBOARD bSqFrom = pow2(sqFrom);

        ChessPosition* testpos = NULL;
        switch (figureFrom) {
            case 'Q':
                army = pos1->positionInfo.Q_bb ^ bSqFrom;
                break;
            case 'q':
                army = pos1->positionInfo.q_bb ^ bSqFrom;
                break;
            case 'R':
                army = pos1->positionInfo.R_bb ^ bSqFrom;
                break;
            case 'r':
                army = pos1->positionInfo.r_bb ^ bSqFrom;
                break;
            case 'B':
                army = pos1->positionInfo.B_bb ^ bSqFrom;
                break;
            case 'b':
                army = pos1->positionInfo.b_bb ^ bSqFrom;
                break;
            case 'N':
                army = pos1->positionInfo.N_bb ^ bSqFrom;
                break;
            case 'n':
                army = pos1->positionInfo.n_bb ^ bSqFrom;
                break;
            default:
                army = EMPTY_BOARD;
        }
        if (bitlen(army)) {
            int candidates = 0;
            for (int n = 0; n < 64; n++) {
                if (army & pow2(n)) {
                    testpos = positionMove(pos1, n, sqTo, promotion);
                    if (testpos && isLegalPosition(testpos)) candidates += 1;
                    free(testpos);    
                } 
            }
            if (candidates > 1) {
                strcat(san, sanFrom);
            } else if (candidates == 1) {
                int other_candidate = first_bit(army);
                // printf("Other candidate is in square: %s\n", sq2san(other_candidate));
                if (is_same_col(sqFrom, other_candidate)) {
                    san[strlen(san)] = '1' + row(sqFrom);
                } else {
                    san[strlen(san)] = 'a' + col(sqFrom);
                }
            }
        }
        if (isCapture) {    
            san[strlen(san)] = 'x';
        }   
        strcat(san, sanTo);
    }
    }
    if (is_checkmate(pos2, newActiveColor)) {
        strcat(san, "#");
    } else if (is_check(pos2, newActiveColor)) {
        strcat(san, "+");
    } 

    strcpy(pos2->positionInfo.origin_san, san);
}


ChessPosition* san_move(const ChessPosition* pos, const char* san) {
    int packed_move = parse_san(pos, san);
    MoveCoords mc = unpack(packed_move);
    // printf("Parsed SAN: %s, Square from: %c - Square to: %c - Promotion: %c\n", 
    //     san, mc.sqFrom, mc.sqTo, mc.promotion);
    if (packed_move <= 0) return NULL; // Invalid move
    ChessPosition* new_pos = positionMove(pos, mc.sqFrom, mc.sqTo, mc.promotion);
    if (new_pos) move_to_san(pos, new_pos, mc.sqFrom, mc.sqTo, mc.promotion); 
    return new_pos;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
bool is_san_syntax_valid(const char* san) {
    static regex_t re;
    static bool compiled = false;
    if (san_castling_type(san) != 0) {
        return true; // Castling moves (OO, OOO, O-O, O-O-O, 00, 000, 0-0, 0-0-0 + optional +#!?) are valid SAN
    }
    if (!compiled) {
        // Explicación de la Regex:
        // 1. (([NBKRQ])?([a-h]|[1-8]|[a-h][1-8])? | ([a-h])x)?  --> El prefijo:
        //    - Pieza opcional + desambiguación (0, 1 o 2 chars)
        //    - O bien: columna del peón + 'x' (para capturas como exd5)
        // 2. ([a-h][1-8]) --> La casilla destino (Obligatoria)
        // 3. (=[NBKRQ])?  --> Promoción opcional
        // 4. [+#]?        --> Jaque o Mate opcional
        
        const char* pattern = "^(([NBKRQ])?([a-h]|[1-8]|[a-h][1-8])?x?|([a-h])x)?([a-h][1-8])(=[NBKRQ])?[+#]?$";

        if (regcomp(&re, pattern, REG_EXTENDED) != 0) {
            return false; // Error crítico de compilación de regex
        }
        compiled = true;
    }
    char clean[32];
    if (normalize_san_token(san, clean, sizeof(clean)) < 2) {
        return false;
    }
    return regexec(&re, clean, 0, NULL, 0) == 0;
}
