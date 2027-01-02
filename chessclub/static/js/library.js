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
    const treeEl = document.getElementById('library-tree');

    const labels = {
        noGame: root.dataset.noGame || 'Choose a game from the library to begin.',
        loadingGames: root.dataset.loadingGames || 'Loading games…',
        emptyFolder: root.dataset.emptyFolder || 'No games in this folder.',
        ply: root.dataset.plyLabel || 'Move',
        noMoves: root.dataset.noMoves || 'No moves yet.',
        copied: root.dataset.copied || 'Copied!',
    };

    const LIB_STATE_KEY = 'chessclub_library_state';
    const PRACTICE_STATE_KEY = 'chessclub_practice_state';

    let currentGameLabel = '';
    let pendingGameLabel = '';
    let activeGen = 0;
    let openPgnCtx = null; // { url, leavesEl, rowEl, badgeEl, iconEl, chevEl }
    let treeLoaded = false;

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

    const collapseOpenPgn = () => {
        if (!openPgnCtx) return;
        openPgnCtx.leavesEl.hidden = true;
        openPgnCtx.leavesEl.replaceChildren();
        openPgnCtx.rowEl.setAttribute('aria-expanded', 'false');
        openPgnCtx.iconEl.textContent = openPgnCtx.closedIcon;
        openPgnCtx.chevEl.textContent = '▸';
        openPgnCtx = null;
    };

    worker.onmessage = (ev) => {
        const data = ev.data;
        if (data.type === 'GAME_HEADER') {
            if (data.gen && data.gen < activeGen) return;
            activeGen = data.gen || activeGen;
            if (!openPgnCtx) return;

            const loadingNode = openPgnCtx.leavesEl.querySelector('.lib-tree-status');
            if (loadingNode) loadingNode.remove();

            const leafBtn = document.createElement('button');
            leafBtn.type = 'button';
            leafBtn.className = 'lib-tree-row lib-tree-leaf';
            leafBtn.setAttribute('role', 'treeitem');
            leafBtn.innerHTML = '<span class="lib-tree-icon" aria-hidden="true">&#9823;</span>';
            const lblSpan = document.createElement('span');
            lblSpan.className = 'lib-tree-label';
            lblSpan.textContent = data.label;
            leafBtn.appendChild(lblSpan);

            leafBtn.addEventListener('click', () => {
                pendingGameLabel = data.label;
                worker.postMessage({
                    type: 'GET_BINARY_GAME',
                    id: data.id,
                });
                if (gamesDlg && gamesDlg.open) {
                    gamesDlg.close('ok');
                }
            });

            openPgnCtx.leavesEl.appendChild(leafBtn);
            const count = openPgnCtx.leavesEl.querySelectorAll('.lib-tree-leaf').length;
            openPgnCtx.badgeEl.textContent = String(count);
            openPgnCtx.badgeEl.hidden = false;
        } else if (data.type === 'LOAD_DONE') {
            if (data.gen && data.gen < activeGen) return;
            if (!openPgnCtx) return;
            const loadingNode = openPgnCtx.leavesEl.querySelector('.lib-tree-status');
            if (loadingNode) loadingNode.remove();
            openPgnCtx.badgeEl.textContent = String(data.count);
            openPgnCtx.badgeEl.hidden = false;
            if (data.count === 0) {
                const empty = document.createElement('div');
                empty.className = 'lib-tree-status';
                empty.textContent = labels.emptyFolder;
                openPgnCtx.leavesEl.appendChild(empty);
            }
        } else if (data.type === 'FULL_GAME_BINARY') {
            currentGameLabel = pendingGameLabel || '';
            board.fromBinary(data.buffer);
            board.setHeader('ECO', board.eco);
            board.goFirst();
            syncUI();
            saveState();
        }
    };

    const renderTreeNode = (node) => {
        const branch = document.createElement('div');
        branch.className = 'lib-tree-branch';

        if (node.type === 'folder') {
            const rowBtn = document.createElement('button');
            rowBtn.type = 'button';
            rowBtn.className = 'lib-tree-row lib-tree-folder';
            rowBtn.setAttribute('role', 'treeitem');
            rowBtn.setAttribute('aria-expanded', 'false');

            const chev = document.createElement('span');
            chev.className = 'lib-tree-chev';
            chev.textContent = '▸';

            const icon = document.createElement('span');
            icon.className = 'lib-tree-icon';
            icon.textContent = '📁';

            const label = document.createElement('span');
            label.className = 'lib-tree-label';
            label.textContent = node.name;

            rowBtn.append(chev, icon, label);
            branch.appendChild(rowBtn);

            const childrenEl = document.createElement('div');
            childrenEl.className = 'lib-tree-children';
            childrenEl.setAttribute('role', 'group');
            childrenEl.hidden = true;

            if (Array.isArray(node.children) && node.children.length > 0) {
                for (const child of node.children) {
                    childrenEl.appendChild(renderTreeNode(child));
                }
            } else {
                const empty = document.createElement('div');
                empty.className = 'lib-tree-status';
                empty.textContent = labels.emptyFolder;
                childrenEl.appendChild(empty);
            }
            branch.appendChild(childrenEl);

            rowBtn.addEventListener('click', () => {
                const willOpen = childrenEl.hidden;
                childrenEl.hidden = !willOpen;
                rowBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
                chev.textContent = willOpen ? '▾' : '▸';
                icon.textContent = willOpen ? '📂' : '📁';
            });
            return branch;
        }

        // Secondary branch: PGN file (or dynamic Lounge year/month subfolder)
        const isLoungeSubfolder = node.source === 'lounge';
        const closedIcon = isLoungeSubfolder ? '📁' : '📄';
        const openIcon = isLoungeSubfolder ? '📂' : '📖';

        const rowBtn = document.createElement('button');
        rowBtn.type = 'button';
        rowBtn.className = 'lib-tree-row lib-tree-pgn';
        rowBtn.setAttribute('role', 'treeitem');
        rowBtn.setAttribute('aria-expanded', 'false');

        const chev = document.createElement('span');
        chev.className = 'lib-tree-chev';
        chev.textContent = '▸';

        const icon = document.createElement('span');
        icon.className = 'lib-tree-icon';
        icon.textContent = closedIcon;

        const label = document.createElement('span');
        label.className = 'lib-tree-label';
        label.textContent = node.name;

        const badge = document.createElement('span');
        badge.className = 'oxi-badge lib-tree-count';
        if (typeof node.count === 'number') {
            badge.textContent = String(node.count);
        } else {
            badge.hidden = true;
        }

        rowBtn.append(chev, icon, label, badge);
        branch.appendChild(rowBtn);

        const leavesEl = document.createElement('div');
        leavesEl.className = 'lib-tree-children lib-tree-leaves';
        leavesEl.setAttribute('role', 'group');
        leavesEl.hidden = true;
        branch.appendChild(leavesEl);

        rowBtn.addEventListener('click', () => {
            const isCurrentlyOpen = openPgnCtx && openPgnCtx.rowEl === rowBtn;
            if (isCurrentlyOpen) {
                collapseOpenPgn();
                return;
            }
            collapseOpenPgn();
            openPgnCtx = {
                url: node.url,
                leavesEl,
                rowEl: rowBtn,
                badgeEl: badge,
                iconEl: icon,
                chevEl: chev,
                closedIcon,
            };
            leavesEl.hidden = false;
            leavesEl.innerHTML = `<div class="lib-tree-status">${labels.loadingGames}</div>`;
            rowBtn.setAttribute('aria-expanded', 'true');
            chev.textContent = '▾';
            icon.textContent = openIcon;
            worker.postMessage({
                type: 'LOAD_FILE',
                url: node.url,
                filename: 'games.pgn',
            });
        });

        return branch;
    };

    const loadLibraryTree = async () => {
        if (!treeEl) return;
        treeEl.innerHTML = `<p class="lounge-empty">${labels.loadingGames}</p>`;
        try {
            const res = await fetch('/api/library/tree', { credentials: 'same-origin' });
            const nodes = await res.json();
            treeEl.replaceChildren();
            if (!Array.isArray(nodes) || nodes.length === 0) {
                treeEl.innerHTML = `<p class="lounge-empty">${labels.emptyFolder}</p>`;
                return;
            }
            for (const node of nodes) {
                treeEl.appendChild(renderTreeNode(node));
            }
            treeLoaded = true;
        } catch (err) {
            console.error('Could not load library tree:', err);
            treeEl.innerHTML = `<p class="lounge-empty">${labels.emptyFolder}</p>`;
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
        loadLibraryTree();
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
        if (!treeLoaded) loadLibraryTree();
        gamesDlg.showModal();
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
