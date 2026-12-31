import { StockfishClient } from '/js/sf-worker.js';
import { appendFigurineSan, bindMovesPgnTabs, renderMovesColumns } from '/js/moves-view.js';

const toTitle = (str) =>
    str
        .replace(/[\-_]+/g, ' ')
        .split(/\s+/g)
        .filter(Boolean)
        .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');

function initPracticeRoom() {
    const root = document.getElementById('practice-root');
    const board = document.getElementById('practice-board');
    if (!root || !board) return;

    // Preload Stockfish workers right on page start (opponent + dedicated hint worker)
    const stockfish = new StockfishClient('/js/stockfish.js');
    stockfish.init().catch((err) => console.error('Stockfish init failed:', err));
    const hintEngine = new StockfishClient('/js/stockfish.js');
    hintEngine.init().catch((err) => console.error('Stockfish hint init failed:', err));

    const loadingEl = document.getElementById('practice-loading');
    const pgnEl = document.getElementById('practice-pgn');
    const movesPaneEl = document.getElementById('practice-moves-pane');
    bindMovesPgnTabs({
        tabMovesBtn: document.getElementById('tab-moves'),
        tabPgnBtn: document.getElementById('tab-pgn'),
        movesPaneEl,
        pgnPaneEl: document.getElementById('practice-pgn-pane'),
    });
    const turnEl = document.getElementById('practice-turn');
    let turnToastTimer = null;
    const ecoEl = document.getElementById('practice-eco');
    const bannerEl = document.getElementById('practice-banner');
    const fensSelect = document.getElementById('fens');
    const themesSelect = document.getElementById('cbo-themes');
    const fenForm = document.getElementById('fen-form');
    const fenInput = document.getElementById('fen-input');
    const btnUndo = document.getElementById('btn-undo');
    const btnAskSf = document.getElementById('btn-ask-sf');
    const hintDialog = document.getElementById('sf-hint-dialog');
    const hintHeadingEl = document.getElementById('sf-hint-heading');
    const hintSanEl = document.getElementById('sf-hint-san');
    const hintYesBtn = document.getElementById('sf-hint-yes');
    const hintNoBtn = document.getElementById('sf-hint-no');
    let hintBusy = false;
    let pendingHintUci = null;

    // Stockfish controls
    const chkStockfish = document.getElementById('chk-stockfish');
    const sfOptionsEl = document.getElementById('sf-options');
    const sfLevelSelect = document.getElementById('sf-level');
    const sfColorSelect = document.getElementById('sf-color');
    const sfThinkingEl = document.getElementById('sf-thinking');

    const playerName = root.dataset.playerName || 'Player';
    const labels = {
        whiteToMove: root.dataset.whiteToMove || 'White to move',
        blackToMove: root.dataset.blackToMove || 'Black to move',
        whiteResigned: root.dataset.whiteResigned || 'White resigned',
        blackResigned: root.dataset.blackResigned || 'Black resigned',
        sfSuggests: root.dataset.sfSuggests || 'Stockfish suggests:',
        sfEvalSuggests: root.dataset.sfEvalSuggests || 'Stockfish says the position is {eval} and suggests:',
        noMoves: root.dataset.noMoves || 'No moves yet.',
        copied: root.dataset.copied || 'Copied!',
    };

    const formatEvalBadge = (evalInfo) => {
        if (!evalInfo) return '';
        if (evalInfo.type === 'mate') {
            const n = evalInfo.value;
            if (n > 0) return `+- (+M${n})`;
            if (n < 0) return `-+ (-M${Math.abs(n)})`;
            return '= (M0)';
        }
        const pawns = evalInfo.value / 100;
        let sym = '=';
        if (pawns >= 2.0) sym = '+-';
        else if (pawns >= 0.8) sym = '±';
        else if (pawns >= 0.3) sym = '⩲';
        else if (pawns <= -2.0) sym = '-+';
        else if (pawns <= -0.8) sym = '∓';
        else if (pawns <= -0.3) sym = '⩱';
        const sign = pawns > 0 ? '+' : '';
        return `${sym} (${sign}${pawns.toFixed(2)})`;
    };

    const isVsStockfish = () => Boolean(chkStockfish && chkStockfish.checked);
    const getMoveTime = () => parseInt(sfLevelSelect?.value || '300', 10) || 300;
    const getHumanColor = () => (sfColorSelect?.value === 'b' ? 'b' : 'w');

    const showBanner = (text, { flash = true } = {}) => {
        bannerEl.classList.remove('is-flashing');
        if (!text) {
            bannerEl.textContent = '';
            bannerEl.classList.add('is-empty');
        } else {
            bannerEl.textContent = text;
            bannerEl.classList.remove('is-empty');
            if (flash) {
                // Trigger reflow so the flash animation replays cleanly
                void bannerEl.offsetWidth;
                bannerEl.classList.add('is-flashing');
            }
        }
    };

    const setThinking = (thinking) => {
        if (sfThinkingEl) sfThinkingEl.hidden = !thinking;
    };

    const flashTurnBadge = () => {
        if (!turnEl || board.defined) return;
        turnEl.classList.add('is-visible');
        if (turnToastTimer) clearTimeout(turnToastTimer);
        turnToastTimer = setTimeout(() => {
            turnEl.classList.remove('is-visible');
            turnToastTimer = null;
        }, 1100);
    };

    const syncUI = ({ scrollPgnToBottom = false } = {}) => {
        pgnEl.value = board.pgn || '';
        if (scrollPgnToBottom) {
            pgnEl.scrollTop = pgnEl.scrollHeight;
        }
        fenInput.value = board.fen || '';

        const exported = board.exportState();
        renderMovesColumns(movesPaneEl, {
            moves: exported ? exported.moves : [],
            currentPly: board.currentPosition,
            result: board.result,
            emptyText: labels.noMoves,
            onSelectPly: (ply) => board.goTo(ply),
        });

        const ac = board.activeColor;
        turnEl.textContent = ac === 'b' ? labels.blackToMove : labels.whiteToMove;

        const eco = board.eco;
        if (eco && eco !== '?') {
            ecoEl.textContent = `ECO: ${eco}`;
            ecoEl.hidden = false;
        } else {
            ecoEl.hidden = true;
        }

        if (btnUndo) {
            btnUndo.disabled = board.length <= 0;
        }
        if (btnAskSf) {
            btnAskSf.disabled = hintBusy || board.defined;
        }
    };

    const applyPlayerHeaders = () => {
        if (isVsStockfish()) {
            const human = getHumanColor();
            board.setHeader('White', human === 'w' ? playerName : 'Stockfish');
            board.setHeader('Black', human === 'b' ? playerName : 'Stockfish');
        } else {
            board.setHeader('White', 'White Player');
            board.setHeader('Black', 'Black Player');
        }
    };

    const maybeTriggerStockfish = async () => {
        if (!isVsStockfish() || board.defined) {
            setThinking(false);
            return;
        }
        if (board.activeColor === getHumanColor()) {
            setThinking(false);
            return;
        }

        // Jump to latest position before asking Stockfish to move
        board.goLast();
        const fen = board.fen;
        const movetime = getMoveTime();
        setThinking(true);
        try {
            const best = await stockfish.bestMove(fen, movetime);
            setThinking(false);
            if (!best || !isVsStockfish() || board.defined) return;
            if (board.activeColor === getHumanColor()) return;
            await board.move(best);
        } catch (err) {
            setThinking(false);
            console.error('Stockfish error:', err);
        }
    };

    const STATE_KEY = 'chessclub_practice_state';

    const saveState = () => {
        try {
            const gameState = board.exportState();
            if (!gameState) return;
            const payload = {
                game: gameState,
                vsStockfish: isVsStockfish(),
                sfLevel: sfLevelSelect.value,
                sfColor: sfColorSelect.value,
                selectedPreset: fensSelect.value,
            };
            sessionStorage.setItem(STATE_KEY, JSON.stringify(payload));
        } catch (_) {}
    };

    const loadSavedState = () => {
        try {
            const raw = sessionStorage.getItem(STATE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    };

    const applyStockfishMode = ({ preserveFlip = false, preserveHeaders = false } = {}) => {
        const enabled = isVsStockfish();
        sfLevelSelect.disabled = !enabled;
        sfColorSelect.disabled = !enabled;
        sfOptionsEl.classList.toggle('is-disabled', !enabled);

        stockfish.stop();
        setThinking(false);

        if (enabled) {
            const human = getHumanColor();
            board.mode = 'PLAY';
            board.humanPlayer = human;
            if (!preserveFlip) board.flipped = human === 'b';
            if (!preserveHeaders) applyPlayerHeaders();
            syncUI();
            saveState();
            maybeTriggerStockfish();
        } else {
            board.mode = 'ANALYSIS';
            if (!preserveHeaders) applyPlayerHeaders();
            syncUI();
            saveState();
        }
    };

    const flashCopied = (btn) => {
        const original = btn.textContent;
        btn.textContent = labels.copied;
        setTimeout(() => {
            btn.textContent = original;
        }, 1200);
    };

    const onBoardReady = () => {
        fensSelect.replaceChildren();
        for (const [key, fenVal] of Object.entries(board.constructor.assortedFens)) {
            const opt = document.createElement('option');
            opt.value = fenVal;
            opt.textContent = toTitle(key);
            fensSelect.appendChild(opt);
        }
        fensSelect.selectedIndex = 0;

        themesSelect.replaceChildren();
        for (const themeName of Object.keys(board.constructor.themes)) {
            const opt = document.createElement('option');
            opt.value = themeName;
            opt.textContent = toTitle(themeName);
            themesSelect.appendChild(opt);
        }

        let savedTheme = 'wood';
        const serverTheme = (root.dataset.boardTheme || '').trim().toLowerCase();
        if (serverTheme && Object.prototype.hasOwnProperty.call(board.constructor.themes, serverTheme)) {
            savedTheme = serverTheme;
            try {
                localStorage.setItem('chessclub_board_theme', savedTheme);
            } catch (_) {}
        } else {
            try {
                const stored = localStorage.getItem('chessclub_board_theme');
                if (stored && Object.prototype.hasOwnProperty.call(board.constructor.themes, stored)) {
                    savedTheme = stored;
                }
            } catch (_) {}
        }

        board.theme = savedTheme;
        themesSelect.value = savedTheme;

        loadingEl.style.display = 'none';
        board.style.display = 'flex';

        const saved = loadSavedState();
        if (saved && saved.game) {
            board.importState(saved.game);
            if (saved.selectedPreset) {
                const match = Array.from(fensSelect.options).find((o) => o.value === saved.selectedPreset);
                if (match) fensSelect.value = saved.selectedPreset;
            }
            if (saved.sfLevel) sfLevelSelect.value = saved.sfLevel;
            if (saved.sfColor) sfColorSelect.value = saved.sfColor;
            chkStockfish.checked = Boolean(saved.vsStockfish);
            applyStockfishMode({ preserveFlip: true, preserveHeaders: true });
            if (board.defined) {
                showBanner(board.status || board.result, { flash: false });
            } else {
                const res = board.getHeader('Result');
                const term = board.getHeader('Termination');
                if (res && ['1-0', '0-1', '1/2-1/2'].includes(res)) {
                    showBanner(term ? `${term} (${res})` : res, { flash: false });
                }
            }
        } else {
            applyStockfishMode();
        }
    };

    let readyDone = false;
    const ensureReady = () => {
        if (readyDone) return;
        readyDone = true;
        onBoardReady();
    };

    const showLoadError = (msg) => {
        if (!readyDone && loadingEl) {
            loadingEl.textContent = msg;
        }
    };

    window.addEventListener('error', (ev) => {
        showLoadError(`Error: ${ev.message || ev.error}`);
    });
    window.addEventListener('unhandledrejection', (ev) => {
        showLoadError(`Error: ${ev.reason?.message || ev.reason}`);
    });

    if (customElements.get('chess-board') && board.constructor?.themes) {
        ensureReady();
    } else {
        board.addEventListener('connected', ensureReady, { once: true });
        customElements.whenDefined('chess-board').then(() => {
            if (!readyDone && board.constructor?.themes) {
                ensureReady();
            }
        });
    }

    board.addEventListener('move', (ev) => {
        syncUI({ scrollPgnToBottom: true });
        saveState();
        if (window.chessSounds) {
            window.chessSounds.playForSan(board.san || ev.detail?.moveString, {
                gameOver: Boolean(ev.detail && ev.detail.defined),
            });
        }
        if (ev.detail && ev.detail.defined) {
            stockfish.stop();
            setThinking(false);
            showBanner(ev.detail.status || board.result);
        } else {
            showBanner('');
            flashTurnBadge();
            maybeTriggerStockfish();
        }
    });

    board.addEventListener('positionchange', () => {
        syncUI();
        saveState();
    });

    board.addEventListener('resign', (ev) => {
        stockfish.stop();
        setThinking(false);
        syncUI();
        saveState();
        if (window.chessSounds) window.chessSounds.playGameOver();
        const who = ev.detail && ev.detail.player === 'w' ? labels.whiteResigned : labels.blackResigned;
        showBanner(`${who} (${board.result})`);
    });

    // Stockfish toggle & selectors
    chkStockfish.addEventListener('change', () => applyStockfishMode());
    sfLevelSelect.addEventListener('change', saveState);
    sfColorSelect.addEventListener('change', () => applyStockfishMode());

    // Navigation buttons
    document.getElementById('btn-first').addEventListener('click', () => board.goFirst());
    document.getElementById('btn-prev').addEventListener('click', () => board.goPrev());
    document.getElementById('btn-next').addEventListener('click', () => board.goNext());
    document.getElementById('btn-last').addEventListener('click', () => board.goLast());

    // Board action buttons
    const doUndo = () => {
        if (board.length <= 0) return;
        stockfish.stop();
        setThinking(false);

        let plies = 1;
        if (isVsStockfish() && board.activeColor === getHumanColor() && board.length >= 2) {
            // Undo both Stockfish's reply and the human's previous move
            plies = 2;
        }
        if (board.undo(plies)) {
            showBanner('');
            syncUI();
            if (isVsStockfish() && board.activeColor !== getHumanColor()) {
                maybeTriggerStockfish();
            }
        }
    };

    if (btnUndo) btnUndo.addEventListener('click', doUndo);

    if (btnAskSf && hintDialog) {
        btnAskSf.addEventListener('click', async () => {
            if (hintBusy || board.defined) return;
            board.goLast();
            hintBusy = true;
            btnAskSf.disabled = true;
            setThinking(true);
            try {
                const analysis = await hintEngine.analyze(board.fen, Math.max(getMoveTime(), 400));
                if (!analysis || !analysis.move || board.defined) return;
                pendingHintUci = analysis.move;
                const evalText = formatEvalBadge(analysis.eval);
                if (hintHeadingEl) {
                    hintHeadingEl.textContent = evalText
                        ? labels.sfEvalSuggests.replace('{eval}', evalText)
                        : labels.sfSuggests;
                }
                const san = board.uciToSan(analysis.move);
                appendFigurineSan(hintSanEl, san, board.activeColor === 'w');
                hintDialog.showModal();
            } catch (err) {
                console.error('Stockfish hint error:', err);
            } finally {
                hintBusy = false;
                setThinking(false);
                syncUI();
            }
        });

        hintYesBtn.addEventListener('click', async () => {
            const uci = pendingHintUci;
            pendingHintUci = null;
            hintDialog.close();
            if (uci && !board.defined) {
                await board.move(uci);
            }
        });

        hintNoBtn.addEventListener('click', () => {
            pendingHintUci = null;
            hintDialog.close();
        });
    }

    document.getElementById('btn-flip').addEventListener('click', () => {
        board.flip();
        saveState();
    });
    board.addEventListener('dblclick', () => {
        setTimeout(() => saveState(), 0);
    });
    document.getElementById('btn-resign').addEventListener('click', () => {
        if (!board.defined) {
            const resigning = isVsStockfish() ? getHumanColor() : board.activeColor;
            board.resign(resigning);
        }
    });
    document.getElementById('btn-reset').addEventListener('click', () => {
        stockfish.stop();
        setThinking(false);
        const selectedFen = fensSelect.value || undefined;
        board.reset_game(selectedFen);
        applyPlayerHeaders();
        showBanner('');
        syncUI();
        saveState();
        maybeTriggerStockfish();
    });
    document.getElementById('btn-promotion').addEventListener('click', () => board.choosePromotion());

    // Position preset selector
    fensSelect.addEventListener('change', () => {
        if (!fensSelect.value) return;
        stockfish.stop();
        setThinking(false);
        board.reset_game(fensSelect.value);
        applyPlayerHeaders();
        showBanner('');
        syncUI();
        saveState();
        maybeTriggerStockfish();
    });

    // Board theme selector
    themesSelect.addEventListener('change', (ev) => {
        const nextTheme = ev.target.value;
        board.theme = nextTheme;
        try {
            localStorage.setItem('chessclub_board_theme', nextTheme);
        } catch (_) {}
        fetch(`/set-board-theme/${encodeURIComponent(nextTheme)}`, { credentials: 'same-origin' }).catch(() => {});
    });

    // Copy PGN / FEN
    document.getElementById('btn-copy-pgn').addEventListener('click', (ev) => {
        if (navigator.clipboard && pgnEl.value) {
            navigator.clipboard.writeText(pgnEl.value).then(() => flashCopied(ev.currentTarget)).catch(() => {});
        }
    });
    document.getElementById('btn-copy-fen').addEventListener('click', (ev) => {
        const fen = board.fen;
        if (navigator.clipboard && fen) {
            navigator.clipboard.writeText(fen).then(() => flashCopied(ev.currentTarget)).catch(() => {});
        }
    });

    // Load custom FEN
    fenForm.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const fen = fenInput.value.trim();
        if (!fen) return;
        stockfish.stop();
        setThinking(false);
        board.reset_game(fen);
        applyPlayerHeaders();
        showBanner('');
        syncUI();
        saveState();
        maybeTriggerStockfish();
    });

    // Keyboard navigation
    window.addEventListener('keydown', (ev) => {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
            ev.preventDefault();
            doUndo();
        } else if (ev.key === 'ArrowLeft') {
            ev.preventDefault();
            board.goPrev();
        } else if (ev.key === 'ArrowRight') {
            ev.preventDefault();
            board.goNext();
        } else if (ev.key === 'Home') {
            ev.preventDefault();
            board.goFirst();
        } else if (ev.key === 'End') {
            ev.preventDefault();
            board.goLast();
        }
    });

    window.addEventListener('beforeunload', () => {
        saveState();
        stockfish.terminate();
        hintEngine.terminate();
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPracticeRoom);
} else {
    initPracticeRoom();
}
