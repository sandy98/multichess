import { StockfishClient } from '/js/sf-worker.js';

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

    // Preload Stockfish worker right on page start
    const stockfish = new StockfishClient('/js/stockfish.js');
    stockfish.init().catch((err) => console.error('Stockfish init failed:', err));

    const loadingEl = document.getElementById('practice-loading');
    const pgnEl = document.getElementById('practice-pgn');
    const turnEl = document.getElementById('practice-turn');
    const ecoEl = document.getElementById('practice-eco');
    const bannerEl = document.getElementById('practice-banner');
    const fensSelect = document.getElementById('fens');
    const themesSelect = document.getElementById('cbo-themes');
    const fenForm = document.getElementById('fen-form');
    const fenInput = document.getElementById('fen-input');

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
        copied: root.dataset.copied || 'Copied!',
    };

    const isVsStockfish = () => Boolean(chkStockfish && chkStockfish.checked);
    const getMoveTime = () => parseInt(sfLevelSelect?.value || '300', 10) || 300;
    const getHumanColor = () => (sfColorSelect?.value === 'b' ? 'b' : 'w');

    const computeSquareSize = () => {
        const vw = window.innerWidth;
        const maxBoardPx = vw >= 960 ? 512 : Math.min(vw - 56, 480);
        const sq = Math.max(34, Math.min(64, Math.floor(maxBoardPx / 8)));
        board.setAttribute('square-size', String(sq));
    };

    const showBanner = (text) => {
        if (!text) {
            bannerEl.hidden = true;
            bannerEl.textContent = '';
        } else {
            bannerEl.textContent = text;
            bannerEl.hidden = false;
        }
    };

    const setThinking = (thinking) => {
        if (sfThinkingEl) sfThinkingEl.hidden = !thinking;
    };

    const syncUI = () => {
        pgnEl.value = board.pgn || '';
        pgnEl.scrollTop = pgnEl.scrollHeight;
        fenInput.value = board.fen || '';

        const ac = board.activeColor;
        turnEl.textContent = ac === 'b' ? labels.blackToMove : labels.whiteToMove;

        const eco = board.eco;
        if (eco && eco !== '?') {
            ecoEl.textContent = `ECO: ${eco}`;
            ecoEl.hidden = false;
        } else {
            ecoEl.hidden = true;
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

    const applyStockfishMode = () => {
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
            board.flipped = human === 'b';
            applyPlayerHeaders();
            syncUI();
            maybeTriggerStockfish();
        } else {
            board.mode = 'ANALYSIS';
            applyPlayerHeaders();
            syncUI();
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
        try {
            const stored = localStorage.getItem('chessclub_board_theme');
            if (stored && Object.prototype.hasOwnProperty.call(board.constructor.themes, stored)) {
                savedTheme = stored;
            }
        } catch (_) {}

        board.theme = savedTheme;
        themesSelect.value = savedTheme;

        computeSquareSize();
        loadingEl.style.display = 'none';
        board.style.display = 'flex';
        applyStockfishMode();
    };

    let readyDone = false;
    const ensureReady = () => {
        if (readyDone) return;
        readyDone = true;
        onBoardReady();
    };

    if (customElements.get('chess-board') && board.constructor?.themes) {
        ensureReady();
    } else {
        board.addEventListener('connected', ensureReady, { once: true });
    }

    board.addEventListener('move', (ev) => {
        syncUI();
        if (ev.detail && ev.detail.defined) {
            stockfish.stop();
            setThinking(false);
            showBanner(ev.detail.status || board.result);
        } else {
            showBanner('');
            maybeTriggerStockfish();
        }
    });

    board.addEventListener('positionchange', () => {
        syncUI();
    });

    board.addEventListener('resign', (ev) => {
        stockfish.stop();
        setThinking(false);
        syncUI();
        const who = ev.detail && ev.detail.player === 'w' ? labels.whiteResigned : labels.blackResigned;
        showBanner(`${who} (${board.result})`);
    });

    // Stockfish toggle & selectors
    chkStockfish.addEventListener('change', applyStockfishMode);
    sfColorSelect.addEventListener('change', applyStockfishMode);

    // Navigation buttons
    document.getElementById('btn-first').addEventListener('click', () => board.goFirst());
    document.getElementById('btn-prev').addEventListener('click', () => board.goPrev());
    document.getElementById('btn-next').addEventListener('click', () => board.goNext());
    document.getElementById('btn-last').addEventListener('click', () => board.goLast());

    // Board action buttons
    document.getElementById('btn-flip').addEventListener('click', () => board.flip());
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
        maybeTriggerStockfish();
    });

    // Board theme selector
    themesSelect.addEventListener('change', (ev) => {
        const nextTheme = ev.target.value;
        board.theme = nextTheme;
        try {
            localStorage.setItem('chessclub_board_theme', nextTheme);
        } catch (_) {}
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
        maybeTriggerStockfish();
    });

    // Keyboard navigation
    window.addEventListener('keydown', (ev) => {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (ev.key === 'ArrowLeft') {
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

    window.addEventListener('resize', computeSquareSize);
    window.addEventListener('beforeunload', () => stockfish.terminate());
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPracticeRoom);
} else {
    initPracticeRoom();
}
