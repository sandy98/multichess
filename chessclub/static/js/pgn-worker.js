import chessModuleCreator from "./chess.js";

let chessmodule;
let from_pgn_file, game_label;
let from_binary_ptr, to_binary_ptr, get_binary_size, free_binary;
let savedGames = new Map();
let loadGeneration = 0;

const init = async () => {
    chessmodule = await chessModuleCreator();
    from_pgn_file = chessmodule.cwrap("from_pgn_file", "number", ["string"]);
    game_label = chessmodule.cwrap("game_label", "number", ["number"]);
    from_binary_ptr = chessmodule.cwrap("from_binary_ptr", "number", ["number"]);
    to_binary_ptr = chessmodule.cwrap("to_binary_ptr", "number", ["number"]);
    get_binary_size = chessmodule.cwrap("get_binary_size", "number", ["number"]);
    free_binary = chessmodule.cwrap("free_binary", null, ["number"]);
};

const initPromise = init();

const clearSavedGames = () => {
    for (const binPtr of savedGames.values()) {
        if (binPtr) free_binary(binPtr);
    }
    savedGames.clear();
};

self.onmessage = async (e) => {
    await initPromise;
    const msg = e.data;

    if (msg.type === "LOAD_FILE") {
        const myGen = ++loadGeneration;
        clearSavedGames();

        const response = await fetch(msg.url, { credentials: "same-origin" });
        const textData = await response.text();
        if (myGen !== loadGeneration) return;

        chessmodule.FS.writeFile(msg.filename, textData);

        let gamePtr = from_pgn_file(msg.filename);
        let id = 0;

        while (gamePtr) {
            if (myGen !== loadGeneration) {
                chessmodule._free_game(gamePtr);
                return;
            }

            const labelPtr = game_label(gamePtr);
            const label = labelPtr ? chessmodule.UTF8ToString(labelPtr) : `Game ${id + 1}`;
            if (labelPtr) chessmodule._safe_free(labelPtr);

            const binPtr = to_binary_ptr(gamePtr);
            chessmodule._free_game(gamePtr);
            savedGames.set(id, binPtr);

            self.postMessage({
                type: "GAME_HEADER",
                label,
                id,
                gen: myGen,
            });

            id++;
            if (id % 15 === 0) {
                await new Promise((r) => setTimeout(r, 0));
            }
            gamePtr = from_pgn_file(null);
        }

        if (myGen === loadGeneration) {
            self.postMessage({ type: "LOAD_DONE", count: id, gen: myGen });
        }
    } else if (msg.type === "GET_BINARY_GAME") {
        const binPtr = savedGames.get(msg.id);
        if (!binPtr) return;

        const size = get_binary_size(binPtr);
        const gamePtr = from_binary_ptr(binPtr);
        const view = new Uint8Array(chessmodule.HEAPU8.buffer, gamePtr, size);
        const buffer = new Uint8Array(view).buffer;
        chessmodule._free_game(gamePtr);

        self.postMessage(
            {
                type: "FULL_GAME_BINARY",
                id: msg.id,
                buffer,
            },
            [buffer]
        );
    }
};
