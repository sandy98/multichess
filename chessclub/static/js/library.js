import { bindMovesPgnTabs, renderMovesColumns } from '/js/moves-view.js';

const toTitle = (str) =>
    str
        .replace(/[\-_]+/g, ' ')
        .split(/\s+/g)
        .filter(Boolean)
        .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');

function initLibraryRoom() {
    const root = document.getElementById('library-root');
    const board = document.getElementById('library-board');
    if (!root || !board) return;

    const loadingEl = document.getElementById('library-loading');
    const pgnEl = document.getElementById('library-pgn');
    const movesPaneEl = document.getElementById('library-moves-pane');
    bindMovesPgnTabs({
        tabMovesBtn: document.getElementById('tab-moves'),
        tabPgnBtn: document.getElementById('tab-pgn'),
        movesPaneEl,
        pgnPaneEl: document.getElementById('library-pgn-pane'),
    });
    const ecoEl = document.getElementById('library-eco');
    const titleEl = document.getElementById('library-game-title');
    const plyEl = document.getElementById('library-ply');
    const themesSelect = document.getElementById('cbo-themes');

    const gamesDlg = document.getElementById('games-dlg');
    const pgnList = document.getElementById('pgn-list');
    const gameList = document.getElementById('game-list');
    const gamesCountBadge = document.getElementById('games-count-badge');

    const labels = {
        noGame: root.dataset.noGame || 'Choose a game from the library to begin.',
        loadingGames: root.dataset.loadingGames || 'Loading games…',
        ply: root.dataset.plyLabel || 'Move',
        noMoves: root.dataset.noMoves || 'No moves yet.',
        copied: root.dataset.copied || 'Copied!',
    };

    const LIB_STATE_KEY = 'chessclub_library_state';
    const PRACTICE_STATE_KEY = 'chessclub_practice_state';

    let currentGameLabel = '';
    let activeGen = 0;

    const saveState = () => {
        try {
            const gameState = board.exportState();
            if (!gameState) return;
            sessionStorage.setItem(
                LIB_STATE_KEY,
                JSON.stringify({
                    game: gameState,
                    label: currentGameLabel,
                })
            );
        } catch (_) {}
    };

    const loadSavedState = () => {
        try {
            const raw = sessionStorage.getItem(LIB_STATE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    };

    const syncUI = () => {
        pgnEl.value = board.pgn || '';
        const exported = board.exportState();
        renderMovesColumns(movesPaneEl, {
            moves: exported ? exported.moves : [],
            currentPly: board.currentPosition,
            result: board.result,
            emptyText: labels.noMoves,
            onSelectPly: (ply) => board.goTo(ply),
        });
        const eco = board.eco;
        if (eco && eco !== '?') {
            ecoEl.textContent = `ECO: ${eco}`;
            ecoEl.hidden = false;
        } else {
            ecoEl.hidden = true;
        }

        if (currentGameLabel) {
            titleEl.textContent = currentGameLabel;
        } else {
            const white = board.getHeader('White');
            const black = board.getHeader('Black');
            const res = board.result;
            titleEl.textContent =
                board.length > 0 && white && black ? `${white} vs ${black} (${res})` : labels.noGame;
        }

        plyEl.textContent = `${labels.ply} ${board.currentPosition} / ${board.length}`;
    };

    const flashCopied = (btn) => {
        const original = btn.textContent;
        btn.textContent = labels.copied;
        setTimeout(() => {
            btn.textContent = original;
        }, 1200);
    };

    // PGN Web Worker for off-thread parsing & zero-copy binary transfer
    const worker = new Worker('/js/pgn-worker.js', { type: 'module' });

    worker.onmessage = (ev) => {
        const data = ev.data;
        if (data.type === 'GAME_HEADER') {
            if (data.gen && data.gen < activeGen) return;
            activeGen = data.gen || activeGen;
            const opt = document.createElement('option');
            opt.textContent = data.label;
            opt.value = String(data.id);
            gameList.add(opt);
            if (gameList.options.length === 1) {
                gameList.selectedIndex = 0;
            }
            gamesCountBadge.textContent = String(gameList.options.length);
            gamesCountBadge.hidden = false;
        } else if (data.type === 'LOAD_DONE') {
            if (data.gen && data.gen < activeGen) return;
            gamesCountBadge.textContent = String(data.count);
            gamesCountBadge.hidden = false;
        } else if (data.type === 'FULL_GAME_BINARY') {
            const selectedOpt = gameList.options[gameList.selectedIndex];
            currentGameLabel = selectedOpt ? selectedOpt.textContent : '';
            board.fromBinary(data.buffer);
            board.setHeader('ECO', board.eco);
            board.goFirst();
            syncUI();
            saveState();
        }
    };

    const loadCollection = (collectionUrl) => {
        if (!collectionUrl) return;
        gameList.replaceChildren();
        gamesCountBadge.textContent = labels.loadingGames;
        gamesCountBadge.hidden = false;
        const url = collectionUrl.startsWith('/')
            ? collectionUrl
            : `/api/library/pgn/${encodeURIComponent(collectionUrl)}`;
        worker.postMessage({
            type: 'LOAD_FILE',
            url,
            filename: 'games.pgn',
        });
    };

    const loadCollectionsList = async () => {
        try {
            const res = await fetch('/api/library/collections', { credentials: 'same-origin' });
            const items = await res.json();
            pgnList.replaceChildren();
            for (const item of items) {
                const opt = document.createElement('option');
                opt.value = item.url || `/api/library/pgn/${encodeURIComponent(item.file)}`;
                opt.textContent = item.title;
                pgnList.appendChild(opt);
            }
            if (pgnList.options.length > 0) {
                pgnList.selectedIndex = 0;
                loadCollection(pgnList.value);
            }
        } catch (err) {
            console.error('Could not load library collections:', err);
        }
    };

    const onBoardReady = () => {
        board.mode = 'VIEW';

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
            currentGameLabel = saved.label || '';
            board.importState(saved.game);
        }
        syncUI();
        loadCollectionsList();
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
        customElements.whenDefined('chess-board').then(() => {
            if (!readyDone && board.constructor?.themes) ensureReady();
        });
    }

    board.addEventListener('positionchange', () => {
        syncUI();
        saveState();
    });

    // Dialog controls
    document.getElementById('btn-load-game').addEventListener('click', () => {
        gamesDlg.showModal();
    });

    pgnList.addEventListener('change', () => {
        loadCollection(pgnList.value);
    });

    gamesDlg.addEventListener('close', () => {
        if (gamesDlg.returnValue === 'ok' && gameList.value !== '') {
            worker.postMessage({
                type: 'GET_BINARY_GAME',
                id: parseInt(gameList.value, 10),
            });
        }
    });

    // Navigation buttons
    document.getElementById('btn-first').addEventListener('click', () => board.goFirst());
    document.getElementById('btn-prev').addEventListener('click', () => board.goPrev());
    document.getElementById('btn-next').addEventListener('click', () => {
        if (board.currentPosition < board.length) {
            board.goNext();
            if (window.chessSounds) {
                window.chessSounds.playForSan(board.san, {
                    gameOver: board.currentPosition === board.length && board.defined,
                });
            }
        }
    });
    document.getElementById('btn-last').addEventListener('click', () => board.goLast());

    // Flip
    document.getElementById('btn-flip').addEventListener('click', () => {
        board.flip();
        saveState();
    });
    board.addEventListener('dblclick', () => {
        setTimeout(() => saveState(), 0);
    });

    // Open current game/position directly in Practice Room
    document.getElementById('btn-open-practice').addEventListener('click', () => {
        const gameState = board.exportState();
        if (gameState) {
            try {
                sessionStorage.setItem(
                    PRACTICE_STATE_KEY,
                    JSON.stringify({
                        game: gameState,
                        vsStockfish: false,
                        sfLevel: '300',
                        sfColor: 'w',
                        selectedPreset: '',
                    })
                );
            } catch (_) {}
        }
        window.location.href = '/practice';
    });

    // Theme selector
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

    // Keyboard navigation
    window.addEventListener('keydown', (ev) => {
        if (gamesDlg.open) return;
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

    window.addEventListener('beforeunload', () => {
        saveState();
        worker.terminate();
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLibraryRoom);
} else {
    initLibraryRoom();
}
