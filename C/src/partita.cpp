#include "partita.hpp"

void PartitaScacchi::printGreeting() {
    std::cout << std::endl << "Bye, chess gamer! This is CPP Chess version "
        << version() << std::endl << std::endl;
}

PartitaScacchi::~PartitaScacchi() {
    if (_game) {
        free_game(_game);
        _game = nullptr;
    }
}

void PartitaScacchi::printPosition(int n, bool with_fen) {
    if (!_game) return;
    typedef void(*printFunc)(ChessGame*, int);
    if (n < 0 || n > (_game->positions_count - 1)) n = _game->positions_count - 1;
    printFunc pF = _flipped ? printGamePositionFlipped : printGamePosition;
    ChessPosition* p = &_game->positions[n];
    PositionInfo pi = p->positionInfo;
    pF(_game, n);
    if (with_fen) {
        std::string fenstr = fenAt(n);
        std::cout << std::endl << pi.origin_san << "  FEN: " << fenstr << std::endl << std::endl;
    }
}
