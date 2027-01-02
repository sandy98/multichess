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

    const searchDlg = document.getElementById('search-games-dlg');
    const searchForm = document.getElementById('library-search-form');
    const lsPlayerA = document.getElementById('ls-player-a');
    const lsPlayerB = document.getElementById('ls-player-b');
    const lsLblA = document.getElementById('ls-lbl-a');
    const lsLblB = document.getElementById('ls-lbl-b');
    const lsIgnoreColors = document.getElementById('ls-ignore-colors');
    const lsIncludeLounge = document.getElementById('ls-include-lounge');
    const lsResult = document.getElementById('ls-result');
    const lsEco = document.getElementById('ls-eco');
    const lsYearFrom = document.getElementById('ls-year-from');
    const lsYearTo = document.getElementById('ls-year-to');
    const lsResultsPanel = document.getElementById('ls-results-panel');
    const lsResultsList = document.getElementById('ls-results-list');
    const lsResultsCount = document.getElementById('ls-results-count');

    const labels = {
        noGame: root.dataset.noGame || 'Choose a game from the library to begin.',
        loadingGames: root.dataset.loadingGames || 'Loading games…',
        emptyFolder: root.dataset.emptyFolder || 'No games in this folder.',
        searchEmpty: root.dataset.searchEmpty || 'No games matched your search criteria.',
        searchNeedFilter: root.dataset.searchNeedFilter || 'Enter at least one search criterion.',
        lblWhite: root.dataset.lblWhite || 'White player',
        lblBlack: root.dataset.lblBlack || 'Black player',
        lblPlayerA: root.dataset.lblPlayerA || 'Player A',
        lblPlayerB: root.dataset.lblPlayerB || 'Player B',
        ply: root.dataset.plyLabel || 'Move',
        noMoves: root.dataset.noMoves || 'No moves yet.',
        copied: root.dataset.copied || 'Copied!',
    };

    const LIB_STATE_KEY = 'chessclub_library_state';
    const PRACTICE_STATE_KEY = 'chessclub_practice_state';

    let currentGameLabel = '';
    let pendingGameLabel = '';
    let activeGen = 0;
    let openPgnCtx = null; // { url, panelEl, leavesEl, btnEl, countEl, dlgEl }
    let treeLoaded = false;

    const BOOK_PALETTES = ['forest', 'burgundy', 'navy', 'leather', 'olive', 'espresso'];
    const hashStr = (s) => {
        let h = 0;
        for (let i = 0; i < s.length; i++) {
            h = ((h << 5) - h + s.charCodeAt(i)) | 0;
        }
        return Math.abs(h);
    };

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
        if (openPgnCtx.panelEl) openPgnCtx.panelEl.hidden = true;
        if (openPgnCtx.leavesEl) openPgnCtx.leavesEl.replaceChildren();
        if (openPgnCtx.btnEl) {
            openPgnCtx.btnEl.classList.remove('is-open');
            openPgnCtx.btnEl.setAttribute('aria-expanded', 'false');
        }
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
            leafBtn.className = 'book-toc-leaf';
            leafBtn.setAttribute('role', 'treeitem');
            leafBtn.innerHTML = '<span class="book-toc-piece" aria-hidden="true">&#9823;</span>';
            const lblSpan = document.createElement('span');
            lblSpan.className = 'book-toc-label';
            lblSpan.textContent = data.label;
            leafBtn.appendChild(lblSpan);

            const dlgToClose = openPgnCtx.dlgEl || gamesDlg;
            leafBtn.addEventListener('click', () => {
                pendingGameLabel = data.label;
                worker.postMessage({
                    type: 'GET_BINARY_GAME',
                    id: data.id,
                });
                if (dlgToClose && dlgToClose.open) {
                    dlgToClose.close('ok');
                }
            });

            openPgnCtx.leavesEl.appendChild(leafBtn);
            const count = openPgnCtx.leavesEl.querySelectorAll('.book-toc-leaf').length;
            openPgnCtx.countEl.textContent = String(count);
            openPgnCtx.countEl.hidden = false;
        } else if (data.type === 'LOAD_DONE') {
            if (data.gen && data.gen < activeGen) return;
            if (!openPgnCtx) return;
            const loadingNode = openPgnCtx.leavesEl.querySelector('.lib-tree-status');
            if (loadingNode) loadingNode.remove();
            openPgnCtx.countEl.textContent = String(data.count);
            openPgnCtx.countEl.hidden = false;
            if (data.count === 0) {
                const empty = document.createElement('div');
                empty.className = 'lib-tree-status';
                empty.textContent = openPgnCtx.emptyText || labels.emptyFolder;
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

    const countPgnDesc = (node) => {
        if (node.type === 'pgn') return 1;
        if (!Array.isArray(node.children)) return 0;
        return node.children.reduce((acc, c) => acc + countPgnDesc(c), 0);
    };

    const renderBookSpine = (node, shelfPanelEl, shelfPanelTitleEl, shelfPanelCountEl, shelfLeavesEl) => {
        const h = hashStr(node.name || '');
        const palette = node.source === 'lounge'
            ? 'lounge'
            : BOOK_PALETTES[h % BOOK_PALETTES.length];
        const heightPx = 122 + (h % 20); // subtle organic book height variation

        const bookBtn = document.createElement('button');
        bookBtn.type = 'button';
        bookBtn.className = `book-spine book-spine-${palette}`;
        bookBtn.style.height = `${heightPx}px`;
        bookBtn.title = node.name;
        bookBtn.setAttribute('role', 'treeitem');
        bookBtn.setAttribute('aria-expanded', 'false');

        const titleSpan = document.createElement('span');
        titleSpan.className = 'book-spine-title';
        titleSpan.textContent = node.name;
        bookBtn.appendChild(titleSpan);

        bookBtn.addEventListener('click', () => {
            const isCurrentlyOpen = openPgnCtx && openPgnCtx.btnEl === bookBtn;
            if (isCurrentlyOpen) {
                collapseOpenPgn();
                return;
            }
            collapseOpenPgn();
            shelfPanelTitleEl.textContent = node.name;
            if (typeof node.count === 'number') {
                shelfPanelCountEl.textContent = String(node.count);
                shelfPanelCountEl.hidden = false;
            } else {
                shelfPanelCountEl.hidden = true;
            }
            shelfLeavesEl.innerHTML = `<div class="lib-tree-status">${labels.loadingGames}</div>`;
            shelfPanelEl.hidden = false;
            bookBtn.classList.add('is-open');
            bookBtn.setAttribute('aria-expanded', 'true');

            openPgnCtx = {
                url: node.url,
                panelEl: shelfPanelEl,
                leavesEl: shelfLeavesEl,
                btnEl: bookBtn,
                countEl: shelfPanelCountEl,
            };

            worker.postMessage({
                type: 'LOAD_FILE',
                url: node.url,
                filename: 'games.pgn',
            });

            // Gently scroll the opened parchment index into view
            setTimeout(() => {
                if (shelfPanelEl && !shelfPanelEl.hidden) {
                    shelfPanelEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            }, 60);
        });

        return bookBtn;
    };

    const renderShelfSection = (node, depth = 0) => {
        const section = document.createElement('div');
        section.className = `shelf-section${depth > 0 ? ' is-nested' : ''}`;

        // Brass plaque header to toggle this shelf open/closed
        const plaqueBtn = document.createElement('button');
        plaqueBtn.type = 'button';
        plaqueBtn.className = `shelf-plaque${node.source === 'lounge' ? ' is-lounge' : ''}`;
        plaqueBtn.setAttribute('role', 'treeitem');
        plaqueBtn.setAttribute('aria-expanded', 'false');

        const chev = document.createElement('span');
        chev.className = 'shelf-plaque-chev';
        chev.textContent = '▸';

        const icon = document.createElement('span');
        icon.className = 'shelf-plaque-icon';
        icon.textContent = node.source === 'lounge' ? '♔' : '📁';

        const label = document.createElement('span');
        label.className = 'shelf-plaque-title';
        label.textContent = node.name;

        const volCount = countPgnDesc(node);
        const volBadge = document.createElement('span');
        volBadge.className = 'shelf-plaque-count';
        volBadge.textContent = String(volCount);

        plaqueBtn.append(chev, icon, label, volBadge);
        section.appendChild(plaqueBtn);

        const bodyEl = document.createElement('div');
        bodyEl.className = 'shelf-body';
        bodyEl.setAttribute('role', 'group');
        bodyEl.hidden = true;

        const children = Array.isArray(node.children) ? node.children : [];
        const subfolders = children.filter((c) => c.type === 'folder');
        const books = children.filter((c) => c.type === 'pgn');

        if (books.length > 0) {
            const bayEl = document.createElement('div');
            bayEl.className = 'shelf-bay';

            const rowEl = document.createElement('div');
            rowEl.className = 'shelf-books-row';

            // Open-book parchment panel for whichever volume is pulled from this shelf
            const panelEl = document.createElement('div');
            panelEl.className = 'book-open-panel';
            panelEl.hidden = true;

            const panelHead = document.createElement('div');
            panelHead.className = 'book-open-head';
            const panelTitle = document.createElement('span');
            panelTitle.className = 'book-open-title';
            const panelCount = document.createElement('span');
            panelCount.className = 'oxi-badge lib-tree-count';
            panelCount.hidden = true;
            const panelClose = document.createElement('button');
            panelClose.type = 'button';
            panelClose.className = 'book-open-close';
            panelClose.innerHTML = '&times;';
            panelClose.addEventListener('click', () => collapseOpenPgn());
            panelHead.append(panelTitle, panelCount, panelClose);

            const leavesEl = document.createElement('div');
            leavesEl.className = 'book-toc-list';
            leavesEl.setAttribute('role', 'group');

            panelEl.append(panelHead, leavesEl);

            for (const bk of books) {
                rowEl.appendChild(renderBookSpine(bk, panelEl, panelTitle, panelCount, leavesEl));
            }

            bayEl.append(rowEl, panelEl);
            bodyEl.appendChild(bayEl);
        }

        for (const sf of subfolders) {
            bodyEl.appendChild(renderShelfSection(sf, depth + 1));
        }

        if (books.length === 0 && subfolders.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'lib-tree-status';
            empty.textContent = labels.emptyFolder;
            bodyEl.appendChild(empty);
        }

        section.appendChild(bodyEl);

        plaqueBtn.addEventListener('click', () => {
            const willOpen = bodyEl.hidden;
            bodyEl.hidden = !willOpen;
            plaqueBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            chev.textContent = willOpen ? '▾' : '▸';
            if (node.source !== 'lounge') {
                icon.textContent = willOpen ? '📂' : '📁';
            }
            if (!willOpen && openPgnCtx && section.contains(openPgnCtx.panelEl)) {
                collapseOpenPgn();
            }
        });

        return section;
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
            const topFolders = nodes.filter((n) => n.type === 'folder');
            const loosePgns = nodes.filter((n) => n.type === 'pgn');
            for (const folder of topFolders) {
                treeEl.appendChild(renderShelfSection(folder, 0));
            }
            if (loosePgns.length > 0) {
                treeEl.appendChild(
                    renderShelfSection(
                        { type: 'folder', name: 'Classics', children: loosePgns },
                        0
                    )
                );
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

    // Search Games modal controls
    const syncPlayerLabels = () => {
        if (!lsLblA || !lsLblB || !lsIgnoreColors) return;
        const anyColor = lsIgnoreColors.checked;
        lsLblA.textContent = anyColor ? labels.lblPlayerA : labels.lblWhite;
        lsLblB.textContent = anyColor ? labels.lblPlayerB : labels.lblBlack;
    };
    if (lsIgnoreColors) {
        lsIgnoreColors.addEventListener('change', syncPlayerLabels);
        syncPlayerLabels();
    }

    const btnSearchGames = document.getElementById('btn-search-games');
    if (btnSearchGames && searchDlg) {
        btnSearchGames.addEventListener('click', () => {
            searchDlg.showModal();
            if (lsPlayerA) lsPlayerA.focus();
        });
    }

    const btnClearSearch = document.getElementById('btn-clear-search');
    if (btnClearSearch && searchForm) {
        btnClearSearch.addEventListener('click', () => {
            searchForm.reset();
            if (lsIncludeLounge) lsIncludeLounge.checked = true;
            syncPlayerLabels();
            if (lsResultsPanel) lsResultsPanel.hidden = true;
            if (lsResultsList) lsResultsList.replaceChildren();
            if (lsResultsCount) lsResultsCount.hidden = true;
        });
    }

    if (searchForm && lsResultsPanel && lsResultsList && lsResultsCount) {
        searchForm.addEventListener('submit', (ev) => {
            ev.preventDefault();
            const pa = (lsPlayerA?.value || '').trim();
            const pb = (lsPlayerB?.value || '').trim();
            const ign = Boolean(lsIgnoreColors?.checked);
            const res = (lsResult?.value || '').trim();
            const eco = (lsEco?.value || '').trim().toUpperCase();
            const yf = (lsYearFrom?.value || '').trim();
            const yt = (lsYearTo?.value || '').trim();
            const incLounge = Boolean(lsIncludeLounge?.checked);

            if (!pa && !pb && !res && !eco && !yf && !yt) {
                lsResultsPanel.hidden = false;
                lsResultsCount.hidden = true;
                lsResultsList.innerHTML = `<div class="lib-tree-status">${labels.searchNeedFilter}</div>`;
                return;
            }

            const params = new URLSearchParams();
            if (pa) params.set('player_a', pa);
            if (pb) params.set('player_b', pb);
            if (ign) params.set('ignore_colors', '1');
            if (res) params.set('result', res);
            if (eco) params.set('eco', eco);
            if (yf) params.set('year_from', yf);
            if (yt) params.set('year_to', yt);
            params.set('include_lounge', incLounge ? '1' : '0');

            collapseOpenPgn();
            lsResultsPanel.hidden = false;
            lsResultsCount.hidden = true;
            lsResultsList.innerHTML = `<div class="lib-tree-status">${labels.loadingGames}</div>`;

            const url = `/api/library/search?${params.toString()}`;
            openPgnCtx = {
                url,
                panelEl: lsResultsPanel,
                leavesEl: lsResultsList,
                btnEl: null,
                countEl: lsResultsCount,
                dlgEl: searchDlg,
                emptyText: labels.searchEmpty,
            };
            worker.postMessage({
                type: 'LOAD_FILE',
                url,
                filename: 'search.pgn',
            });
        });
    }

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
        if (gamesDlg.open || (searchDlg && searchDlg.open)) return;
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
