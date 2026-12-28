#include "partita.hpp"

PartitaScacchi* test_partita(const char* fen) {
    PartitaScacchi* game = new PartitaScacchi(fen);
    std::string usermove;
    char* line;

    int retval = system("clear");
    if (retval != 0) {
        std::cout << std::endl << "Couldn't clear the terminal screen, sorry." << std::endl << std::endl;
    }

    game->printPosition();
    while (true)
    {
        line = readline("Enter your move: ");
        if (line && *line) {
            usermove = line;
            add_history(line);
            free(line);
        } else {
            if (line != NULL) free(line);
            continue;
        }
        if (usermove == "quit") {
            game->printGreeting();
            break;
        }
        if (!game->domove(usermove.c_str())) {
            std::cout << "Invalid move. Please try again." << std::endl;
        } else {
            game->printPosition();
            if (game->checkmated()) {
                std::cout << "\nGame over.\n" << std::endl;     
            } else if (game->checked()) {
                std::cout << "\n...\n" << std::endl;
            } else if (game->stalemated()) {
                std::cout << "\nGame over.\n" << std::endl;     
            }
            if (game->checkmated() || game->stalemated()) {
                std::cout << "\nDo you want to play again? (y/n): ";
                std::string play_again;
                std::getline(std::cin, play_again);
                if (play_again == "y") {
                    delete game;
                    game = new PartitaScacchi(fen);
                    game->printPosition();
                } else {
                    game->printGreeting();
                    break;
                }
            }
        }
    }
    
    return game;
}

inline PartitaScacchi* test_partita() {
    return test_partita(DEFAULT_FEN);
}

PartitaScacchi* play_stockfish(const char* fen = DEFAULT_FEN) {
    PartitaScacchi* game = new PartitaScacchi(fen);
    if (!game) return NULL;
    #ifdef _MSC_VER
    int retval = system("cls");
    #else
    int retval = system("clear");
    #endif
    if (retval != 0) {
        std::cout << std::endl << "Couldn't clear the terminal screen, sorry." << std::endl << std::endl;
    }

    char human = '\0';
    char colorchoice = '\0';

    while (!human) { 
        std::cout << std::endl << "Choose 1 to play white, 2 black, Q for exit: ";
        colorchoice = getchar();
        if (colorchoice == 'Q' or colorchoice == 'q') {
            printf("\n%s\n", "Bye, thanks for NOT playing...");
            return game;
        }
        human = colorchoice == '1' ? 'w' : colorchoice == '2' ? 'b' : '\0';
    }

    int millisecs = 0;
    while (!millisecs) {
        std::cout << std::endl << "Set Stockfish reflection time: 1) 100 ms, 2) 300 ms, 3) 500 ms, 4) 1 sec. ";
        int readms = scanf("%d", &millisecs);
        if (readms != 1) {
            while (getchar() != '\n');
            continue;
        }
        switch (millisecs) {
            case 1:
                millisecs = 100;
                break;
            case 2:
                millisecs = 300;
                break;
            case 3:
                millisecs = 500;
                break;
            case 4:
                millisecs = 1000;
                break;
            default:
                millisecs = 0;
                break;
        }
    }
    game->setFlipped(human == 'b');
    game->setGameHeader("White", human == 'w' ? "User" : "Stockfish");
    game->setGameHeader("Black", human == 'b' ? "User" : "Stockfish");

    const char* SF_PATH = "/usr/games/stockfish";
    const char* command[] = {SF_PATH, NULL};
    struct subprocess_s sf;

    int result = subprocess_create(command, 0, &sf);
    if (0 != result) {
        perror("Couldn't launch Stockfish");
        delete game;
        return NULL;
    }
    FILE* sf_stdin = subprocess_stdin(&sf);
    FILE* sf_stdout = subprocess_stdout(&sf);
    char buffer[256];
    char* buffer_ptr = buffer;

    fputs("uci\n", sf_stdin);
    fflush(sf_stdin);
    while(true) {
        buffer_ptr = fgets(buffer, 256, sf_stdout);
        if (strstr(buffer_ptr, "uciok")) {
            // std::cout << std::endl << "UCI engine initialized." << std::endl;
            break;
        }
    }

    fputs("isready\n", sf_stdin);
    fflush(sf_stdin);
    while(true) {
        buffer_ptr = fgets(buffer, 256, sf_stdout);
        if (strstr(buffer_ptr, "readyok")) {
            // std::cout << std::endl << "UCI engine ready." << std::endl;
            break;
        }
    }

    std::string usermove;
    char* line;

    while (true) {
        std::cout << std::endl << (game->getFlipped() ? game->getGameHeader("White") : game->getGameHeader("Black")) << std::endl;
        game->printPosition(-1, false);
        std::cout << std:: endl << (game->getFlipped() ? game->getGameHeader("Black") : game->getGameHeader("White")) << std::endl;
        ChessPosition position = game->getGame()->positions[game->getGame()->positions_count -1];
        const char* san = position.positionInfo.origin_san;
        if (game->checkmated() || game->stalemated()) {
            std::cout << std::endl << san << "   /   " << game->result() << std::endl << std::endl;
            break;
        } else {
            std::cout << std::endl << san << std::endl;
        } 

        if (game->activeColor() == human) {
            line = readline("\nEnter your move: ");
            if (line && *line) {
                usermove = line;
                add_history(line);
                free(line);
            } else {
                if (line != NULL) free(line);
                continue;
            }
            if (usermove == "quit") {
                game->printGreeting();
                break;
            }
            if (!game->domove(usermove.c_str())) {
                std::cout << "Invalid move. Please try again." << std::endl;
            } else {
                game->printPosition(-1, false);
                if (game->checkmated()) {
                    std::cout << "\nGame over.\n" << std::endl;     
                } else if (game->checked()) {
                    std::cout << "\n...\n" << std::endl;
                } else if (game->stalemated()) {
                    std::cout << "\nGame over.\n" << std::endl;     
                }
            } 
        } else {
            // std::cout << "Proximamente Stockfish empezará a jugar...\n" << std::endl;
            int length = game->length();
            char* fen = game->fen();
            ChessPosition position = game->getGame()->positions[game->getGame()->positions_count -1];
            char ucistr[256] = {'\0'};

            if (length > 1) {
                char* ucimove = to_uci(position.positionInfo.origin_coords);
                sprintf(ucistr, "position fen %s moves %s\ngo movetime %d\n", 
                    fen, ucimove, millisecs);
                safe_free(ucimove);
            } else {
                sprintf(ucistr, "position fen %s\ngo movetime %d\n", fen, millisecs);
            }
            safe_free(fen);
            fputs(ucistr, sf_stdin);
            fflush(sf_stdin);
            while(true) {
                buffer_ptr = fgets(buffer, 256, sf_stdout);
                if (strstr(buffer_ptr, "bestmove")) {
                    buffer_ptr = strtok(buffer_ptr, " ");
                    buffer_ptr = strtok(NULL, " ");
                    bool didMove = game->domove(buffer_ptr);
                    if (!didMove) {
                        std::cout << std::endl << "Stockfish sent an invalid move: " << buffer_ptr << std::endl;
                    }
                    break;
                }
            }
        }
    }
    fputs("quit\n", sf_stdin);
    fflush(sf_stdin);
    subprocess_join(&sf, NULL);
    subprocess_destroy(&sf);

    
    return game;
}

int main(int argc, char* argv[]) {
    using_history(); // Initialize history functionality
    read_history(".game_history.txt");
    // PartitaScacchi* game = test_partita(argc > 1 ? argv[1] : DEFAULT_FEN);
    PartitaScacchi* game = play_stockfish(argc > 1 ? argv[1] : DEFAULT_FEN);
    delete game;
    write_history(".game_history.txt");

    clear_history();          // Borra el historial en memoria
    rl_clear_history();       // Alias/complemento según versión
    rl_cleanup_after_signal(); // Limpia buffers de señales internos
    rl_free_line_state();     // Libera estructuras de estado de línea
    rl_deprep_terminal(); // Restaura la terminal y limpia buffers de I/O
    rl_clear_pending_input(); // Limpia cualquier entrada pendiente en el buffer

    return EXIT_SUCCESS;
}