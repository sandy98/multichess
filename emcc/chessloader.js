import chessModuleCreator from "./chess.js";

const chessmodule = await chessModuleCreator();

const chessModuleFunctions = {
    classify_game: chessmodule.cwrap("classify_game", "string", ["number"]),
    from_pgn: chessmodule.cwrap("from_pgn", "number", ["string"]),
    get_game_header: chessmodule.cwrap("get_game_header", "string", ["number", "string"]),
    set_game_header: chessmodule.cwrap("set_game_header", "number", ["number", "string", "string"]),
    position2fen: chessmodule.cwrap("position2fen", "string", ["number"]),
    fen2position: chessmodule.cwrap("fen2position", "number", ["string"]),
    free_game: chessmodule.cwrap("free_game", null, ["number"]),
    safe_free: chessmodule.cwrap("safe_free", null, ["number"]),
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
    to_pgn: chessmodule.cwrap("to_pgn", "string", ["number"]),
    move: chessmodule.cwrap("move", "number", ["number", "string"]),
    game_label: chessmodule.cwrap("game_label", "string", ["number"]),
    check: chessmodule.cwrap("check", "number", ["number"]),
    checkmate: chessmodule.cwrap("checkmate", "number", ["number"]),
    stalemate: chessmodule.cwrap("stalemate", "number", ["number"]),
    fivefold_repetition: chessmodule.cwrap("is_fivefold_repetition", "number", ["number"]),
    seventyfive_moves_rule: chessmodule.cwrap("is_75_moves_rule", "number", ["number"]),
    lowmaterial: chessmodule.cwrap("lowmaterial", "number", ["number"]),
    is_draw: chessmodule.cwrap("is_draw", "number", ["number"]),
    game_position: chessmodule.cwrap("game_position", "number", ["number", "number"]),
    possibleMovesCount: chessmodule.cwrap("possibleMovesCount", "number", ["number"]),
    game_length: chessmodule.cwrap("game_length", "number", ["number"]),
    sprintPosition: chessmodule.cwrap("sprintPosition", "string", ["number"]),
    sprintPositionFlipped: chessmodule.cwrap("sprintPositionFlipped", "string", ["number"]),
    san_from_pos: chessmodule.cwrap("san_from_pos", "string", ["number"]),
    san: chessmodule.cwrap("san", "string", ["number", "number"]),
    get_result_string: chessmodule.cwrap("get_result_string", "string", ["number"]),
    load_moves: chessmodule.cwrap("load_moves", "number", ["string"]),
    fromBinary: function(buffer) {
        const size = chessmodule._chess_game_size();
        const destPtr = chessmodule._malloc(size); // Reservamos espacio en el heap del Main
        
        // Inyectamos los bytes recibidos del Worker
        const destView = new Uint8Array(chessmodule.HEAPU8.buffer, destPtr, size);
        destView.set(new Uint8Array(buffer));
        
        // Ahora creamos el objeto JS que envuelve este puntero
        const game = new ChessGame();
        game._game = destPtr;
        return game;
    },
    position_by_number: function(game, n = - 1) {
        const glength = chessmodule.ccall("game_length", "number", ["number"],[game]); 
        if (n >= glength) n = glength - 1;
        if (n === -1) n = glength - 1;
        return chessmodule.ccall("game_position", "number", ["number", "number"], [game, n]);
    },
    fen_by_number: function(game, n = -1) {
        const glength = chessmodule.ccall("game_length", "number", ["number"],[game]); 
        if (n >= glength) n = glength - 1;
        if (n === -1) n = glength - 1;
        const pos = chessmodule.ccall("game_position", "number", ["number", "number"], [game, n]);
        return chessmodule.ccall("position2fen", "string", ["number"], [pos]);
    }
}

class ChessGame {
// Dentro de tu clase ChessGame en el Main
    static fromBinary(buffer) {
        return chessModuleFunctions.fromBinary(buffer);
    }

    static results = ["*", "1-0", "0-1", "1/2-1/2"]

    constructor(fen=null) {
        this._fen_ = fen;
        this._xorval = 56;
        const that = this;
        that._game = chessModuleFunctions.init_game(that._fen_);
        const eventCreate = new CustomEvent('game_create', 
            {detail: {san: that.san, 
                        fen: that.fen,
                        origin: that,
                        // position: that.game_position()
                }, 
                bubbles: true, 
                composed: true
            }
        );
        dispatchEvent(eventCreate);
    }

    get xorval() {
        return this._xorval;
    }

    flip() {
        this._xorval = this._xorval == 56 ? 7 : 56;
        this.showFigurines(0);
    }
}


Object.defineProperty(ChessGame.prototype, 'result', {
    get: function() {
        return this._game ? 
        chessModuleFunctions.get_result_string(this._game) : "*";
    }
});
Object.defineProperty(ChessGame.prototype, 'draw', {
    get: function() {
        return !!chessModuleFunctions.is_draw(this._game);
    }
});
Object.defineProperty(ChessGame.prototype, 'activeColor', {
    get: function() {
        const pos = this.game_position(this.game_length() - 1);
        return String.fromCharCode(chessmodule.HEAP32[(pos/4) + 64]);
    }
});
Object.defineProperty(ChessGame.prototype, 'san', {
    get: function() {
        const pos = this.game_position(this.game_length() - 1);
        return chessModuleFunctions.san(pos);
    }
});
Object.defineProperty(ChessGame.prototype, 'fen', {
    get: function() {
        const pos = this.game_position(this.game_length() - 1);
        return chessModuleFunctions.position2fen(pos);
    }
});
Object.defineProperty(ChessGame.prototype, 'defined', {
    get: function() {
        return this._game ? 
        !!chessmodule.ccall("is_defined", "number", ["number"], [this._game]) : false;
    }
});
Object.defineProperty(ChessGame.prototype, 'pgn', {
    get: function() {
        let pgn = chessModuleFunctions.to_pgn(this._game);
        this._pgn_ = pgn;
        chessModuleFunctions.safe_free(pgn);
        return this._pgn_;
    }
});
Object.defineProperty(ChessGame.prototype, 'label', {
    get: function() {
        let label = chessModuleFunctions.game_label(this._game);
        this._label_ = label;
        chessModuleFunctions.safe_free(label);
        return this._label_;
    }
}); 
Object.defineProperty(ChessGame.prototype, 'check', {
    get: function() {
        return !!chessModuleFunctions.check(this._game);
    }
});
Object.defineProperty(ChessGame.prototype, 'checkmate', {
    get: function() {
        return !!chessModuleFunctions.checkmate(this._game);
    }
});
Object.defineProperty(ChessGame.prototype, 'stalemate', {
    get: function() {
        return !!chessModuleFunctions.stalemate(this._game);
    }
});
Object.defineProperty(ChessGame.prototype, 'fivefoldRepetition', {
    get: function() {
        return !!chessModuleFunctions.fivefold_repetition(this._game);
    }
});
Object.defineProperty(ChessGame.prototype, 'seventyfiveMovesRule', {
    get: function() {
        return !!chessModuleFunctions.seventyfive_moves_rule(this._game);
    }
});
Object.defineProperty(ChessGame.prototype, 'lowmaterial', {
    get: function() {
        return !!chessModuleFunctions.lowmaterial(this._game);
    }
});

ChessGame.prototype.game_position = function(n = -1) {
    if ((n > (this.game_length() - 1)) || n < 0) n = this.game_length() - 1;
    return chessModuleFunctions.game_position(this._game, n);
}
ChessGame.prototype.possibleMovesCount = function(n = -1) {
    return chessModuleFunctions.possibleMovesCount(this.game_position(n));
}        
ChessGame.prototype.game_length = function() {
    return chessModuleFunctions.game_length(this._game);
}
ChessGame.prototype.sprintPosition = function(n) {
    return chessModuleFunctions.sprintPosition(this.game_position(n))
}
ChessGame.prototype.sprintPositionFlipped = function(n) {
    return chessModuleFunctions.sprintPositionFlipped(this.game_position(n))
}
ChessGame.prototype.showPosition = function(n) {
    let postr = this.xorval == 7 ? this.sprintPositionFlipped(n) : this.sprintPosition(n);
    console.log(postr);
    chessModuleFunctions.safe_free(postr);
}
ChessGame.prototype.figures = function(n = -1) {
    if ((n > (this.game_length() - 1)) || n < 0) n = this.game_length() - 1;
    const pos = this.game_position(n);
    const pos4 = pos / 4;
    let str = "";
    for (n = 0; n < 64; n += 1) {
        str += String.fromCharCode(this._module.HEAP32[pos4 + n]);
    }
    return str;
}    
ChessGame.prototype.figurines = function(n = -1) {
    const figurestr = this.figures(n);
    const arr = new Array(64);
    for (n = 0; n < 64; n++) {
        arr[n] = figurestr[n] === '0' ? 32 : chessModuleFunctions.get_figurine(figurestr[n]);
    }
    return arr.map((code) => code == 32 ? ' ' : String.fromCodePoint(code));
}  
ChessGame.prototype.showFigurines = function(n = -1) {
    const figurines = this.figurines(n);
    const squares = document.querySelectorAll('.square');
    if (squares.length != 64) return;
    for (n = 0; n < 64; n++) {
        squares[n ^ this.xorval].textContent = figurines[n];
    }
}  
ChessGame.prototype.setSquare = function(sq, figure) {
    const position = this.game_position(this.game_length() - 1);
    chessmodule.ccall("setSquare", null, ["number", "number", "number"], [position, sq, figure.charCodeAt(0)]);
    const fen = chessModuleFunctions.position2fen(position);
    const target = document.querySelector('span[class="teal"]');
    if (target) target.textContent = fen;
    chessModuleFunctions.safe_free(fen);
    this.showFigurines(); 
    const eventReset = new CustomEvent('square_reset', 
        {detail: {san: this.san, 
                    fen: this.fen,
                    result: this.result,
                    origin: this,
                    // position: this.game_position()
            }, 
            bubbles: true, 
            composed: true
        }
    );
    dispatchEvent(eventReset);
}
ChessGame.prototype.move = function(san) {
    const result = chessModuleFunctions.move(this._game, san);
    if (result) {
        this.showPosition(this.game_length() - 1);
        if (this.checkmate) {
            console.log(`${this.san}  Checkmate!`);
        } else if (this.check) {
            console.log(`${this.san}  Check!`);
        } else if (this.draw) {
            console.log(`${this.san}  Draw!`);
        } else {
            console.log(this.san);
        }
        const eventMove = new CustomEvent('game_move', 
            {detail: {san: this.san, 
                        fen: this.fen,
                        result: this.result,
                        // position: this.game_position(),
                        origin: this
                }, 
                bubbles: true, 
                composed: true
            }
        );
        dispatchEvent(eventMove);
    }
    return result;
}
ChessGame.prototype.getHeader = function(label) {
    return chessModuleFunctions.get_game_header(this._game, label);
}
ChessGame.prototype.setHeader = function(label, value) {
    return chessModuleFunctions.set_game_header(this._game, label, value);
}
ChessGame.prototype.boardView = function(n = -1) {
    if (n >= this.game_length()) n = this.game_length() - 1;
    const pos = n === -1 ? this.game_position(this.game_length() - 1) : this.game_position(n);
    return new Int32Array(chessmodule.HEAP32.buffer, pos, 69);
}
ChessGame.prototype.fen_by_number = function(n = -1) {
    if (n >= this.game_length()) n = this.game_length() - 1;
    const pos = n === -1 ? this.game_position(this.game_length() - 1) : this.game_position(n);
    return chessModuleFunctions.position2fen(pos);
}

const ecodata = await fetch("./eco.json");
const ecocodes = await ecodata.json();

const ecocodes_sorted_by_mc_desc = ecocodes.toSorted((a, b) => b.move_count - a.move_count);
const move_counts_set = new Set();
for (const ecocode of ecocodes) move_counts_set.add(ecocode.move_count); 
let move_counts = Array.from(move_counts_set);
move_counts.sort((n1, n2) => n2 - n1);

const classifyGame = game => {
    const maxseq = move_counts[0];
    const gamelen = chessModuleFunctions.game_length(game) - 1;
    let startlen = Math.min(maxseq, gamelen);
    // console.log(`Longest sequence: ${maxseq} - Game length: ${gamelen} - Start at: ${startlen}`);
    while (startlen > 0) {
        while (!move_counts.includes(startlen)) startlen -= 1;
        let candidates = ecocodes.filter(eco => eco.move_count == startlen);
        for (let cand of candidates) {
            let fen = chessModuleFunctions.fen_by_number(game, startlen);
            const isthis = fen === cand.fen;
            chessModuleFunctions.safe_free(fen);
            if (isthis) return cand.eco;
        }
        startlen -= 1;
    }
    return '';
}

// const classifyGame = chessModuleFunctions.classify_game;

ChessGame._module = chessmodule;
ChessGame.prototype._module = chessmodule;

export { ChessGame, chessModuleFunctions, ecocodes, 
    ecocodes_sorted_by_mc_desc, move_counts, classifyGame }