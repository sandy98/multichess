/**
 * Stockfish UCI Web Worker client — mirrors the UCI protocol flow in C/src/main.cpp:
 *   1. uci -> wait for uciok
 *   2. isready -> wait for readyok
 *   3. position fen <fen> + go movetime <ms> -> wait for bestmove <uci>
 */
export class StockfishClient {
    constructor(workerUrl = '/js/stockfish.js') {
        this._workerUrl = workerUrl;
        this._worker = null;
        this._ready = false;
        this._readyPromise = null;
        this._requestId = 0;
        this._pending = null;
    }

    init() {
        if (this._readyPromise) return this._readyPromise;

        this._readyPromise = new Promise((resolve, reject) => {
            try {
                this._worker = new Worker(this._workerUrl);
            } catch (err) {
                reject(err);
                return;
            }

            let uciOk = false;

            this._worker.onerror = (err) => {
                if (!this._ready) reject(err);
                if (this._pending) {
                    const { reject: rej } = this._pending;
                    this._pending = null;
                    rej(err);
                }
            };

            this._worker.onmessage = (ev) => {
                const line = typeof ev.data === 'string' ? ev.data.trim() : '';
                if (!line) return;

                if (!uciOk && line === 'uciok') {
                    uciOk = true;
                    this._worker.postMessage('isready');
                    return;
                }

                if (!this._ready && line === 'readyok') {
                    this._ready = true;
                    resolve();
                    return;
                }

                if (line.startsWith('info ') && line.includes(' score ')) {
                    const m = line.match(/\bscore\s+(cp|mate)\s+(-?\d+)/);
                    if (m && this._pending) {
                        this._pending.lastScore = {
                            type: m[1],
                            value: parseInt(m[2], 10),
                        };
                    }
                    return;
                }

                if (line.startsWith('bestmove')) {
                    const parts = line.split(/\s+/);
                    let uciMove = parts[1] || '';
                    if (uciMove === '(none)' || uciMove === '0000') {
                        uciMove = '';
                    } else if (uciMove.length === 5) {
                        // libchess parse_uci expects uppercase promotion piece (e.g. e7e8Q)
                        uciMove = uciMove.slice(0, 4) + uciMove[4].toUpperCase();
                    }

                    if (this._pending) {
                        const { resolve: res, lastScore } = this._pending;
                        this._pending = null;
                        res({ move: uciMove, score: lastScore || null });
                    }
                }
            };

            this._worker.postMessage('uci');
        });

        return this._readyPromise;
    }

    stop() {
        this._requestId += 1;
        if (this._pending) {
            const { resolve } = this._pending;
            this._pending = null;
            resolve(null);
        }
        if (this._worker && this._ready) {
            this._worker.postMessage('stop');
        }
    }

    async analyze(fen, movetimeMs = 300) {
        await this.init();
        this.stop();
        const myId = ++this._requestId;
        const sideToMove = (fen && fen.split(/\s+/)[1]) || 'w';

        return new Promise((resolve, reject) => {
            this._pending = {
                id: myId,
                lastScore: null,
                resolve: (result) => {
                    if (myId !== this._requestId || !result) {
                        resolve(null);
                        return;
                    }
                    // Normalize score to White's perspective (+ White better, - Black better)
                    let evalInfo = result.score;
                    if (evalInfo && sideToMove === 'b') {
                        evalInfo = { type: evalInfo.type, value: -evalInfo.value };
                    }
                    resolve({ move: result.move, eval: evalInfo });
                },
                reject,
            };
            this._worker.postMessage(`position fen ${fen}`);
            this._worker.postMessage(`go movetime ${movetimeMs}`);
        });
    }

    async bestMove(fen, movetimeMs = 300) {
        const res = await this.analyze(fen, movetimeMs);
        return res ? res.move : null;
    }

    terminate() {
        this.stop();
        if (this._worker) {
            this._worker.postMessage('quit');
            this._worker.terminate();
            this._worker = null;
        }
        this._ready = false;
        this._readyPromise = null;
    }
}
