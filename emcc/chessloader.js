import chessModuleCreator from "./chess.js";

const chessmodule = await chessModuleCreator();

const rawSafeFree = chessmodule.cwrap("safe_free", null, ["number"]);
const rawPosition2fen = chessmodule.cwrap("position2fen", "number", ["number"]);
const rawToPgn = chessmodule.cwrap("to_pgn", "number", ["number"]);
const rawGameLabel = chessmodule.cwrap("game_label", "number", ["number"]);
const rawGameMoves = chessmodule.cwrap("game_moves", "number", ["number"]);
const rawSprintPosition = chessmodule.cwrap("sprintPosition", "number", ["number"]);
const rawSprintPositionFlipped = chessmodule.cwrap("sprintPositionFlipped", "number", ["number"]);

function consumeCString(ptr) {
    if (!ptr) return "";
    const str = chessmodule.UTF8ToString(ptr);
    rawSafeFree(ptr);
    return str;
}

const chessModuleFunctions = {
    version: chessmodule.cwrap("version", "string", []),
    from_pgn: chessmodule.cwrap("from_pgn", "number", ["string"]),
    load_moves: chessmodule.cwrap("load_moves", "number", ["string"]),
    get_game_header: chessmodule.cwrap("get_game_header", "string", ["number", "string"]),
    set_game_header: chessmodule.cwrap("set_game_header", "number", ["number", "string", "string"]),
    position2fen: (posPtr) => consumeCString(rawPosition2fen(posPtr)),
    fen2position: chessmodule.cwrap("fen2position", "number", ["string"]),
    free_game: chessmodule.cwrap("free_game", null, ["number"]),
    safe_free: rawSafeFree,
    get_figurine: function(fig) {
        const orig_code = fig.charCodeAt(0);
        return chessmodule.ccall("get_figurine", "number", ["number"], [orig_code]);
    },
    get_square_color: function(sq) {
        const cp = chessmodule.ccall("get_square_color", "number", ["number"], [sq]);
        return String.fromCodePoint(cp);
    },
    san2sq: chessmodule.cwrap("san2sq", "number", ["string"]),
    sq2san: chessmodule.cwrap("sq2san", "string", ["number"]),
    init_game: chessmodule.cwrap("init_game", "number", ["string"]),
    is_san_syntax_valid: chessmodule.cwrap("is_san_syntax_valid", "number", ["string"]),
    to_pgn: (gamePtr) => consumeCString(rawToPgn(gamePtr)),
    move: chessmodule.cwrap("move", "number", ["number", "string"]),
    game_label: (gamePtr) => consumeCString(rawGameLabel(gamePtr)),
    game_moves: (gamePtr) => consumeCString(rawGameMoves(gamePtr)),
    check: chessmodule.cwrap("check", "number", ["number"]),
    checkmate: chessmodule.cwrap("checkmate", "number", ["number"]),
    stalemate: chessmodule.cwrap("stalemate", "number", ["number"]),
    threefold_repetition: chessmodule.cwrap("is_threefold_repetition", "number", ["number"]),
    fivefold_repetition: chessmodule.cwrap("is_fivefold_repetition", "number", ["number"]),
    fifty_moves_rule: chessmodule.cwrap("is_50_moves_rule", "number", ["number"]),
    seventyfive_moves_rule: chessmodule.cwrap("is_75_moves_rule", "number", ["number"]),
    lowmaterial: chessmodule.cwrap("lowmaterial", "number", ["number"]),
    can_be_draw: chessmodule.cwrap("can_be_draw", "number", ["number"]),
    is_draw: chessmodule.cwrap("is_draw", "number", ["number"]),
    is_defined: chessmodule.cwrap("is_defined", "number", ["number"]),
    resign: function(gamePtr, colour) {
        if (!colour || typeof colour !== "string") return;
        chessmodule.ccall("resign", null, ["number", "number"], [gamePtr, colour.charCodeAt(0)]);
    },
    forfeit_on_time: function(gamePtr, colour) {
        if (!colour || typeof colour !== "string") return;
        chessmodule.ccall("forfeit_on_time", null, ["number", "number"], [gamePtr, colour.charCodeAt(0)]);
    },
    resigned: function(gamePtr) {
        const code = chessmodule.ccall("resigned", "number", ["number"], [gamePtr]);
        return code ? String.fromCharCode(code) : "";
    },
    timedout: function(gamePtr) {
        const code = chessmodule.ccall("timedout", "number", ["number"], [gamePtr]);
        return code ? String.fromCharCode(code) : "";
    },
    game_position: chessmodule.cwrap("game_position", "number", ["number", "number"]),
    possibleMovesCount: chessmodule.cwrap("possibleMovesCount", "number", ["number"]),
    game_length: chessmodule.cwrap("game_length", "number", ["number"]),
    sprintPosition: (posPtr) => consumeCString(rawSprintPosition(posPtr)),
    sprintPositionFlipped: (posPtr) => consumeCString(rawSprintPositionFlipped(posPtr)),
    san_from_pos: chessmodule.cwrap("san_from_pos", "string", ["number"]),
    san_by_number: chessmodule.cwrap("san_by_number", "string", ["number", "number"]),
    san: chessmodule.cwrap("san", "string", ["number"]),
    activeColor_by_number: function(gamePtr, n = -1) {
        const code = chessmodule.ccall("activeColor_by_number", "number", ["number", "number"], [gamePtr, n]);
        return code ? String.fromCharCode(code) : "";
    },
    get_result_string: chessmodule.cwrap("get_result_string", "string", ["number"]),
    fromBinary: function(buffer) {
        const size = chessmodule._chess_game_size();
        const destPtr = chessmodule._malloc(size);
        const destView = new Uint8Array(chessmodule.HEAPU8.buffer, destPtr, size);
        destView.set(new Uint8Array(buffer));
        return ChessGame._fromPointer(destPtr);
    },
    position_by_number: function(game, n = -1) {
        const glength = chessModuleFunctions.game_length(game);
        if (n < 0 || n >= glength) n = glength - 1;
        return chessModuleFunctions.game_position(game, n);
    },
    fen_by_number: function(game, n = -1) {
        const pos = chessModuleFunctions.position_by_number(game, n);
        return chessModuleFunctions.position2fen(pos);
    }
};

class ChessGame {
    static results = ["*", "1-0", "0-1", "1/2-1/2"];

    static _fromPointer(ptr) {
        if (!ptr) return null;
        return new ChessGame(null, ptr);
    }

    static fromBinary(buffer) {
        return chessModuleFunctions.fromBinary(buffer);
    }

    static fromPgn(pgn) {
        return ChessGame._fromPointer(chessModuleFunctions.from_pgn(pgn));
    }

    static loadMoves(moves) {
        return ChessGame._fromPointer(chessModuleFunctions.load_moves(moves));
    }

    constructor(fen = null, existingPtr = 0) {
        this._fen_ = fen;
        this._xorval = 56;
        this._game = existingPtr || chessModuleFunctions.init_game(this._fen_);
        if (typeof dispatchEvent === "function" && typeof CustomEvent === "function") {
            const eventCreate = new CustomEvent("game_create", {
                detail: {
                    san: this.san,
                    fen: this.fen,
                    origin: this
                },
                bubbles: true,
                composed: true
            });
            dispatchEvent(eventCreate);
        }
    }

    free() {
        if (this._game) {
            chessModuleFunctions.free_game(this._game);
            this._game = 0;
        }
    }

    get xorval() {
        return this._xorval;
    }

    get length() {
        return this._game ? chessModuleFunctions.game_length(this._game) : 0;
    }

    get result() {
        return this._game ? chessModuleFunctions.get_result_string(this._game) : "*";
    }

    get draw() {
        return this._game ? !!chessModuleFunctions.is_draw(this._game) : false;
    }

    get canBeDraw() {
        return this._game ? !!chessModuleFunctions.can_be_draw(this._game) : false;
    }

    get defined() {
        return this._game ? !!chessModuleFunctions.is_defined(this._game) : false;
    }

    get activeColor() {
        return this.activeColorAt(-1);
    }

    get san() {
        return this.sanAt(-1);
    }

    get fen() {
        return this.fenAt(-1);
    }

    get pgn() {
        if (!this._game) return "";
        this._pgn_ = chessModuleFunctions.to_pgn(this._game);
        return this._pgn_;
    }

    get label() {
        if (!this._game) return "";
        this._label_ = chessModuleFunctions.game_label(this._game);
        return this._label_;
    }

    get check() {
        return this._game ? !!chessModuleFunctions.check(this._game) : false;
    }

    get checkmate() {
        return this._game ? !!chessModuleFunctions.checkmate(this._game) : false;
    }

    get stalemate() {
        return this._game ? !!chessModuleFunctions.stalemate(this._game) : false;
    }

    get threefoldRepetition() {
        return this._game ? !!chessModuleFunctions.threefold_repetition(this._game) : false;
    }

    get fivefoldRepetition() {
        return this._game ? !!chessModuleFunctions.fivefold_repetition(this._game) : false;
    }

    get fiftyMovesRule() {
        return this._game ? !!chessModuleFunctions.fifty_moves_rule(this._game) : false;
    }

    get seventyfiveMovesRule() {
        return this._game ? !!chessModuleFunctions.seventyfive_moves_rule(this._game) : false;
    }

    get lowMaterial() {
        return this._game ? !!chessModuleFunctions.lowmaterial(this._game) : false;
    }

    // Alias kept for backward compatibility
    get lowmaterial() {
        return this.lowMaterial;
    }

    get resigned() {
        return this._game ? chessModuleFunctions.resigned(this._game) : "";
    }

    get timedOut() {
        return this._game ? chessModuleFunctions.timedout(this._game) : "";
    }

    get eco() {
        return this._game ? classifyGame(this._game) : "";
    }

    flip() {
        this._xorval = this._xorval === 56 ? 7 : 56;
        this.showFigurines(0);
    }

    position(n = -1) {
        const len = this.length;
        if (n < 0 || n >= len) n = len - 1;
        return chessModuleFunctions.game_position(this._game, n);
    }

    // Aliases kept for backward compatibility
    game_position(n = -1) {
        return this.position(n);
    }

    game_length() {
        return this.length;
    }

    possibleMovesCount(n = -1) {
        return chessModuleFunctions.possibleMovesCount(this.position(n));
    }

    fenAt(n = -1) {
        return chessModuleFunctions.position2fen(this.position(n));
    }

    fen_by_number(n = -1) {
        return this.fenAt(n);
    }

    sanAt(n = -1) {
        return chessModuleFunctions.san_from_pos(this.position(n));
    }

    activeColorAt(n = -1) {
        return chessModuleFunctions.activeColor_by_number(this._game, n);
    }

    sprintPosition(n = -1) {
        return chessModuleFunctions.sprintPosition(this.position(n));
    }

    sprintPositionFlipped(n = -1) {
        return chessModuleFunctions.sprintPositionFlipped(this.position(n));
    }

    showPosition(n = -1) {
        const postr = this.xorval === 7 ? this.sprintPositionFlipped(n) : this.sprintPosition(n);
        console.log(postr);
    }

    figures(n = -1) {
        const pos = this.position(n);
        const pos4 = pos / 4;
        let str = "";
        for (let i = 0; i < 64; i += 1) {
            str += String.fromCharCode(this._module.HEAP32[pos4 + i]);
        }
        return str;
    }

    figurines(n = -1) {
        const figurestr = this.figures(n);
        const arr = new Array(64);
        for (let i = 0; i < 64; i++) {
            arr[i] = figurestr[i] === "0" ? 32 : chessModuleFunctions.get_figurine(figurestr[i]);
        }
        return arr.map((code) => (code === 32 ? " " : String.fromCodePoint(code)));
    }

    showFigurines(n = -1) {
        if (typeof document === "undefined") return;
        const figurines = this.figurines(n);
        const squares = document.querySelectorAll(".square");
        if (squares.length !== 64) return;
        for (let i = 0; i < 64; i++) {
            squares[i ^ this.xorval].textContent = figurines[i];
        }
    }

    setSquare(sq, figure) {
        const pos = this.position(-1);
        chessmodule.ccall("setSquare", null, ["number", "number", "number"], [pos, sq, figure.charCodeAt(0)]);
        const fen = chessModuleFunctions.position2fen(pos);
        if (typeof document !== "undefined") {
            const target = document.querySelector('span[class="teal"]');
            if (target) target.textContent = fen;
        }
        this.showFigurines();
        if (typeof dispatchEvent === "function" && typeof CustomEvent === "function") {
            const eventReset = new CustomEvent("square_reset", {
                detail: {
                    san: this.san,
                    fen: this.fen,
                    result: this.result,
                    origin: this
                },
                bubbles: true,
                composed: true
            });
            dispatchEvent(eventReset);
        }
    }

    move(san) {
        const result = !!chessModuleFunctions.move(this._game, san);
        if (result) {
            this.showPosition(this.length - 1);
            if (this.checkmate) {
                console.log(`${this.san}  Checkmate!`);
            } else if (this.check) {
                console.log(`${this.san}  Check!`);
            } else if (this.draw) {
                console.log(`${this.san}  Draw!`);
            } else {
                console.log(this.san);
            }
            if (typeof dispatchEvent === "function" && typeof CustomEvent === "function") {
                const eventMove = new CustomEvent("game_move", {
                    detail: {
                        san: this.san,
                        fen: this.fen,
                        result: this.result,
                        origin: this
                    },
                    bubbles: true,
                    composed: true
                });
                dispatchEvent(eventMove);
            }
        }
        return result;
    }

    resign(colour) {
        if (this._game) chessModuleFunctions.resign(this._game, colour);
    }

    forfeitOnTime(colour) {
        if (this._game) chessModuleFunctions.forfeit_on_time(this._game, colour);
    }

    getHeader(label) {
        return this._game ? chessModuleFunctions.get_game_header(this._game, label) : "";
    }

    setHeader(label, value) {
        return this._game ? !!chessModuleFunctions.set_game_header(this._game, label, value) : false;
    }

    boardView(n = -1) {
        const pos = this.position(n);
        return new Int32Array(chessmodule.HEAP32.buffer, pos, 69);
    }
}

const ecodata = await fetch("./eco.json");
const ecocodes = await ecodata.json();

const ecocodes_sorted_by_mc_desc = ecocodes.toSorted((a, b) => b.move_count - a.move_count);
const move_counts_set = new Set();
for (const ecocode of ecocodes) move_counts_set.add(ecocode.move_count);
let move_counts = Array.from(move_counts_set);
move_counts.sort((n1, n2) => n2 - n1);

const classifyGame = (game) => {
    const gamePtr = game instanceof ChessGame ? game._game : game;
    if (!gamePtr) return "";
    const maxseq = move_counts[0];
    const gamelen = chessModuleFunctions.game_length(gamePtr) - 1;
    let startlen = Math.min(maxseq, gamelen);
    while (startlen > 0) {
        while (startlen > 0 && !move_counts.includes(startlen)) startlen -= 1;
        if (startlen <= 0) break;
        const fen = chessModuleFunctions.fen_by_number(gamePtr, startlen);
        const candidates = ecocodes.filter((eco) => eco.move_count === startlen);
        for (const cand of candidates) {
            if (fen === cand.fen) return cand.eco;
        }
        startlen -= 1;
    }
    return "";
};

ChessGame._module = chessmodule;
ChessGame.prototype._module = chessmodule;

export {
    ChessGame,
    chessModuleFunctions,
    ecocodes,
    ecocodes_sorted_by_mc_desc,
    move_counts,
    classifyGame
};
