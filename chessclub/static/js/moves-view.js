/**
 * Shared tabbed Moves | PGN viewer used by Practice, Library, and Play Lounge.
 * Renders moves in two balanced vertical columns (1..k | k+1..n) with a subtle
 * divider, clickable plies, active-ply highlighting, and formatted game result.
 */

const WHITE_FIGURINES = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' };
const BLACK_FIGURINES = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞' };

export function sanToFigurine(san, isWhite = true) {
    if (!san) return '';
    const map = isWhite ? WHITE_FIGURINES : BLACK_FIGURINES;
    // Replace leading piece letter (e.g. Nf3, Bb5+, Qh4#) and promotion piece (e.g. e8=Q, a1=N+)
    return san
        .replace(/^[KQRBN]/, (ch) => map[ch] || ch)
        .replace(/=([KQRBN])/, (_, ch) => `=${map[ch] || ch}`);
}

export function appendFigurineSan(el, san, isWhite = true) {
    el.textContent = '';
    if (!san) return;
    const map = isWhite ? WHITE_FIGURINES : BLACK_FIGURINES;
    const formatted = sanToFigurine(san, isWhite);
    const figSet = new Set(Object.values(map));
    let buf = '';
    for (const ch of formatted) {
        if (figSet.has(ch)) {
            if (buf) {
                el.appendChild(document.createTextNode(buf));
                buf = '';
            }
            const span = document.createElement('span');
            span.className = 'move-fig';
            span.textContent = ch;
            el.appendChild(span);
        } else {
            buf += ch;
        }
    }
    if (buf) el.appendChild(document.createTextNode(buf));
}

export function formatResultSymbol(res) {
    if (res === '1/2-1/2') return '½ – ½';
    if (res === '1-0') return '1 – 0';
    if (res === '0-1') return '0 – 1';
    return '';
}

export function bindMovesPgnTabs({ tabMovesBtn, tabPgnBtn, movesPaneEl, pgnPaneEl }) {
    if (!tabMovesBtn || !tabPgnBtn || !movesPaneEl || !pgnPaneEl) return;

    const activate = (tab) => {
        const isMoves = tab === 'moves';
        tabMovesBtn.classList.toggle('is-active', isMoves);
        tabMovesBtn.setAttribute('aria-selected', String(isMoves));
        tabPgnBtn.classList.toggle('is-active', !isMoves);
        tabPgnBtn.setAttribute('aria-selected', String(!isMoves));
        movesPaneEl.hidden = !isMoves;
        pgnPaneEl.hidden = isMoves;
    };

    tabMovesBtn.addEventListener('click', () => activate('moves'));
    tabPgnBtn.addEventListener('click', () => activate('pgn'));
}

export function renderMovesColumns(container, { moves = [], currentPly = 0, result = '*', emptyText = 'No moves yet.', onSelectPly }) {
    if (!container) return;
    container.replaceChildren();

    if (!moves || moves.length === 0) {
        const p = document.createElement('p');
        p.className = 'lounge-empty';
        p.textContent = emptyText;
        container.appendChild(p);
        return;
    }

    const totalPairs = Math.ceil(moves.length / 2);
    const splitAt = Math.ceil(totalPairs / 2);
    const resultSym = formatResultSymbol(result);

    const buildColumn = (startPair, endPair) => {
        const col = document.createElement('div');
        col.className = 'moves-col';

        for (let pairIdx = startPair; pairIdx < endPair; pairIdx++) {
            const wIdx = pairIdx * 2;
            const bIdx = wIdx + 1;
            const wPly = wIdx + 1;
            const bPly = bIdx + 1;
            const isLastPair = pairIdx === totalPairs - 1;

            const row = document.createElement('div');
            row.className = 'lounge-move-pair';
            const rowIsCurrent = currentPly === wPly || currentPly === bPly;
            if (isLastPair && resultSym && rowIsCurrent) {
                row.classList.add('is-result-row');
            }

            const num = document.createElement('span');
            num.className = 'lounge-move-num';
            num.textContent = `${pairIdx + 1}.`;
            row.appendChild(num);

            const wBtn = document.createElement('button');
            wBtn.type = 'button';
            wBtn.className = 'lounge-move-btn';
            const wRaw = moves[wIdx] || '';
            appendFigurineSan(wBtn, wRaw, true);
            wBtn.title = wRaw;
            if (currentPly === wPly) wBtn.classList.add('is-current');
            wBtn.addEventListener('click', () => onSelectPly && onSelectPly(wPly));
            row.appendChild(wBtn);

            if (bIdx < moves.length) {
                const bBtn = document.createElement('button');
                bBtn.type = 'button';
                bBtn.className = 'lounge-move-btn';
                const bRaw = moves[bIdx] || '';
                appendFigurineSan(bBtn, bRaw, false);
                bBtn.title = bRaw;
                if (currentPly === bPly) bBtn.classList.add('is-current');
                bBtn.addEventListener('click', () => onSelectPly && onSelectPly(bPly));
                row.appendChild(bBtn);
            } else if (isLastPair && resultSym) {
                const resSpan = document.createElement('span');
                resSpan.className = 'lounge-move-result';
                resSpan.textContent = resultSym;
                row.appendChild(resSpan);
            } else {
                row.appendChild(document.createElement('span'));
            }

            col.appendChild(row);
        }

        // If the game ended on Black's move (even number of plies), append result cleanly
        if (endPair === totalPairs && moves.length % 2 === 0 && resultSym) {
            const resRow = document.createElement('div');
            resRow.className = 'lounge-move-pair is-result-row';
            const sp = document.createElement('span');
            const resSpan = document.createElement('span');
            resSpan.className = 'lounge-move-result';
            resSpan.textContent = resultSym;
            resRow.appendChild(sp);
            resRow.appendChild(resSpan);
            col.appendChild(resRow);
        }

        return col;
    };

    const grid = document.createElement('div');
    grid.className = 'moves-two-col';
    grid.appendChild(buildColumn(0, splitAt));
    if (splitAt < totalPairs) {
        grid.appendChild(buildColumn(splitAt, totalPairs));
    }
    container.appendChild(grid);

    const activeBtn = container.querySelector('.lounge-move-btn.is-current');
    if (activeBtn) {
        // Scroll only within the moves container so the outer page never jumps on mobile
        const btnTop = activeBtn.offsetTop;
        const btnBottom = btnTop + activeBtn.offsetHeight;
        if (btnTop < container.scrollTop) {
            container.scrollTop = btnTop;
        } else if (btnBottom > container.scrollTop + container.clientHeight) {
            container.scrollTop = btnBottom - container.clientHeight;
        }
    }
}
