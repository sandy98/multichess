#include <iostream>
#include <string>
#include <readline/readline.h>
#include <readline/history.h>

#include "subprocess.h"
#include "position.h"
#include "moves.h"
#include "game.h"

typedef struct subprocess_s SubProcess;

class PartitaScacchi {
private:
    ChessGame* _game;
    const char* _possibleResults[4] = {"*", "1/2-1/2", "1-0", "0-1"};
    bool _flipped;
public:
    PartitaScacchi(): _game(init_game(DEFAULT_FEN)), _flipped(false) {}
    PartitaScacchi(const char* fen): _game(init_game(fen)), _flipped(false) {}
    ~PartitaScacchi();
    void printGreeting();
    void printPosition(int n = -1, bool with_fen = true);
    inline void flip() { _flipped = !_flipped; }
    inline bool getFlipped() { return _flipped; }
    inline void setFlipped(bool flipped = true) { _flipped = flipped;}
    inline bool domove(const char* san) {
        return move(_game, san);
    }
    inline bool checked() {
        return check(_game);
    }
    inline bool checkmated() {
        return checkmate(_game);
    }
    inline bool stalemated() {
        return stalemate(_game);
    }
    inline int length() {
        return _game->positions_count;
    }
    inline const char activeColor(int n) {
        if (n < 0 || n >= _game->positions_count) return activeColor();
        return _game->positions[n].activeColor;
    }
    inline const char activeColor() {
        return _game->positions[_game->positions_count - 1].activeColor;
    }
    inline const char* result() {
        if (checkmated()) {
            return _game->positions[_game->positions_count - 1].activeColor == 'w' ? _possibleResults[3] : _possibleResults[2];
        } else if (stalemated()) {
            return _possibleResults[1];
        } else {
            return _possibleResults[0];
        }
    }
    inline ChessPosition* position() {
        return position(length() - 1);
    }
    inline ChessPosition* position(int n) {
        return &_game->positions[n];
    }
    inline void setGameHeader(const char* header, const char* value) {
        set_game_header(_game, header, value);
    }
    inline const char* getGameHeader(const char* header) {
        return get_game_header(_game, header);
    }
    inline const char* san(int n = -1) {
        if (n < 0 || n >= _game->positions_count) n = _game->positions_count - 1;
        return _game->positions[n].positionInfo.origin_san;
    }
    inline char* fen(int n = -1) {
        if (n < 0 || n >= _game->positions_count) n = _game->positions_count - 1;
        return position2fen(&_game->positions[n]);
    }
    inline ChessGame* getGame() {
        return _game;
    }
};

PartitaScacchi* test_partita();

PartitaScacchi* test_partita(const char* fen);

int main(int argc, char* argv[]);

