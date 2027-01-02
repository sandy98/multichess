const toTitle = (str) =>
    str
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/[\-_]+/g, ' ')
        .split(/\s+/g)
        .filter(Boolean)
        .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');

const normalizeUci = (uci) => {
    const s = String(uci || '').trim();
    if (s.length === 5) return s.slice(0, 4) + s[4].toUpperCase();
    return s;
};

function initPuzzlesRoom() {
    const root = document.getElementById('puzzles-root');
    const board = document.getElementById('puzzles-board');
    if (!root || !board) return;

    const loadingEl = document.getElementById('puzzles-loading');
    const diffSelect = document.getElementById('puz-difficulty');
    const themeSelect = document.getElementById('puz-theme');
    const idBadge = document.getElementById('puz-id-badge');
    const ratingBadge = document.getElementById('puz-rating-badge');
    const streakBadge = document.getElementById('puz-streak-badge');
    const solvedBadge = document.getElementById('puz-solved-badge');
    const bannerEl = document.getElementById('puz-status-banner');
    const hintBox = document.getElementById('puz-hint-box');
    const themesWrap = document.getElementById('puz-themes-wrap');
    const btnHint = document.getElementById('btn-puz-hint');
    const btnSolution = document.getElementById('btn-puz-solution');
    const btnNextPuzzle = document.getElementById('btn-next-puzzle');
    const themesSelect = document.getElementById('cbo-themes');

    const L = {
        loading: root.dataset.loading || 'Loading puzzle…',
        notFound: root.dataset.notFound || 'No puzzle found for this filter.',
        findWhite: root.dataset.findWhite || 'White to move — find the best move!',
        findBlack: root.dataset.findBlack || 'Black to move — find the best move!',
        goodMove: root.dataset.goodMove || 'Good move! Keep going…',
        wrongMove: root.dataset.wrongMove || 'Not the best move — try again!',
        solved: root.dataset.solved || 'Puzzle solved!',
        solutionShown: root.dataset.solutionShown || 'Solution shown.',
        hintFrom: root.dataset.hintFrom || 'Hint: move the piece on',
        hintMove: root.dataset.hintMove || 'Hint:',
        ratingLabel: root.dataset.ratingLabel || 'Rating',
        solvedLabel: root.dataset.solvedLabel || 'Solved',
        streakLabel: root.dataset.streakLabel || 'Streak',
    };

    const STATS_KEY = 'chessclub_puzzle_stats';
    const PRACTICE_STATE_KEY = 'chessclub_practice_state';

    let stats = { solved: 0, streak: 0, difficulty: 'intermediate', theme: '' };
    try {
        const raw = sessionStorage.getItem(STATS_KEY);
        if (raw) Object.assign(stats, JSON.parse(raw));
    } catch (_) {}

    const saveStats = () => {
        try {
            sessionStorage.setItem(STATS_KEY, JSON.stringify(stats));
        } catch (_) {}
    };

    const renderStats = () => {
        streakBadge.textContent = `\uD83D\uDD25 ${stats.streak}`;
        streakBadge.title = `${L.streakLabel}: ${stats.streak}`;
        solvedBadge.textContent = `\u2713 ${stats.solved}`;
        solvedBadge.title = `${L.solvedLabel}: ${stats.solved}`;
    };

    const setBanner = (text, kind = 'info') => {
        bannerEl.textContent = text;
        bannerEl.className = `puzzles-banner is-${kind}`;
    };

    const clearHint = () => {
        hintBox.hidden = true;
        hintBox.textContent = '';
        board.unselectSquare();
    };

    let currentPuzzle = null;
    let stepIdx = 0;
    let solverColor = 'w';
    let puzzleDone = false;
    let failedAttempt = false;
    let hintLevel = 0;
    let isProgrammatic = false;
    let pendingTimers = [];
    const recentIds = [];

    const clearTimers = () => {
        for (const t of pendingTimers) clearTimeout(t);
        pendingTimers = [];
    };

    const schedule = (fn, ms) => {
        const t = setTimeout(() => {
            pendingTimers = pendingTimers.filter((x) => x !== t);
            fn();
        }, ms);
        pendingTimers.push(t);
    };

    const revealThemes = () => {
        if (!currentPuzzle || !Array.isArray(currentPuzzle.themes) || !currentPuzzle.themes.length) {
            themesWrap.hidden = true;
            return;
        }
        themesWrap.replaceChildren();
        for (const th of currentPuzzle.themes) {
            const pill = document.createElement('span');
            pill.className = 'oxi-badge puzzles-theme-pill';
            pill.textContent = toTitle(th);
            themesWrap.appendChild(pill);
        }
        themesWrap.hidden = false;
    };

    const playProgrammaticMove = async (uci) => {
        isProgrammatic = true;
        try {
            const norm = normalizeUci(uci);
            await board.move(norm);
            if (window.chessSounds) {
                window.chessSounds.playForSan(board.san, {
                    gameOver: board.defined,
                });
            }
        } finally {
            isProgrammatic = false;
        }
    };

    const loadPuzzle = (puz) => {
        clearTimers();
        clearHint();
        currentPuzzle = puz;
        stepIdx = 0;
        puzzleDone = false;
        failedAttempt = false;
        hintLevel = 0;
        themesWrap.hidden = true;
        themesWrap.replaceChildren();

        if (puz.id) {
            recentIds.push(puz.id);
            if (recentIds.length > 25) recentIds.shift();
            idBadge.textContent = `#${puz.id}`;
            idBadge.hidden = false;
        }
        ratingBadge.textContent = `${L.ratingLabel}: ${puz.rating}`;
        ratingBadge.hidden = false;

        // FEN active color is the opponent playing Moves[0]; solver plays the opposite color
        const fenTurn = (puz.fen.split(' ')[1] || 'w').toLowerCase();
        solverColor = fenTurn === 'w' ? 'b' : 'w';

        board.mode = 'VIEW';
        board.reset_game(puz.fen);
        board.humanPlayer = solverColor;
        board.flipped = solverColor === 'b';
        board.setHeader('White', solverColor === 'w' ? 'You' : 'Opponent');
        board.setHeader('Black', solverColor === 'b' ? 'You' : 'Opponent');

        btnHint.disabled = true;
        btnSolution.disabled = true;
        setBanner(solverColor === 'w' ? L.findWhite : L.findBlack, 'info');

        // Auto-play opponent's setup move Moves[0]
        schedule(async () => {
            if (currentPuzzle !== puz) return;
            await playProgrammaticMove(puz.moves[0]);
            stepIdx = 1;
            board.mode = 'PLAY';
            btnHint.disabled = false;
            btnSolution.disabled = false;
        }, 420);
    };

    const fetchNextPuzzle = async () => {
        clearTimers();
        clearHint();
        board.mode = 'VIEW';
        btnHint.disabled = true;
        btnSolution.disabled = true;
        setBanner(L.loading, 'info');

        const params = new URLSearchParams();
        params.set('difficulty', diffSelect.value || 'any');
        if (themeSelect.value) params.set('theme', themeSelect.value);
        if (recentIds.length) params.set('exclude', recentIds.slice(-15).join(','));

        try {
            const res = await fetch(`/api/puzzles/next?${params.toString()}`, {
                credentials: 'same-origin',
            });
            const data = await res.json();
            if (data && data.ok && data.puzzle) {
                loadPuzzle(data.puzzle);
            } else {
                setBanner(L.notFound, 'err');
            }
        } catch (err) {
            console.error('Failed to load puzzle:', err);
            setBanner(L.notFound, 'err');
        }
    };

    const finishPuzzle = (asSolved) => {
        puzzleDone = true;
        board.mode = 'VIEW';
        btnHint.disabled = true;
        btnSolution.disabled = true;
        clearHint();
        revealThemes();
        if (asSolved) {
            stats.solved += 1;
            if (!failedAttempt) stats.streak += 1;
            saveStats();
            renderStats();
            setBanner(`\u2713 ${L.solved}`, 'ok');
            if (window.chessSounds && typeof window.chessSounds.playOffer === 'function') {
                window.chessSounds.playOffer();
            }
        } else {
            setBanner(L.solutionShown, 'info');
        }
    };

    board.addEventListener('move', (ev) => {
        if (isProgrammatic || !currentPuzzle || puzzleDone) return;
        const played = String(ev.detail?.moveString || '').trim().toLowerCase();
        const expected = String(currentPuzzle.moves[stepIdx] || '').trim().toLowerCase();
        if (!expected) return;

        // Accept exact match or any alternative immediate checkmate
        const isCorrect = played === expected || board.checkmate;
        if (isCorrect) {
            clearHint();
            hintLevel = 0;
            if (window.chessSounds) {
                window.chessSounds.playForSan(board.san, { gameOver: board.defined });
            }
            stepIdx += 1;
            if (stepIdx >= currentPuzzle.moves.length || board.checkmate) {
                finishPuzzle(true);
                return;
            }
            setBanner(L.goodMove, 'ok');
            board.mode = 'VIEW';
            const replyUci = currentPuzzle.moves[stepIdx];
            const puzRef = currentPuzzle;
            schedule(async () => {
                if (currentPuzzle !== puzRef || puzzleDone) return;
                await playProgrammaticMove(replyUci);
                stepIdx += 1;
                if (stepIdx >= currentPuzzle.moves.length) {
                    finishPuzzle(true);
                } else {
                    board.mode = 'PLAY';
                    setBanner(solverColor === 'w' ? L.findWhite : L.findBlack, 'info');
                }
            }, 380);
        } else {
            failedAttempt = true;
            stats.streak = 0;
            saveStats();
            renderStats();
            setBanner(`\u2717 ${L.wrongMove}`, 'err');
            if (window.chessSounds && typeof window.chessSounds.playWrong === 'function') {
                window.chessSounds.playWrong();
            }
            board.mode = 'VIEW';
            const puzRef = currentPuzzle;
            schedule(() => {
                if (currentPuzzle !== puzRef || puzzleDone) return;
                board.undo(1);
                board.mode = 'PLAY';
            }, 480);
        }
    });

    btnHint.addEventListener('click', () => {
        if (!currentPuzzle || puzzleDone || stepIdx >= currentPuzzle.moves.length) return;
        const expected = currentPuzzle.moves[stepIdx];
        const fromSq = expected.slice(0, 2);
        const toSq = expected.slice(2, 4);
        hintLevel = Math.min(2, hintLevel + 1);
        const sqEl = board.shadowRoot?.querySelector(`.board .square[data-san="${fromSq}"]`);
        if (sqEl) {
            board.unselectSquare();
            board.selectSquare(sqEl);
        }
        hintBox.textContent =
            hintLevel === 1
                ? `${L.hintFrom} ${fromSq.toUpperCase()}`
                : `${L.hintMove} ${fromSq.toUpperCase()} \u2192 ${toSq.toUpperCase()}`;
        hintBox.hidden = false;
    });

    btnSolution.addEventListener('click', () => {
        if (!currentPuzzle || puzzleDone) return;
        failedAttempt = true;
        stats.streak = 0;
        saveStats();
        renderStats();
        clearHint();
        board.mode = 'VIEW';
        btnHint.disabled = true;
        btnSolution.disabled = true;

        const puzRef = currentPuzzle;
        const stepNext = async () => {
            if (currentPuzzle !== puzRef) return;
            if (stepIdx >= currentPuzzle.moves.length) {
                finishPuzzle(false);
                return;
            }
            await playProgrammaticMove(currentPuzzle.moves[stepIdx]);
            stepIdx += 1;
            if (stepIdx >= currentPuzzle.moves.length) {
                finishPuzzle(false);
            } else {
                schedule(stepNext, 520);
            }
        };
        stepNext();
    });

    btnNextPuzzle.addEventListener('click', () => fetchNextPuzzle());

    diffSelect.addEventListener('change', () => {
        stats.difficulty = diffSelect.value;
        saveStats();
        fetchNextPuzzle();
    });
    themeSelect.addEventListener('change', () => {
        stats.theme = themeSelect.value;
        saveStats();
        fetchNextPuzzle();
    });

    // Navigation & board controls
    document.getElementById('btn-first').addEventListener('click', () => board.goFirst());
    document.getElementById('btn-prev').addEventListener('click', () => board.goPrev());
    document.getElementById('btn-next').addEventListener('click', () => board.goNext());
    document.getElementById('btn-last').addEventListener('click', () => board.goLast());
    document.getElementById('btn-flip').addEventListener('click', () => board.flip());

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
                        sfColor: solverColor,
                        selectedPreset: '',
                    })
                );
            } catch (_) {}
        }
        window.location.href = '/practice';
    });

    themesSelect.addEventListener('change', (ev) => {
        const nextTheme = ev.target.value;
        board.theme = nextTheme;
        try {
            localStorage.setItem('chessclub_board_theme', nextTheme);
        } catch (_) {}
        fetch(`/set-board-theme/${encodeURIComponent(nextTheme)}`, { credentials: 'same-origin' }).catch(() => {});
    });

    const onBoardReady = () => {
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

        if (stats.difficulty) diffSelect.value = stats.difficulty;
        if (stats.theme) themeSelect.value = stats.theme;
        renderStats();

        loadingEl.style.display = 'none';
        board.style.display = 'flex';

        fetchNextPuzzle();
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
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPuzzlesRoom);
} else {
    initPuzzlesRoom();
}
