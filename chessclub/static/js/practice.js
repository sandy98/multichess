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

    const loadingEl = document.getElementById('practice-loading');
    const pgnEl = document.getElementById('practice-pgn');
    const turnEl = document.getElementById('practice-turn');
    const ecoEl = document.getElementById('practice-eco');
    const bannerEl = document.getElementById('practice-banner');
    const fensSelect = document.getElementById('fens');
    const themesSelect = document.getElementById('cbo-themes');
    const fenForm = document.getElementById('fen-form');
    const fenInput = document.getElementById('fen-input');

    const labels = {
        whiteToMove: root.dataset.whiteToMove || 'White to move',
        blackToMove: root.dataset.blackToMove || 'Black to move',
        whiteResigned: root.dataset.whiteResigned || 'White resigned',
        blackResigned: root.dataset.blackResigned || 'Black resigned',
        copied: root.dataset.copied || 'Copied!',
    };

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

    const syncUI = () => {
        pgnEl.value = board.pgn || '';
        pgnEl.scrollTop = pgnEl.scrollHeight;
        fenInput.value = board.fen || '';

        const ac = board.activeColor;
        turnEl.textContent = ac === 'b' ? labels.blackToMove : labels.whiteToMove;

        const eco = board.eco;
        if (eco) {
            ecoEl.textContent = `ECO: ${eco}`;
            ecoEl.hidden = false;
        } else {
            ecoEl.hidden = true;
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
        // Populate position presets
        fensSelect.replaceChildren();
        for (const [key, fenVal] of Object.entries(board.constructor.assortedFens)) {
            const opt = document.createElement('option');
            opt.value = fenVal;
            opt.textContent = toTitle(key);
            fensSelect.appendChild(opt);
        }
        fensSelect.selectedIndex = 0;

        // Populate board themes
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
        syncUI();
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
            showBanner(ev.detail.status || board.result);
        } else {
            showBanner('');
        }
    });

    board.addEventListener('positionchange', () => {
        syncUI();
    });

    board.addEventListener('resign', (ev) => {
        syncUI();
        const who = ev.detail && ev.detail.player === 'w' ? labels.whiteResigned : labels.blackResigned;
        showBanner(`${who} (${board.result})`);
    });

    // Navigation buttons
    document.getElementById('btn-first').addEventListener('click', () => board.goFirst());
    document.getElementById('btn-prev').addEventListener('click', () => board.goPrev());
    document.getElementById('btn-next').addEventListener('click', () => board.goNext());
    document.getElementById('btn-last').addEventListener('click', () => board.goLast());

    // Board action buttons
    document.getElementById('btn-flip').addEventListener('click', () => board.flip());
    document.getElementById('btn-resign').addEventListener('click', () => {
        if (!board.defined) board.resign(board.activeColor);
    });
    document.getElementById('btn-reset').addEventListener('click', () => {
        const selectedFen = fensSelect.value || undefined;
        board.reset_game(selectedFen);
        showBanner('');
        syncUI();
    });
    document.getElementById('btn-promotion').addEventListener('click', () => board.choosePromotion());

    // Position preset selector
    fensSelect.addEventListener('change', () => {
        if (!fensSelect.value) return;
        board.reset_game(fensSelect.value);
        showBanner('');
        syncUI();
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
        board.reset_game(fen);
        showBanner('');
        syncUI();
    });

    // Keyboard navigation (when not typing in an input/textarea)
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
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPracticeRoom);
} else {
    initPracticeRoom();
}
