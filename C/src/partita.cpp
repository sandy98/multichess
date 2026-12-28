#include "partita.hpp"

void PartitaScacchi::printGreeting() {
    std::cout << std::endl << "Bye, chess gamer! This is CPP Chess version " 
        << version() << std::endl << std::endl;
}

PartitaScacchi::~PartitaScacchi() {
    if (_game) {
        free_game(_game);
    }
}

void PartitaScacchi::printPosition(int n, bool with_fen) {
    typedef void(*printFunc)(ChessGame*, int);
    if (n < 0 || n > (_game->positions_count - 1)) n = _game->positions_count - 1;
    printFunc pF = _flipped ? printGamePositionFlipped : printGamePosition;
    ChessPosition* p = &_game->positions[n];
    PositionInfo pi = p->positionInfo;
    // printGamePosition(_game, _game->positions_count - 1);
    pF(_game, _game->positions_count - 1);
    if (with_fen) {
        char* fen = position2fen(p);
        std::cout << std::endl << pi.origin_san << "  FEN: " << fen << std::endl << std::endl;
        safe_free(fen);
    }
    // if (checkmated()) {
    //     std::cout << std:: endl << "   Checkmate! " << result() 
    //     << std::endl << std::endl;     
    // } else if (checked()) {
    //     std::cout << std:: endl << "   Check! " << result() 
    //     << std::endl << std::endl;     
    // } else if (stalemated()) {
    //     std::cout << std:: endl << "   Stalemate! " << result() 
    //     << std::endl << std::endl;     
    // }
}

