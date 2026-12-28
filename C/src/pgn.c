#include "pgn.h"


int fast_parse_san(const ChessPosition* position, const char* san) {
    int response = -1; // Default to -1 for invalid move
    PackedCoords pc;
    memset(&pc, 0, sizeof(PackedCoords)); // Initialize the union to zero

    char active_color = position->activeColor;
    // First of all, check for castling moves, which have unique SAN representations (e.g., OO, OOO)
    if (strcmp(san, "OO") == 0 || strcmp(san, "00") == 0 || strcmp(san, "O-O") == 0 || strcmp(san, "0-0") == 0) {
        int orig_sq = active_color == 'w' ? 4 : 60; // e1 for white, e8 for black
        int dest_sq = active_color == 'w' ? 6 : 62; // g1 for white, g8 for black
        pc.coords.sqFrom = (char)orig_sq;
        pc.coords.sqTo = (char)dest_sq;
        pc.coords.promotion = 0; // No promotion in castling
        return pc.packed_coords;
    } else if (strcmp(san, "OOO") == 0 || strcmp(san, "000") == 0 || strcmp(san, "O-O-O") == 0 || strcmp(san, "0-0-0") == 0) {
        int orig_sq = active_color == 'w' ? 4 : 60; // e1 for white, e8 for black
        int dest_sq = active_color == 'w' ? 2 : 58; // c1 for white, c8 for black
        pc.coords.sqFrom = (char)orig_sq;
        pc.coords.sqTo = (char)dest_sq;
        pc.coords.promotion = 0; // No promotion in castling
        return pc.packed_coords;
    }
    char* ep_pos = (char*)strstr(san, "ep");
    if (ep_pos) *ep_pos = '\0'; // Remove "ep" from SAN string for easier parsing, but we will need to check for en passant legality later
    ep_pos = (char*)strstr(san, "e.p.");
    if (ep_pos) *ep_pos = '\0'; // Remove "ep" from SAN string for easier parsing, but we will need to check for en passant legality later

    if (!is_san_syntax_valid(san)) return response;
    
    // bool is_capture = strchr(san, 'x') != NULL; // Check if the move is a capture
    char pp_san[8] = {0}; // Buffer to hold the pp SAN string
    int len = strlen(san);
    if (len < 2) return response; // SAN moves must be at least 2 characters long (e.g., e4)
    for (int i = 0; i < len; i += 1) {
        if(strchr(SAN_CHARS, san[i])) {
            pp_san[strlen(pp_san)] = san[i];
            pp_san[strlen(pp_san)] = '\0'; // Null-terminate the string
        }   
    }

    char sq[3] = {'\0', '\0', '\0'}; // To hold the squares in SAN
    BITBOARD candidates = EMPTY_BOARD;
    int colFrom = -1;
    int sqFrom = -1;
    int sqTo = -1;
    char figure = 0; // To hold the piece type if specified
    char promotion = 0;
    if (strchr("abcdefgh", pp_san[0])) { // It's a pawn move.
        figure = active_color == 'w' ? 'P' : 'p';
        colFrom = pp_san[0] - 'a'; // The file of the pawn move can help narrow down candidates
        candidates = figure_bitboard(position, figure) & (colpath(colFrom)); // Get all pawns of the active color in the specified file
        if (bitlen(candidates) == 0) return response; // No pawns in that file, invalid move
        const char* promptr = strchr("QRNB", pp_san[strlen(pp_san) - 1]);
        if (promptr) {
            promotion = pp_san[strlen(pp_san) - 1];
            pp_san[strlen(pp_san) - 1] = '\0';
            if (pp_san[strlen(pp_san) - 1] == '=') pp_san[strlen(pp_san) - 1] = '\0';
        }
        if (strlen(pp_san) == 3) {
            sq[0] = pp_san[1];
            sq[1] = pp_san[2];
        } else {
            sq[0] = pp_san[0];
            sq[1] = pp_san[1];
        }
        sqTo = san2sq(sq);
        if (bitlen(candidates) == 1) {
            sqFrom = __builtin_ctzll(candidates); // Get the square of the only candidate pawn
        } else {
            int candsquare = -1; 
            while (candidates) {
                candsquare = __builtin_ctzll(candidates);
                if (canMove(position, candsquare, sqTo)) {
                    sqFrom = candsquare;
                    break;
                }
                candidates ^= pow2(candsquare);
            }
            if (sqFrom == -1) return response;
        }
        pc.coords.sqFrom = sqFrom;
        pc.coords.sqTo = sqTo;
        pc.coords.promotion = promotion;
        return pc.packed_coords;
    } else { // It's a piece move.
        figure = active_color == 'w' ? pp_san[0] : tolower(pp_san[0]); 
        sq[0] = pp_san[strlen(pp_san) - 2];
        sq[1] = pp_san[strlen(pp_san) - 1];
        sqTo = san2sq(sq);

        if (strlen(pp_san) == 5) {
            sq[0] = pp_san[1];
            sq[1] = pp_san[2];
            sqFrom = san2sq(sq);
            sq[0] = pp_san[3];
            sq[1] = pp_san[4];
            sqTo = san2sq(sq);

            pc.coords.promotion = 0;
            pc.coords.sqFrom = sqFrom;
            pc.coords.sqTo = sqTo;
            return pc.packed_coords;
        } else if (strlen(pp_san) == 4) {
            BITBOARD candidates_filter = EMPTY_BOARD;
            if (isdigit(pp_san[1])) {
                candidates_filter = rowpath(pp_san[1] - '1');
            } else {
                candidates_filter = colpath(pp_san[1] - 'a');
            }
            candidates = figure_bitboard(position, figure) & candidates_filter;
            sqFrom = __builtin_ctzll(candidates);
            pc.coords.sqFrom = sqFrom;
            pc.coords.sqTo = sqTo;
            return pc.packed_coords;
        } else {
            candidates = figure_bitboard(position, figure); // Get all pieces of the specified type and color
            int candsquare = -1;
            while (candidates) {
                candsquare = __builtin_ctzll(candidates);
                // fprintf(stderr, "DEBUG: candidate square for %c is: %d\n", pp_san[0], candsquare);
                if (canMove(position, candsquare, sqTo)) {
                    ChessPosition* newpos = positionMove(position, candsquare, sqTo, 0);
                    bool islegal = isLegalPosition(newpos);
                    free(newpos);
                    if (islegal) {
                        pc.coords.sqFrom = candsquare;
                        pc.coords.sqTo = sqTo;
                        return pc.packed_coords;
                    }
                }
                candidates ^= pow2(candsquare);
            }
        }
    }

    return response;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
const char* strip_move_number(const char* san) {
    while (*san && (*san == ' ' || *san == '\t' || *san == '\n' || *san == '\r' || *san == '.'
         || (*san >= '0' && *san <= '9'))) {
        san++;
    }
    if(*san == '\0') return NULL;
    if (*san == '.') {
        san++;
        while (*san && (*san == ' ' || *san == '\t' || *san == '\n' || *san == '\r')) {
            san++;
        }
    }
    if(*san == '\0') return NULL;
    if (!!(strchr("KQRBNabcdefghO", *san))) {
        return san;
    } else {
        return NULL;
    }
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
char* to_pgn(const ChessGame* game) {
    int base_size = 4096;
    int current_size = base_size;
    int max_size = current_size - sizeof(GameHeader);
    char* pgn = (char*)malloc(current_size * sizeof(char));
    if (!pgn) {
        fprintf(stderr, "Memory allocation failed while generating PGN.\n");
        return NULL;
    }
    pgn[0] = '\0';
    for (int i = 0; i < 20; i++) {
        if(game->headers[i].label[0] == '\0') break;
        if(game->headers[i].value[0] == '\0') continue; 
        strcat(pgn, "[");
        strcat(pgn, game->headers[i].label);
        strcat(pgn, " \"");
        strcat(pgn, game->headers[i].value);
        strcat(pgn, "\"]\n");
        if (strlen(pgn) > max_size) {
            current_size += base_size;
            max_size = current_size - sizeof(GameHeader);
            pgn = (char*)realloc(pgn, current_size * sizeof(char));
            if (!pgn) {
                fprintf(stderr, "Memory allocation failed while generating PGN.\n");
                return NULL;
            }
        }
    }
    strcat(pgn, "\n");
    for (int i = 1; i < game->positions_count; i++) {
        const char* san = game->positions[i].positionInfo.origin_san;
        if (i % 2 != 0) {
            char move_number[16];
            sprintf(move_number, "%d.", (i / 2) + 1);
            strcat(pgn, move_number);
        }
        strcat(pgn, "");
        strcat(pgn, san);
        strcat(pgn, " ");
        if (!(i % 20)) {
            // strcat(pgn, "\n");
            if (strlen(pgn) > max_size) {
                current_size += base_size;
                max_size = current_size - sizeof(GameHeader);
                pgn = (char*)realloc(pgn, current_size * sizeof(char)); 
                if (!pgn) {
                    fprintf(stderr, "Memory allocation failed while generating PGN.\n");
                    return NULL;
                }
            }
        }
    }
    strcat(pgn, " ");
    strcat(pgn, get_result_string((ChessGame*)game)); 
    strcat(pgn, "\n");

    pgn = (char*)realloc(pgn, (strlen(pgn) + 1) * sizeof(char));
    return pgn;
}  

void suprimir_parentesis(char* str, char opentag, char closetag) {
    int i = 0, j = 0;
    int nivel = 0;

    while (str[i] != '\0') {
        if (str[i] == opentag) {
            nivel++;
        } else if (str[i] == closetag) {
            if (nivel > 0) nivel--;
        } else if (nivel == 0) {
            str[j++] = str[i];
        }
        i++;
    }
    str[j] = '\0';
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
ChessGame* from_pgn(const char* pgn) {
    ChessGame* game = init_game(NULL);
    const char* ptr = pgn;
    while (*ptr != '[' && *ptr != '\0') ptr++;
    while (*ptr) {
        if (*ptr == '[') {
            ptr++;
            char label[25] = {0};
            char value[128] = {0};
            sscanf(ptr, "%24[^ ] \"%127[^\"]\"", label, value);
            // printf("DEBUG: Parsed header - Label: '%s', Value: '%s'\n", label, value);
            set_game_header(game, label, value);
            if (!strcasecmp(label, "FEN") && strcmp(value, DEFAULT_FEN)) {
                // printf("DEBUG: Found FEN header with value '%s'. Initializing game position from FEN.\n", value);
                ChessPosition* pos = fen2position(value);
                game->positions[0] = *pos;
                free(pos);
            }
           while (*ptr && *ptr != ']') ptr++;
        } else if (*ptr == '\n' || *ptr == '\r') {
            ptr+= *ptr == '\r' ? 2 : 1; // Handle Windows-style line endings
            if (*ptr == '\n' || *ptr == '\r') {
                ptr+= *ptr == '\r' ? 2 : 1; // Handle Windows-style line endings
                break;
            } else {
                continue;
            }
        } else {
            break;
        }
        ptr++;
    }
    char* moves_start = strdup(ptr);
    suprimir_parentesis(moves_start, '(', ')');
    suprimir_parentesis(moves_start, '{', '}');
    const char* delimiters = " \n\r\t";
    char* token = strtok(moves_start, delimiters);
    int numtokens = 0;
    while (token) {
        if (is_result(token)) {
            set_game_header(game, "Result", token);
            free(moves_start);
            moves_start = NULL;
            break;
        }
        const char* real_san = strip_move_number(token);
        if (real_san && real_san[0] != '\0' && is_san_syntax_valid(real_san)) {
            numtokens += 1;
            MoveCoords mc = unpack(fast_parse_san(&game->positions[game->positions_count - 1], real_san));
            ChessPosition* pos = positionMove(&game->positions[game->positions_count - 1], mc.sqFrom, mc.sqTo, mc.promotion);
            if (!pos) {
                char* label = game_label_from_pgn(pgn);
                fprintf(stderr, "Failed to apply token '%s' (number %d) from game %s.\n", token, numtokens, label);
                free(label);
                free(moves_start);
                // return NULL;
                return game; // Return the game with the moves that were successfully applied, even if some moves failed.
            } else {
                game->positions[game->positions_count] = *pos;
                strcpy(game->positions[game->positions_count].positionInfo.origin_san, token);
                game->positions_count += 1;
                free(pos);
            }
        }
        token = strtok(NULL, delimiters);
    }
    free(moves_start);
    // fillBitboardInfo(&game->positions[game->positions_count - 1]);
    init_possibleMoves(&game->positions[game->positions_count - 1]);
    return game;
}   

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
ChessGame* from_pgn_file(const char* filename) {
    char* pgn = from_pgn_file_to_pgn(filename);
    if (!pgn) {
        return NULL;
    }
    ChessGame* game = from_pgn(pgn);
    free(pgn);
    return game;
}

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
char* from_pgn_file_to_pgn(const char* filename) {
    static FILE* file = NULL;
    static int filesize = -1;
    static int games_read = 0;
    int base_size = 4096;
    int current_size = base_size;
    int max_size = current_size - sizeof(GameHeader);

    if (filename != NULL) {
        if (file) {
            fclose(file);
            file = NULL;
            filesize = -1;
            games_read = 0;
        }
        file = fopen(filename, "r");
        if (!file) {
            fprintf(stderr, "Could not open file: %s\n", filename);
            return NULL;
        }
        fseek(file, 0, SEEK_END);
        filesize = ftell(file);
        games_read = 0;
        fseek(file, 0, SEEK_SET);
    } else if (!file) {
        fprintf(stderr, "No file is currently open for reading.\n");
        return NULL;
    } else if (file && feof(file)) {
        fprintf(stderr, "End of file reached. No more games to read.\n");
        fclose(file);
        file = NULL;
        filesize = -1;
        games_read = 0;
        return NULL;
    }

    char line[base_size]; 
    int blank_lines = 0;
    char* buffer = (char*)malloc(current_size * sizeof(char));
    if (!buffer) {
        fprintf(stderr, "Memory allocation failed while reading PGN file.\n");
        fclose(file);
        file = NULL;
        filesize = -1;
        games_read = 0;
        return NULL;
    }
    buffer[0] = '\0';

    // fprintf(stderr, "DEBUG: Starting to read PGN file. Current file position: %ld\nGames read: %d\n", ftell(file), games_read);
    bool got_result = false;

    while (file && fgets(line, sizeof(line), file) && ftell(file) <= filesize) {
        // if(line[strlen(line) - ((strlen(line) > 1) ? 2 : 1)] == '\r') {
        //     fprintf(stderr, "DEBUG: Detected Windows-style line ending.\n");
        // }
        if (line[0] == '\0') {
            continue; // Skip empty lines (shouldn't happen with fgets, but just in case)
        }
        if (line[0] == EOF) {
            break;
        }
        strcat(buffer, line);
        // fprintf(stderr, "DEBUG: Read line: '%s' which ends with character: '%d'\n", line, line[strlen(line) - 1]);
        if (line[0] == '\n' || line[0] == '\r') {
            blank_lines++;
            // fprintf(stderr, "DEBUG: Detected blank line, starts with (%d).\nCurrent blank line count: %d\n", (int)line[0], blank_lines);
            if (blank_lines >= 2 && got_result == true) {
                // fprintf(stderr, "DEBUG: End of game %d at file position: %ld\n", games_read + 1, ftell(file));
                break;
            }
        } else {
            if (strlen(buffer) > max_size) {
                current_size += base_size;
                max_size = current_size - sizeof(GameHeader);
                buffer = (char*)realloc(buffer, current_size * sizeof(char));
                if (!buffer) {
                    fprintf(stderr, "Memory allocation failed while reading PGN file.\n");
                    fclose(file);
                    file = NULL;
                    filesize = -1;
                    return NULL;
                }
            }
            if (has_result(line) && line[0] != '[' ) {
                // fprintf(stderr, "DEBUG: Detected result in line: '%s'\n", line);
                got_result = true;
            }
        }
    }

    if (strlen(buffer) < 10) {
        fprintf(stderr, "DEBUG: No more games found in file. Closing file.\n");
        free(buffer);
        fclose(file);
        file = NULL;
        filesize = -1;
        return NULL;
    }
    games_read++;
    // fprintf(stderr, "DEBUG: Successfully parsed game %d from PGN file.\n", games_read);
    return buffer; // Return the raw PGN string for the game, allowing the caller to parse it with from_pgn. This way we can separate file reading from PGN parsing and handle errors more gracefully.
}


#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
char* game_label_from_pgn(const char* pgn) {
    if (!pgn) return NULL;
    int data_completed = 0;
    const char* ptr = pgn;
    char buffer[256] = {0};
    char white_player[128] = {0};
    char black_player[128] = {0};
    char result[32] = {0};
    char* result_label = NULL;

    while (*ptr && *ptr != '\n') {
        if (*ptr == '[') {
            ptr++;
            char label[25] = {0};
            char value[128] = {0};
            sscanf(ptr, "%24[^ ] \"%127[^\"]\"", label, value);
            if (strcasecmp(label, "White") == 0) {
                strcpy(white_player, value);
                data_completed +=1;
            } else if (strcasecmp(label, "Black") == 0) {
                strcpy(black_player, value);
                data_completed +=1;
            } else if (strcasecmp(label, "Result") == 0) {
                strcpy(result, value);
                data_completed +=1;
            }
            if (data_completed == 3) {
                snprintf(buffer, sizeof(buffer), "%s vs %s (%s)", white_player, black_player, result);
                result_label = strdup((const char*) buffer);
                break;
            }
        }
        while (*ptr && *ptr != '\n') ptr++;
        if (*ptr) ptr++;
    }
    return result_label; 
}


#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
ChessGame* load_moves(const char* pgn_moves) {
    char* ptr = strdup(pgn_moves);
    ChessGame* g = init_game(NULL);
    if (!g) {
        safe_free(ptr);
        return NULL;
    }
    char* index_ptr = strtok(ptr, " \t\r\n");
    while(index_ptr != NULL) {
        if (is_result(index_ptr)) {
            safe_free(ptr);
            return g;
        }
        const char* real_san = strip_move_number(index_ptr);
        if (real_san && real_san[0] != '\0' && is_san_syntax_valid(real_san)) {
            // MoveCoords mc = unpack(fast_parse_san(&g->positions[g->positions_count - 1], real_san));
            // ChessPosition* pos = positionMove(&g->positions[g->positions_count - 1], mc.sqFrom, mc.sqTo, mc.promotion);
            bool gotpos = move(g, real_san);
            if (!gotpos) {
                safe_free(ptr);
                return g;
            }
        }
        index_ptr = strtok(NULL, " \t\r\n");
    }
    safe_free(ptr);
    return g;
}
