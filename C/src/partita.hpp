#ifndef __PARTITA_HPP__
#define __PARTITA_HPP__

#include <iostream>
#include <string>
#include <readline/readline.h>
#include <readline/history.h>

#include "subprocess.h"
#include "position.h"
#include "moves.h"
#include "game.h"
#include "pgn.h"
#include "eco.h"

typedef struct subprocess_s SubProcess;

class PartitaScacchi {
private:
    ChessGame* _game;
    bool _flipped;

    explicit PartitaScacchi(ChessGame* existing) : _game(existing), _flipped(false) {}

    inline int normalizeIndex(int n) const {
        if (!_game || _game->positions_count <= 0) return 0;
        if (n < 0 || n >= _game->positions_count) return _game->positions_count - 1;
        return n;
    }

    static inline std::string consumeCString(char* ptr) {
        if (!ptr) return "";
        std::string s(ptr);
        safe_free(ptr);
        return s;
    }

public:
    PartitaScacchi() : _game(init_game(DEFAULT_FEN)), _flipped(false) {}
    explicit PartitaScacchi(const char* fen) : _game(init_game(fen)), _flipped(false) {}
    ~PartitaScacchi();

    PartitaScacchi(const PartitaScacchi&) = delete;
    PartitaScacchi& operator=(const PartitaScacchi&) = delete;

    static PartitaScacchi* fromPgn(const char* pgn) {
        ChessGame* g = from_pgn(pgn);
        return g ? new PartitaScacchi(g) : nullptr;
    }

    static PartitaScacchi* loadMoves(const char* moves) {
        ChessGame* g = load_moves(moves);
        return g ? new PartitaScacchi(g) : nullptr;
    }

    void printGreeting();
    void printPosition(int n = -1, bool with_fen = true);

    inline void flip() { _flipped = !_flipped; }
    inline bool getFlipped() const { return _flipped; }
    inline void setFlipped(bool flipped = true) { _flipped = flipped; }

    inline bool move(const char* san) {
        return _game ? ::move(_game, san) : false;
    }
    inline bool domove(const char* san) {
        return move(san);
    }

    inline void resign(char colour) {
        if (_game) ::resign(_game, colour);
    }
    inline void forfeitOnTime(char colour) {
        if (_game) ::forfeit_on_time(_game, colour);
    }

    inline bool check() const { return _game ? ::check(_game) : false; }
    inline bool checked() const { return check(); }
    inline bool checkmate() const { return _game ? ::checkmate(_game) : false; }
    inline bool checkmated() const { return checkmate(); }
    inline bool stalemate() const { return _game ? ::stalemate(_game) : false; }
    inline bool stalemated() const { return stalemate(); }
    inline bool draw() const { return _game ? ::is_draw(_game) : false; }
    inline bool canBeDraw() const { return _game ? ::can_be_draw(_game) : false; }
    inline bool defined() const { return _game ? ::is_defined(_game) : false; }
    inline bool threefoldRepetition() const { return _game ? ::is_threefold_repetition(_game) : false; }
    inline bool fivefoldRepetition() const { return _game ? ::is_fivefold_repetition(_game) : false; }
    inline bool fiftyMovesRule() const { return _game ? ::is_50_moves_rule(_game) : false; }
    inline bool seventyfiveMovesRule() const { return _game ? ::is_75_moves_rule(_game) : false; }
    inline bool lowMaterial() const { return _game ? ::lowmaterial(_game) : false; }
    inline char resigned() const { return _game ? ::resigned(_game) : '\0'; }
    inline char timedOut() const { return _game ? ::timedout(_game) : '\0'; }

    inline int length() const {
        return _game ? _game->positions_count : 0;
    }

    inline char activeColorAt(int n = -1) const {
        return _game ? ::activeColor_by_number(_game, normalizeIndex(n)) : '\0';
    }
    inline char activeColor(int n) const {
        return activeColorAt(n);
    }
    inline char activeColor() const {
        return activeColorAt(-1);
    }

    inline const char* result() const {
        return _game ? ::get_result_string(_game) : "*";
    }

    inline ChessPosition* position(int n = -1) {
        return _game ? &_game->positions[normalizeIndex(n)] : nullptr;
    }

    inline int possibleMovesCount(int n = -1) {
        ChessPosition* pos = position(n);
        return pos ? ::possibleMovesCount(pos) : 0;
    }

    inline bool setHeader(const char* header, const char* value) {
        return _game ? ::set_game_header(_game, header, value) : false;
    }
    inline const char* getHeader(const char* header) const {
        return _game ? ::get_game_header(_game, header) : "";
    }
    inline void setGameHeader(const char* header, const char* value) {
        setHeader(header, value);
    }
    inline const char* getGameHeader(const char* header) const {
        return getHeader(header);
    }

    inline const char* sanAt(int n = -1) const {
        return _game ? ::san_by_number(_game, normalizeIndex(n)) : "";
    }
    inline const char* san(int n = -1) const {
        return sanAt(n);
    }

    // Legacy caller-owned C string; prefer fenAt() for automatic cleanup
    inline char* fen(int n = -1) const {
        return _game ? ::position2fen(&_game->positions[normalizeIndex(n)]) : nullptr;
    }
    inline std::string fenAt(int n = -1) const {
        return _game ? consumeCString(::fen_by_number(_game, normalizeIndex(n))) : "";
    }

    inline std::string pgn() const {
        return _game ? consumeCString(::to_pgn(_game)) : "";
    }
    inline std::string label() const {
        return _game ? consumeCString(::game_label(_game)) : "";
    }
    inline std::string sprintPosition(int n = -1) {
        ChessPosition* pos = position(n);
        if (!pos) return "";
        return consumeCString(_flipped ? ::sprintPositionFlipped(pos) : ::sprintPosition(pos));
    }

    inline const char* eco() const {
        if (!_game) return "";
        const char* code = ::classify_game(_game);
        return code ? code : "";
    }

    inline ChessGame* getGame() {
        return _game;
    }
};

PartitaScacchi* test_partita();

PartitaScacchi* test_partita(const char* fen);

int main(int argc, char* argv[]);

#endif
