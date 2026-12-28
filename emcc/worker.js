import chessModuleCreator from "./chess.js";

let chessmodule;
let from_pgn_file, game_label
let from_binary_ptr, to_binary_ptr, get_binary_size, get_binary_data, free_binary;
let chess_game_size /* from_pgn, game_label_from_pgn, from_pgn_file_to_pgn */;
let partidasGuardadas = new Map(); // Mapa para recuperar el puntero por ID

const init = async () => {
    chessmodule = await chessModuleCreator();
    from_pgn_file = chessmodule.cwrap("from_pgn_file", "number", ["string"]);
    // from_pgn_file_to_pgn = chessmodule.cwrap("from_pgn_file_to_pgn", "string", ["string"]);
    // from_pgn = chessmodule.cwrap("from_pgn", "number", ["string"]);
    game_label = chessmodule.cwrap("game_label", "string", ["number"]);
    // game_label_from_pgn = chessmodule.cwrap("game_label_from_pgn", "string", ["string"]);
    chess_game_size = chessmodule.cwrap("chess_game_size", "number");
    from_binary_ptr = chessmodule.cwrap("from_binary_ptr", "number", ["number"]);
    to_binary_ptr = chessmodule.cwrap("to_binary_ptr", "number", ["number"]);
    get_binary_size = chessmodule.cwrap("get_binary_size", "number", ["number"]);
    get_binary_data = chessmodule.cwrap("get_binary_data", "number", ["number"]);
    free_binary = chessmodule.cwrap("free_binary", null, ["number"]);
};

const initPromise = init();

self.onmessage = async (e) => {
    await initPromise;
    const msg = e.data;

    // Caso A: Cargar un archivo PGN completo
    if (msg.type === 'LOAD_FILE') {
        partidasGuardadas.clear();
        const response = await fetch(msg.url);
        const textData = await response.text();
        chessmodule.FS.writeFile(msg.filename, textData);

        // let pgnPtr = from_pgn_file_to_pgn(msg.filename);
        let gamePtr;
        await new Promise(r => setTimeout(() => {
            gamePtr = from_pgn_file(msg.filename);
            r(gamePtr)
        }, 10));
        let idPartida = 0;

        // while (pgnPtr.length !== 0) {
        while (!!gamePtr) {
            // const label = game_label_from_pgn(pgnPtr);
            const label = game_label(gamePtr);
            
            // Guardamos el puntero en el mapa interno del worker
            const binPtr = to_binary_ptr(gamePtr);
            partidasGuardadas.set(idPartida, binPtr);

            // Enviamos solo el label y el ID al Main (muy ligero)
            self.postMessage({
                type: 'GAME_HEADER',
                label: label,
                id: idPartida
            });

            idPartida++;
            await new Promise(r => setTimeout(r, 0));
            // pgnPtr = from_pgn_file_to_pgn(null);
            gamePtr = from_pgn_file(null);
        }
    } 

    // Caso B: El usuario seleccionó una partida (pedir el binario)
    else if (msg.type === 'GET_BINARY_GAME') {
        console.log(`Worker received request for game ID: ${msg.id}`);
        const ptr = partidasGuardadas.get(msg.id);
        if (!ptr) {
            console.log(`Game ${msg.id} not found. :-((`);
        }
        if (ptr) {
            // const size = chess_game_size();
            const size = get_binary_size(ptr);
            // 1. Crear vista del HEAP, 2. Clonar a un Buffer independiente
            // const game = from_pgn(ptr);
            const game = from_binary_ptr(ptr);
            console.log(`Game pointer: ${game_label(game)}, size: ${size}`);
            const bufferOriginal = new Uint8Array(chessmodule.HEAPU8.buffer, game, size);
            const bufferParaEnviar = new Uint8Array(bufferOriginal).buffer;

            // Enviar como transferible (zero-copy)
            self.postMessage({
                type: 'FULL_GAME_BINARY',
                id: msg.id,
                buffer: bufferParaEnviar
            }, [bufferParaEnviar]);
        }
    }
};
