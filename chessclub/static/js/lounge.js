import { bindMovesPgnTabs, renderMovesColumns } from '/js/moves-view.js';

const PRACTICE_STATE_KEY = 'chessclub_practice_state';

const toTitle = (str) =>
    str
        .replace(/[\-_]+/g, ' ')
        .split(/\s+/g)
        .filter(Boolean)
        .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');

function formatClock(ms, isTimed) {
    if (!isTimed) return '∞';
    const clamped = Math.max(0, Math.floor(ms));
    const totalSec = Math.floor(clamped / 1000);
    if (totalSec >= 86400) {
        const days = Math.floor(totalSec / 86400);
        const hours = Math.floor((totalSec % 86400) / 3600);
        return `${days}d ${hours}h`;
    }
    if (totalSec >= 3600) {
        const hours = Math.floor(totalSec / 3600);
        const mins = Math.floor((totalSec % 3600) / 60);
        return `${hours}h ${String(mins).padStart(2, '0')}m`;
    }
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    if (clamped < 20000) {
        const tenths = Math.floor((clamped % 1000) / 100);
        return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function initPlayLounge() {
    const root = document.getElementById('lounge-root');
    const board = document.getElementById('lounge-board');
    if (!root || !board) return;

    const L = {
        connecting: root.dataset.connecting || 'Connecting…',
        connected: root.dataset.connected || 'Live',
        reconnecting: root.dataset.reconnecting || 'Reconnecting…',
        online: root.dataset.online || 'Online',
        tcUntimed: root.dataset.tcUntimed || 'Untimed',
        tc1d: root.dataset.tc1d || '1 day / move',
        tc2d: root.dataset.tc2d || '2 days / move',
        tc3d: root.dataset.tc3d || '3 days / move',
        tc7d: root.dataset.tc7d || '7 days / move',
        colorRandom: root.dataset.colorRandom || 'Random',
        colorWhite: root.dataset.colorWhite || 'White',
        colorBlack: root.dataset.colorBlack || 'Black',
        noTables: root.dataset.noTables || 'No active tables yet.',
        statusWaiting: root.dataset.statusWaiting || 'Waiting',
        statusPlaying: root.dataset.statusPlaying || 'Live',
        statusFinished: root.dataset.statusFinished || 'Finished',
        join: root.dataset.join || 'Join',
        rejoin: root.dataset.rejoin || 'Rejoin',
        watch: root.dataset.watch || 'Watch',
        cancel: root.dataset.cancel || 'Cancel',
        enter: root.dataset.enter || 'Enter',
        waitingOpponent: root.dataset.waitingOpponent || 'Waiting for an opponent…',
        yourTurn: root.dataset.yourTurn || 'Your turn',
        opponentTurn: root.dataset.opponentTurn || "Opponent's turn",
        spectating: root.dataset.spectating || 'Spectating',
        spectators: root.dataset.spectators || 'Spectators',
        offerDraw: root.dataset.offerDraw || 'Offer Draw',
        drawSent: root.dataset.drawSent || 'Draw offered…',
        drawIncoming: root.dataset.drawIncoming || 'Opponent offers a draw.',
        drawDeclined: root.dataset.drawDeclined || 'Draw offer declined.',
        rematch: root.dataset.rematch || 'Rematch',
        rematchSent: root.dataset.rematchSent || 'Rematch requested…',
        rematchIncoming: root.dataset.rematchIncoming || 'Opponent wants a rematch!',
        chatEmpty: root.dataset.chatEmpty || 'No messages yet.',
        noMoves: root.dataset.noMoves || 'No moves yet.',
        noRecentGames: root.dataset.noRecentGames || 'No completed games yet.',
        moves: root.dataset.moves || 'moves',
        openPractice: root.dataset.openPractice || 'Open in Practice',
        copyPgn: root.dataset.copyPgn || 'Copy PGN',
        copied: root.dataset.copied || 'Copied!',
        whiteToMove: root.dataset.whiteToMove || 'White to move',
        blackToMove: root.dataset.blackToMove || 'Black to move',
        reasons: {
            checkmate: root.dataset.reasonCheckmate || 'Checkmate',
            timeout: root.dataset.reasonTimeout || 'Time out',
            white_resigned: root.dataset.reasonWhiteResigned || 'White resigned',
            black_resigned: root.dataset.reasonBlackResigned || 'Black resigned',
            draw_agreement: root.dataset.reasonDrawAgreement || 'Draw by agreement',
            stalemate: root.dataset.reasonStalemate || 'Stalemate',
            low_material: root.dataset.reasonLowMaterial || 'Insufficient material',
            repetition: root.dataset.reasonRepetition || 'Repetition',
            '50_moves': root.dataset.reason50Moves || '50-move rule',
        },
        tableNotFound: root.dataset.tableNotFound || 'Table not found.',
        tableCancelled: root.dataset.tableCancelled || 'Table was cancelled.',
        rated: root.dataset.rated || 'Rated',
        casual: root.dataset.casual || 'Casual',
        ratedGuestHint: root.dataset.ratedGuestHint || 'Sign in to play rated games.',
        ratedUntimedHint: root.dataset.ratedUntimedHint || 'Untimed games are always casual.',
        ratedRequiresAccount: root.dataset.ratedRequiresAccount || 'Only signed-in members can join rated games.',
    };
    const isAuthenticated = root.dataset.isAuthenticated === '1';

    // Header & views
    const wsStatusEl = document.getElementById('lounge-ws-status');
    const onlineBadgeEl = document.getElementById('lounge-online-badge');
    const btnBackLobby = document.getElementById('btn-back-lobby');
    const toastEl = document.getElementById('lounge-toast');
    const lobbyView = document.getElementById('lounge-lobby-view');
    const tableView = document.getElementById('lounge-table-view');

    // Lobby elements
    const createForm = document.getElementById('create-table-form');
    const tcSelect = document.getElementById('tc-select');
    const colorSelect = document.getElementById('color-select');
    const ratedToggle = document.getElementById('rated-toggle');
    const ratedHintEl = document.getElementById('rated-hint');
    const tablesListEl = document.getElementById('lounge-tables-list');
    const tablesCountEl = document.getElementById('lounge-tables-count');
    const lobbyChatLog = document.getElementById('lobby-chat-log');
    const lobbyChatForm = document.getElementById('lobby-chat-form');
    const lobbyChatInput = document.getElementById('lobby-chat-input');
    const recentGamesList = document.getElementById('recent-games-list');

    // Table elements
    const loadingEl = document.getElementById('lounge-loading');
    const playerTopIcon = document.getElementById('player-top-icon');
    const playerTopFlag = document.getElementById('player-top-flag');
    const playerTopName = document.getElementById('player-top-name');
    const playerTopElo = document.getElementById('player-top-elo');
    const playerTopDelta = document.getElementById('player-top-delta');
    const clockTopEl = document.getElementById('clock-top');
    const playerBottomIcon = document.getElementById('player-bottom-icon');
    const playerBottomFlag = document.getElementById('player-bottom-flag');
    const playerBottomName = document.getElementById('player-bottom-name');
    const playerBottomElo = document.getElementById('player-bottom-elo');
    const playerBottomDelta = document.getElementById('player-bottom-delta');
    const clockBottomEl = document.getElementById('clock-bottom');

    const tcBadgeEl = document.getElementById('table-tc-badge');
    const ratedBadgeEl = document.getElementById('table-rated-badge');
    const roleBadgeEl = document.getElementById('table-role-badge');
    const ecoBadgeEl = document.getElementById('table-eco');
    const spectatorsBadgeEl = document.getElementById('table-spectators-badge');
    const bannerEl = document.getElementById('lounge-banner');
    const waitingActionsEl = document.getElementById('waiting-actions');
    const drawOfferBar = document.getElementById('draw-offer-bar');
    const rematchOfferBar = document.getElementById('rematch-offer-bar');
    const pgnEl = document.getElementById('lounge-pgn');
    const tabMovesBtn = document.getElementById('tab-moves');
    const tabPgnBtn = document.getElementById('tab-pgn');
    const movesPaneEl = document.getElementById('lounge-moves-pane');
    const pgnPaneEl = document.getElementById('lounge-pgn-pane');
    const btnBoardSettings = document.getElementById('btn-board-settings');
    const settingsPanelEl = document.getElementById('lounge-settings-panel');
    const playingActionsEl = document.getElementById('playing-actions');
    const finishedActionsEl = document.getElementById('finished-actions');
    const btnOfferDraw = document.getElementById('btn-offer-draw');
    const btnResign = document.getElementById('btn-resign');
    const btnRematch = document.getElementById('btn-rematch');
    const btnOpenPractice = document.getElementById('btn-open-practice');
    const btnShareLink = document.getElementById('btn-share-link');
    const btnCancelTable = document.getElementById('btn-cancel-table');
    const btnAcceptDraw = document.getElementById('btn-accept-draw');
    const btnDeclineDraw = document.getElementById('btn-decline-draw');
    const btnAcceptRematch = document.getElementById('btn-accept-rematch');
    const btnPromotion = document.getElementById('btn-promotion');
    const themesSelect = document.getElementById('cbo-themes');
    const tableChatLog = document.getElementById('table-chat-log');
    const tableChatForm = document.getElementById('table-chat-form');
    const tableChatInput = document.getElementById('table-chat-input');
    const resignDialog = document.getElementById('resign-dialog');
    const resignConfirmYes = document.getElementById('resign-confirm-yes');
    const resignConfirmNo = document.getElementById('resign-confirm-no');

    // Runtime state
    let ws = null;
    let reconnectDelay = 1000;
    let reconnectTimer = null;
    let me = null;
    let currentTable = null;
    let myRole = 'spectator'; // 'w' | 'b' | 'spectator'
    let boardReady = false;
    let pendingTableState = null;
    let applyingRemoteMove = false;
    let orientedForKey = null; // `${tableId}:${status}:${myRole}`
    let toastTimer = null;

    // Synchronized clock baseline
    let clockWhiteBaseMs = 0;
    let clockBlackBaseMs = 0;
    let clockSyncedAt = performance.now();

    let initialDeepLinkTable = (root.dataset.initialTable || '').trim();

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    const showToast = (msg, ms = 3200) => {
        if (!toastEl) return;
        toastEl.textContent = msg;
        toastEl.hidden = false;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toastEl.hidden = true;
            toastTimer = null;
        }, ms);
    };

    const flashCopied = (btn) => {
        const original = btn.textContent;
        btn.textContent = L.copied;
        setTimeout(() => {
            btn.textContent = original;
        }, 1200);
    };

    const setUrlTableParam = (tableId) => {
        try {
            const url = new URL(window.location.href);
            if (tableId) {
                url.searchParams.set('table', tableId);
            } else {
                url.searchParams.delete('table');
            }
            window.history.replaceState({}, '', url.pathname + url.search);
        } catch (_) {}
    };

    const formatReason = (reason) => {
        if (!reason) return '';
        const key = reason.toLowerCase().trim();
        if (L.reasons[key]) return L.reasons[key];
        if (key.includes('mate')) return L.reasons.checkmate;
        if (key.includes('stalemate')) return L.reasons.stalemate;
        if (key.includes('low') || key.includes('material')) return L.reasons.low_material;
        if (key.includes('repetition')) return L.reasons.repetition;
        if (key.includes('50') || key.includes('75')) return L.reasons['50_moves'];
        if (key.includes('time')) return L.reasons.timeout;
        if (key.includes('draw')) return L.reasons.draw_agreement;
        return reason;
    };

    const classifyBoardReason = () => {
        if (board.checkmate) return 'checkmate';
        if (board.stalemate) return 'stalemate';
        if (board.lowmaterial) return 'low_material';
        if (board.fiveFoldRepetition || board.threeFoldRepetition) return 'repetition';
        if (board.seventyfiveMovesRule || board.fiftyMovesRule) return '50_moves';
        return board.reason || 'draw_agreement';
    };

    const POSTAL_CONTROLS = new Set(['1d', '2d', '3d', '7d']);
    const tcLabel = (tc) => {
        if (tc === '1d') return L.tc1d;
        if (tc === '2d') return L.tc2d;
        if (tc === '3d') return L.tc3d;
        if (tc === '7d') return L.tc7d;
        if (tc === 'untimed') return L.tcUntimed;
        return tc;
    };

    const formatEloDelta = (delta) => {
        const n = Number(delta || 0);
        if (n > 0) return `+${n}`;
        if (n < 0) return `${n}`;
        return '±0';
    };

    const createDeltaSpan = (delta) => {
        const n = Number(delta || 0);
        const span = document.createElement('span');
        span.className = `lounge-elo-delta ${n > 0 ? 'is-pos' : n < 0 ? 'is-neg' : 'is-zero'}`;
        span.textContent = formatEloDelta(n);
        return span;
    };

    let userWantsRated = isAuthenticated;
    const syncRatedControl = () => {
        if (!ratedToggle) return;
        const guest = !isAuthenticated || (me && me.is_guest);
        if (guest) {
            ratedToggle.checked = false;
            ratedToggle.disabled = true;
            if (ratedHintEl) {
                ratedHintEl.textContent = L.ratedGuestHint;
                ratedHintEl.hidden = false;
            }
            return;
        }
        if (tcSelect && tcSelect.value === 'untimed') {
            ratedToggle.checked = false;
            ratedToggle.disabled = true;
            if (ratedHintEl) {
                ratedHintEl.textContent = L.ratedUntimedHint;
                ratedHintEl.hidden = false;
            }
            return;
        }
        ratedToggle.disabled = false;
        ratedToggle.checked = userWantsRated;
        if (ratedHintEl) {
            ratedHintEl.hidden = true;
        }
    };

    const setBanner = (text, { flash = false } = {}) => {
        bannerEl.classList.remove('is-flashing');
        if (!text) {
            bannerEl.textContent = '';
            bannerEl.classList.add('is-empty');
        } else {
            bannerEl.textContent = text;
            bannerEl.classList.remove('is-empty');
            if (flash) {
                void bannerEl.offsetWidth;
                bannerEl.classList.add('is-flashing');
            }
        }
    };

    const wsSend = (payload) => {
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(payload));
        }
    };

    const showView = (view) => {
        const inTable = view === 'table';
        lobbyView.hidden = inTable;
        tableView.hidden = !inTable;
        btnBackLobby.hidden = !inTable;
    };

    const parsePgnHeaders = (pgnText) => {
        const headers = {};
        if (!pgnText || typeof pgnText !== 'string') return headers;
        for (const line of pgnText.split(/\r?\n/)) {
            const trimmed = line.trim();
            if (!trimmed) break;
            const m = trimmed.match(/^\[([A-Za-z0-9_]+)\s+"([^"]*)"\]$/);
            if (m) headers[m[1]] = m[2];
        }
        return headers;
    };

    const openSavedGameInPractice = async (gameId) => {
        try {
            const res = await fetch(`/api/lounge/games/${encodeURIComponent(gameId)}`, {
                credentials: 'same-origin',
            });
            const data = await res.json();
            if (!data || data.error) return;
            const headers = parsePgnHeaders(data.pgn);
            if (!headers.Event) headers.Event = '4Knights Play Lounge';
            if (!headers.Site) headers.Site = '4Knights';
            if (!headers.White && data.white) headers.White = data.white;
            if (!headers.Black && data.black) headers.Black = data.black;
            if (!headers.TimeControl && data.time_control) headers.TimeControl = data.time_control;
            if (!headers.Result && data.result) headers.Result = data.result;
            if (!headers.ECO && data.eco) headers.ECO = data.eco;

            sessionStorage.setItem(
                PRACTICE_STATE_KEY,
                JSON.stringify({
                    game: {
                        initialFen: data.initial_fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
                        moves: Array.isArray(data.moves) ? data.moves : [],
                        headers,
                        white: headers.White || data.white || 'White',
                        black: headers.Black || data.black || 'Black',
                        resigned:
                            data.reason === 'white_resigned'
                                ? 'w'
                                : data.reason === 'black_resigned'
                                ? 'b'
                                : '',
                        forfeited:
                            data.reason === 'timeout'
                                ? data.result === '0-1'
                                    ? 'w'
                                    : 'b'
                                : '',
                        currentPosition: Array.isArray(data.moves) ? data.moves.length : 0,
                        flipped: false,
                    },
                    vsStockfish: false,
                    sfLevel: '300',
                    sfColor: 'w',
                    selectedPreset: '',
                })
            );
            window.location.href = '/practice';
        } catch (err) {
            console.error('Could not open saved game in practice:', err);
        }
    };

    // ------------------------------------------------------------------
    // Chat Rendering
    // ------------------------------------------------------------------

    const createChatItem = (msg) => {
        const row = document.createElement('div');
        row.className = 'lounge-chat-item';

        const meta = document.createElement('span');
        meta.className = 'lounge-chat-meta';

        const timeSpan = document.createElement('span');
        timeSpan.className = 'lounge-chat-time';
        timeSpan.textContent = msg.ts || '';

        const authorSpan = document.createElement('strong');
        authorSpan.className = 'lounge-chat-author';
        const rolePrefix = msg.role === 'w' ? '♙ ' : msg.role === 'b' ? '♟ ' : '';
        authorSpan.textContent = `${rolePrefix}${msg.author || ''}`;

        meta.appendChild(timeSpan);
        meta.appendChild(authorSpan);

        const body = document.createElement('span');
        body.className = 'lounge-chat-text';
        body.textContent = msg.text || '';

        row.appendChild(meta);
        row.appendChild(body);
        return row;
    };

    const renderChatList = (container, messages) => {
        container.replaceChildren();
        if (!messages || messages.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'lounge-empty';
            empty.textContent = L.chatEmpty;
            container.appendChild(empty);
            return;
        }
        for (const m of messages) {
            container.appendChild(createChatItem(m));
        }
        container.scrollTop = container.scrollHeight;
    };

    const appendChatMessage = (container, msg) => {
        const empty = container.querySelector('.lounge-empty');
        if (empty) empty.remove();
        container.appendChild(createChatItem(msg));
        while (container.children.length > 100) {
            container.firstElementChild.remove();
        }
        container.scrollTop = container.scrollHeight;
    };

    // ------------------------------------------------------------------
    // Lobby Rendering
    // ------------------------------------------------------------------

    const renderLobby = (lobbyData) => {
        if (!lobbyData) return;
        const count = Number(lobbyData.online_count || 0);
        onlineBadgeEl.textContent = `● ${count} ${L.online}`;

        const tables = Array.isArray(lobbyData.tables) ? lobbyData.tables : [];
        tablesCountEl.textContent = String(tables.length);
        tablesListEl.replaceChildren();

        if (tables.length === 0) {
            const p = document.createElement('p');
            p.className = 'lounge-empty';
            p.textContent = L.noTables;
            tablesListEl.appendChild(p);
            return;
        }

        const myKey = me ? me.key : null;

        for (const t of tables) {
            const card = document.createElement('div');
            card.className = `lounge-table-row is-${t.status}`;

            const info = document.createElement('div');
            info.className = 'lounge-table-row-info';

            const title = document.createElement('div');
            title.className = 'lounge-table-row-title';
            if (t.status === 'waiting') {
                const colorIcon =
                    t.creator_color_pref === 'w'
                        ? '♙'
                        : t.creator_color_pref === 'b'
                        ? '♟'
                        : '♞';
                const iconSpan = document.createElement('span');
                iconSpan.textContent = `${colorIcon} `;
                const userSpan = document.createElement('span');
                userSpan.textContent = t.creator_name || '?';
                title.appendChild(iconSpan);
                title.appendChild(userSpan);
                if (window.hydrateUserInfo && t.creator_key) {
                    window.hydrateUserInfo(userSpan, t.creator_key);
                }
            } else {
                const wName = t.white ? t.white.name : '?';
                const bName = t.black ? t.black.name : '?';
                const wWrap = document.createElement('span');
                wWrap.textContent = `♙ ${wName}`;
                const vsSpan = document.createElement('span');
                vsSpan.className = 'lounge-vs-sep';
                vsSpan.textContent = ' vs ';
                const bWrap = document.createElement('span');
                bWrap.textContent = `♟ ${bName}`;
                title.appendChild(wWrap);
                title.appendChild(vsSpan);
                title.appendChild(bWrap);
                if (window.hydrateUserInfo) {
                    if (t.white && t.white.key) window.hydrateUserInfo(wWrap, t.white.key);
                    if (t.black && t.black.key) window.hydrateUserInfo(bWrap, t.black.key);
                }
            }

            const badges = document.createElement('div');
            badges.className = 'lounge-table-row-badges';

            const tcB = document.createElement('span');
            tcB.className = 'oxi-badge';
            tcB.textContent = tcLabel(t.time_control);
            badges.appendChild(tcB);

            const rB = document.createElement('span');
            rB.className = `oxi-badge ${t.rated ? 'lounge-pill-rated' : 'lounge-pill-casual'}`;
            rB.textContent = t.rated ? `★ ${L.rated}` : L.casual;
            badges.appendChild(rB);

            const stB = document.createElement('span');
            stB.className = `oxi-badge lounge-pill-${t.status}`;
            stB.textContent = t.status === 'waiting' ? L.statusWaiting : L.statusPlaying;
            badges.appendChild(stB);

            if (t.status === 'playing') {
                const mvB = document.createElement('span');
                mvB.className = 'lounge-row-meta';
                const fullMoves = Math.ceil((t.moves_count || 0) / 2);
                mvB.textContent = `${fullMoves} ${L.moves}`;
                badges.appendChild(mvB);

                if (t.spectator_count > 0) {
                    const spB = document.createElement('span');
                    spB.className = 'lounge-row-meta';
                    spB.textContent = `👁 ${t.spectator_count}`;
                    badges.appendChild(spB);
                }
            }

            info.appendChild(title);
            info.appendChild(badges);

            const actions = document.createElement('div');
            actions.className = 'actions';

            const isCreator = myKey && t.creator_key === myKey;
            const isSeated =
                myKey &&
                ((t.white && t.white.key === myKey) || (t.black && t.black.key === myKey));

            if (t.status === 'waiting') {
                if (isCreator) {
                    const enterBtn = document.createElement('button');
                    enterBtn.type = 'button';
                    enterBtn.className = 'btn btn-accent btn-sm';
                    enterBtn.textContent = L.enter;
                    enterBtn.addEventListener('click', () => {
                        wsSend({ type: 'join_table', table_id: t.id });
                    });
                    const cancelBtn = document.createElement('button');
                    cancelBtn.type = 'button';
                    cancelBtn.className = 'btn btn-danger btn-sm';
                    cancelBtn.textContent = L.cancel;
                    cancelBtn.addEventListener('click', () => {
                        wsSend({ type: 'cancel_table', table_id: t.id });
                    });
                    actions.appendChild(enterBtn);
                    actions.appendChild(cancelBtn);
                } else {
                    const joinBtn = document.createElement('button');
                    joinBtn.type = 'button';
                    joinBtn.className = 'btn btn-sm';
                    joinBtn.textContent = L.join;
                    const guestBlocked = Boolean(t.rated && (!isAuthenticated || (me && me.is_guest)));
                    if (guestBlocked) {
                        joinBtn.disabled = true;
                        joinBtn.title = L.ratedRequiresAccount;
                    } else {
                        joinBtn.addEventListener('click', () => {
                            wsSend({ type: 'join_table', table_id: t.id });
                        });
                    }
                    actions.appendChild(joinBtn);
                }
            } else if (t.status === 'playing') {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = isSeated ? 'btn btn-sm' : 'btn btn-accent btn-sm';
                btn.textContent = isSeated ? L.rejoin : L.watch;
                btn.addEventListener('click', () => {
                    wsSend({ type: isSeated ? 'join_table' : 'spectate_table', table_id: t.id });
                });
                actions.appendChild(btn);
            }

            card.appendChild(info);
            card.appendChild(actions);
            tablesListEl.appendChild(card);
        }
    };

    const renderRecentGames = (games) => {
        recentGamesList.replaceChildren();
        if (!games || games.length === 0) {
            const p = document.createElement('p');
            p.className = 'lounge-empty';
            p.textContent = L.noRecentGames;
            recentGamesList.appendChild(p);
            return;
        }

        for (const g of games) {
            const row = document.createElement('div');
            row.className = 'lounge-recent-row';

            const info = document.createElement('div');
            info.className = 'lounge-recent-info';

            const match = document.createElement('div');
            match.className = 'lounge-recent-match';
            const wSpan = document.createElement('span');
            wSpan.textContent = `♙ ${g.white}`;
            const vsSpan = document.createElement('span');
            vsSpan.className = 'lounge-vs-sep';
            vsSpan.textContent = ' vs ';
            const bSpan = document.createElement('span');
            bSpan.textContent = `♟ ${g.black}`;
            match.appendChild(wSpan);
            if (g.rated) {
                match.appendChild(createDeltaSpan(g.white_elo_variation));
            }
            match.appendChild(vsSpan);
            match.appendChild(bSpan);
            if (g.rated) {
                match.appendChild(createDeltaSpan(g.black_elo_variation));
            }
            if (window.hydrateUserInfo) {
                if (g.white_key) window.hydrateUserInfo(wSpan, g.white_key);
                if (g.black_key) window.hydrateUserInfo(bSpan, g.black_key);
            }

            const sub = document.createElement('div');
            sub.className = 'lounge-recent-sub';

            const resBadge = document.createElement('span');
            resBadge.className = 'oxi-badge';
            resBadge.textContent = g.result || '*';
            sub.appendChild(resBadge);

            if (g.rated) {
                const rBadge = document.createElement('span');
                rBadge.className = 'oxi-badge lounge-pill-rated';
                rBadge.textContent = `★ ${L.rated}`;
                sub.appendChild(rBadge);
            }

            const tcB = document.createElement('span');
            tcB.className = 'lounge-row-meta';
            tcB.textContent = tcLabel(g.time_control);
            sub.appendChild(tcB);

            if (g.eco && g.eco !== '?') {
                const ecoB = document.createElement('span');
                ecoB.className = 'lounge-row-meta';
                ecoB.textContent = g.eco;
                sub.appendChild(ecoB);
            }

            if (g.reason) {
                const rsn = document.createElement('span');
                rsn.className = 'lounge-row-meta';
                rsn.textContent = formatReason(g.reason);
                sub.appendChild(rsn);
            }

            info.appendChild(match);
            info.appendChild(sub);

            const actions = document.createElement('div');
            actions.className = 'actions';

            const openBtn = document.createElement('button');
            openBtn.type = 'button';
            openBtn.className = 'btn btn-accent btn-sm';
            openBtn.textContent = L.openPractice;
            openBtn.addEventListener('click', () => openSavedGameInPractice(g.id));
            actions.appendChild(openBtn);

            row.appendChild(info);
            row.appendChild(actions);
            recentGamesList.appendChild(row);
        }
    };

    // ------------------------------------------------------------------
    // Live Table Rendering & Clocks
    // ------------------------------------------------------------------

    const syncClockBaselines = (whiteMs, blackMs) => {
        clockWhiteBaseMs = Number(whiteMs || 0);
        clockBlackBaseMs = Number(blackMs || 0);
        clockSyncedAt = performance.now();
        renderClocks();
    };

    const getLiveClocks = () => {
        if (!currentTable || !currentTable.is_timed) {
            return { w: 0, b: 0 };
        }
        let w = clockWhiteBaseMs;
        let b = clockBlackBaseMs;
        if (currentTable.status === 'playing' && currentTable.clock_running !== false) {
            const elapsed = Math.max(0, performance.now() - clockSyncedAt);
            if (currentTable.turn === 'w') {
                w = Math.max(0, w - elapsed);
            } else {
                b = Math.max(0, b - elapsed);
            }
        }
        return { w, b };
    };

    const renderPlayerSlot = (iconEl, flagEl, nameEl, eloEl, deltaEl, player, color, deltaValue) => {
        iconEl.classList.toggle('is-white', color === 'w');
        iconEl.classList.toggle('is-black', color === 'b');

        if (player && !player.is_guest && player.avatar_src) {
            iconEl.classList.add('has-photo');
            iconEl.replaceChildren();
            const img = document.createElement('img');
            img.className = 'lounge-avatar-img';
            img.src = player.avatar_src;
            img.alt = player.name || '';
            iconEl.appendChild(img);
        } else {
            iconEl.classList.remove('has-photo');
            iconEl.textContent = color === 'w' ? '♘' : '♞';
        }

        if (flagEl) {
            if (player && !player.is_guest && player.country_flag_svg) {
                flagEl.innerHTML = player.country_flag_svg;
                flagEl.title = player.country_name || player.country_code || '';
                flagEl.hidden = false;
            } else {
                flagEl.innerHTML = '';
                flagEl.title = '';
                flagEl.hidden = true;
            }
        }

        nameEl.textContent = player ? player.name : '—';

        if (eloEl) {
            if (player && !player.is_guest && player.elo) {
                eloEl.textContent = `(${player.elo})`;
                eloEl.hidden = false;
            } else {
                eloEl.textContent = '';
                eloEl.hidden = true;
            }
        }

        if (deltaEl) {
            if (deltaValue !== null && deltaValue !== undefined && player && !player.is_guest) {
                const n = Number(deltaValue || 0);
                deltaEl.textContent = formatEloDelta(n);
                deltaEl.classList.remove('is-pos', 'is-neg', 'is-zero');
                deltaEl.classList.add(n > 0 ? 'is-pos' : n < 0 ? 'is-neg' : 'is-zero');
                deltaEl.hidden = false;
            } else {
                deltaEl.textContent = '';
                deltaEl.hidden = true;
            }
        }
    };

    const renderPlayerBars = () => {
        if (!currentTable) return;
        const flipped = boardReady ? board.flipped : myRole === 'b';
        const topColor = flipped ? 'w' : 'b';
        const bottomColor = flipped ? 'b' : 'w';

        const topPlayer = topColor === 'w' ? currentTable.white : currentTable.black;
        const bottomPlayer = bottomColor === 'w' ? currentTable.white : currentTable.black;

        const showDelta = currentTable.status === 'finished' && Boolean(currentTable.rated);
        const topDelta = showDelta
            ? topColor === 'w'
                ? currentTable.white_elo_variation
                : currentTable.black_elo_variation
            : null;
        const bottomDelta = showDelta
            ? bottomColor === 'w'
                ? currentTable.white_elo_variation
                : currentTable.black_elo_variation
            : null;

        renderPlayerSlot(playerTopIcon, playerTopFlag, playerTopName, playerTopElo, playerTopDelta, topPlayer, topColor, topDelta);
        renderPlayerSlot(playerBottomIcon, playerBottomFlag, playerBottomName, playerBottomElo, playerBottomDelta, bottomPlayer, bottomColor, bottomDelta);

        renderClocks();
    };

    const renderClocks = () => {
        if (!currentTable) return;
        const isTimed = Boolean(currentTable.is_timed);
        const flipped = boardReady ? board.flipped : myRole === 'b';
        const topColor = flipped ? 'w' : 'b';
        const bottomColor = flipped ? 'b' : 'w';
        const { w, b } = getLiveClocks();

        const topMs = topColor === 'w' ? w : b;
        const bottomMs = bottomColor === 'w' ? w : b;

        clockTopEl.textContent = formatClock(topMs, isTimed);
        clockBottomEl.textContent = formatClock(bottomMs, isTimed);

        const isPlaying = currentTable.status === 'playing';
        clockTopEl.classList.toggle('is-active', isPlaying && currentTable.turn === topColor);
        clockBottomEl.classList.toggle('is-active', isPlaying && currentTable.turn === bottomColor);

        clockTopEl.classList.toggle('is-low', isPlaying && isTimed && topMs < 30000);
        clockBottomEl.classList.toggle('is-low', isPlaying && isTimed && bottomMs < 30000);
    };

    setInterval(() => {
        if (currentTable && currentTable.status === 'playing' && currentTable.is_timed) {
            renderClocks();
        }
    }, 100);

    const renderMovesList = () => {
        const moves = ((currentTable && currentTable.moves) || []).map((m) => m.san || m.uci || '');
        const currentPly = boardReady ? board.currentPosition : moves.length;
        const result = (currentTable && currentTable.result) || (boardReady ? board.result : '*');
        renderMovesColumns(movesPaneEl, {
            moves,
            currentPly,
            result,
            emptyText: L.noMoves,
            onSelectPly: (ply) => {
                if (boardReady) board.goTo(ply);
            },
        });
    };

    const updateTableChrome = ({ flashBanner = false } = {}) => {
        if (!currentTable) return;
        const t = currentTable;
        const isPlayer = myRole === 'w' || myRole === 'b';

        tcBadgeEl.textContent = tcLabel(t.time_control);

        if (ratedBadgeEl) {
            ratedBadgeEl.textContent = t.rated ? `★ ${L.rated}` : L.casual;
            ratedBadgeEl.classList.toggle('lounge-pill-rated', Boolean(t.rated));
            ratedBadgeEl.classList.toggle('lounge-pill-casual', !t.rated);
            ratedBadgeEl.hidden = false;
        }

        if (myRole === 'w') {
            roleBadgeEl.textContent = `♙ ${L.colorWhite}`;
            roleBadgeEl.hidden = false;
        } else if (myRole === 'b') {
            roleBadgeEl.textContent = `♟ ${L.colorBlack}`;
            roleBadgeEl.hidden = false;
        } else {
            roleBadgeEl.textContent = `👁 ${L.spectating}`;
            roleBadgeEl.hidden = false;
        }

        const eco = (boardReady && board.eco && board.eco !== '?' ? board.eco : t.eco) || '';
        if (eco && eco !== '?') {
            ecoBadgeEl.textContent = `ECO: ${eco}`;
            ecoBadgeEl.hidden = false;
        } else {
            ecoBadgeEl.hidden = true;
        }

        const spCount = Number(t.spectator_count || 0);
        if (spCount > 0) {
            spectatorsBadgeEl.textContent = `👁 ${spCount}`;
            spectatorsBadgeEl.title = `${L.spectators}: ${spCount}`;
            spectatorsBadgeEl.hidden = false;
        } else {
            spectatorsBadgeEl.hidden = true;
        }

        // Action rows visibility
        waitingActionsEl.hidden = !(t.status === 'waiting' && me && t.creator_key === me.key);
        playingActionsEl.hidden = !(t.status === 'playing' && isPlayer);
        finishedActionsEl.hidden = !(t.status === 'finished' && isPlayer);
        btnRematch.hidden = !(t.status === 'finished' && isPlayer);

        // Draw offer state
        const incomingDraw =
            t.status === 'playing' && isPlayer && t.draw_offer && t.draw_offer !== myRole;
        drawOfferBar.hidden = !incomingDraw;
        if (isPlayer && t.status === 'playing') {
            const myDrawPending = t.draw_offer === myRole;
            btnOfferDraw.disabled = myDrawPending;
            btnOfferDraw.textContent = myDrawPending ? `½ ${L.drawSent}` : `½ ${L.offerDraw}`;
        }

        // Rematch offer state
        const incomingRematch =
            t.status === 'finished' && isPlayer && t.rematch_offer && t.rematch_offer !== myRole;
        rematchOfferBar.hidden = !incomingRematch;
        if (isPlayer && t.status === 'finished') {
            const myRematchPending = t.rematch_offer === myRole;
            btnRematch.disabled = myRematchPending;
            btnRematch.textContent = myRematchPending ? `↻ ${L.rematchSent}` : `↻ ${L.rematch}`;
        }

        // Banner text
        if (t.status === 'waiting') {
            setBanner(L.waitingOpponent);
        } else if (t.status === 'playing') {
            if (isPlayer) {
                setBanner(t.turn === myRole ? L.yourTurn : L.opponentTurn);
            } else {
                setBanner(t.turn === 'b' ? L.blackToMove : L.whiteToMove);
            }
        } else if (t.status === 'finished') {
            const rsn = formatReason(t.reason);
            const res = t.result || '';
            setBanner(rsn ? `${rsn} (${res})` : res, { flash: flashBanner });
        }

        if (boardReady) {
            pgnEl.value = board.pgn || t.pgn || '';
            pgnEl.scrollTop = pgnEl.scrollHeight;
        }
        renderMovesList();
        renderPlayerBars();
    };

    const applyFullTableState = (table, role) => {
        currentTable = table;
        myRole = role || 'spectator';
        showView('table');
        setUrlTableParam(table.id);

        if (!boardReady) {
            pendingTableState = { table, role };
            renderChatList(tableChatLog, table.chat || []);
            syncClockBaselines(table.white_ms, table.black_ms);
            updateTableChrome();
            return;
        }

        const orientKey = `${table.id}:${table.status}:${myRole}`;
        let flipped = board.flipped;
        if (orientedForKey !== orientKey) {
            flipped = myRole === 'b';
            orientedForKey = orientKey;
        }

        applyingRemoteMove = true;
        try {
            const moves = (table.moves || []).map((m) => m.san || m.uci);
            board.importState({
                initialFen: table.initial_fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
                moves,
                white: table.white ? table.white.name : 'White',
                black: table.black ? table.black.name : 'Black',
                resigned:
                    table.reason === 'white_resigned'
                        ? 'w'
                        : table.reason === 'black_resigned'
                        ? 'b'
                        : '',
                currentPosition: moves.length,
                flipped,
            });
            board.setHeader('Event', '4Knights Play Lounge');
            board.setHeader('Site', '4Knights');
            board.setHeader('TimeControl', table.time_control || '5+0');
            if (table.status === 'finished') {
                if (table.reason === 'timeout') {
                    const loser = table.result === '0-1' ? 'w' : 'b';
                    board.forfeitOnTime(loser);
                } else if (table.reason === 'draw_agreement') {
                    board.setHeader('Termination', 'Draw by agreement.');
                    board.setHeader('Result', '1/2-1/2');
                }
            }
        } finally {
            applyingRemoteMove = false;
        }

        if (table.status === 'playing' && (myRole === 'w' || myRole === 'b')) {
            board.mode = 'PLAY';
            board.humanPlayer = myRole;
        } else {
            board.mode = 'VIEW';
        }

        syncClockBaselines(table.white_ms, table.black_ms);
        renderChatList(tableChatLog, table.chat || []);
        updateTableChrome({ flashBanner: false });
    };

    const handleRemoteMove = async (data) => {
        if (!currentTable || data.table_id !== currentTable.id) return;
        const mv = data.move;
        currentTable.turn = data.turn;
        currentTable.eco = data.eco || currentTable.eco;
        currentTable.draw_offer = data.draw_offer || null;
        currentTable.clock_running = currentTable.is_timed;
        if (!Array.isArray(currentTable.moves)) currentTable.moves = [];
        if (currentTable.moves.length < data.moves_count) {
            currentTable.moves.push(mv);
        }

        syncClockBaselines(data.white_ms, data.black_ms);

        // Apply on the local board only if we don't already have this move
        if (boardReady && board.length < data.moves_count) {
            applyingRemoteMove = true;
            try {
                board.goLast();
                await board.move(mv.uci || mv.san);
                if (window.chessSounds) {
                    window.chessSounds.playForSan(mv.san || board.san, { gameOver: false });
                }
            } finally {
                applyingRemoteMove = false;
            }
        }

        updateTableChrome();
    };

    const handleGameOver = (data) => {
        if (!currentTable || data.table_id !== currentTable.id) return;
        currentTable.status = 'finished';
        currentTable.result = data.result;
        currentTable.reason = data.reason;
        currentTable.draw_offer = null;
        currentTable.clock_running = false;
        currentTable.saved_game_id = data.saved_game_id || null;
        if (typeof data.rated === 'boolean') currentTable.rated = data.rated;
        currentTable.white_elo_variation = Number(data.white_elo_variation || 0);
        currentTable.black_elo_variation = Number(data.black_elo_variation || 0);
        if (data.white_elo_after != null && currentTable.white) {
            currentTable.white.elo = data.white_elo_after;
        }
        if (data.black_elo_after != null && currentTable.black) {
            currentTable.black.elo = data.black_elo_after;
        }
        if (data.rated && window.invalidateUserInfo) {
            if (currentTable.white && currentTable.white.key) {
                window.invalidateUserInfo(currentTable.white.key);
            }
            if (currentTable.black && currentTable.black.key) {
                window.invalidateUserInfo(currentTable.black.key);
            }
        }
        if (data.pgn) currentTable.pgn = data.pgn;

        syncClockBaselines(data.white_ms, data.black_ms);

        if (boardReady) {
            applyingRemoteMove = true;
            try {
                if (data.reason === 'white_resigned' && !board.defined) {
                    board.resign('w');
                } else if (data.reason === 'black_resigned' && !board.defined) {
                    board.resign('b');
                } else if (data.reason === 'timeout' && !board.defined) {
                    const loser = data.result === '0-1' ? 'w' : 'b';
                    board.forfeitOnTime(loser);
                } else if (data.reason === 'draw_agreement') {
                    board.setHeader('Termination', 'Draw by agreement.');
                    board.setHeader('Result', '1/2-1/2');
                }
                board.mode = 'VIEW';
            } finally {
                applyingRemoteMove = false;
            }
        }

        updateTableChrome({ flashBanner: true });
        if (window.chessSounds) window.chessSounds.playGameOver();
    };

    // ------------------------------------------------------------------
    // WebSocket Connection
    // ------------------------------------------------------------------

    const setWsPill = (text, stateClass) => {
        wsStatusEl.textContent = text;
        wsStatusEl.classList.remove('is-live', 'is-warn');
        if (stateClass) wsStatusEl.classList.add(stateClass);
    };

    const connectWs = () => {
        if (reconnectTimer) {
            clearTimeout(reconnectTimer);
            reconnectTimer = null;
        }
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const url = `${proto}//${window.location.host}/ws/lounge`;
        setWsPill(L.connecting, 'is-warn');

        const socket = new WebSocket(url);
        ws = socket;

        socket.addEventListener('open', () => {
            reconnectDelay = 1000;
            setWsPill(L.connected, 'is-live');
        });

        socket.addEventListener('message', (ev) => {
            let data;
            try {
                data = JSON.parse(ev.data);
            } catch (_) {
                return;
            }
            if (!data || !data.type) return;

            switch (data.type) {
                case 'welcome':
                    me = data.me;
                    syncRatedControl();
                    renderLobby(data.lobby);
                    renderChatList(lobbyChatLog, data.lobby?.chat || []);
                    renderRecentGames(data.lobby?.recent_games || []);

                    if (currentTable && currentTable.id) {
                        wsSend({ type: 'sync_table', table_id: currentTable.id });
                    } else if (initialDeepLinkTable) {
                        const target = initialDeepLinkTable;
                        initialDeepLinkTable = '';
                        wsSend({ type: 'join_table', table_id: target });
                    }
                    break;

                case 'lobby_update':
                    renderLobby(data);
                    break;

                case 'lobby_chat':
                    if (data.msg) appendChatMessage(lobbyChatLog, data.msg);
                    break;

                case 'recent_games_update':
                    if (window.invalidateUserInfo && Array.isArray(data.recent_games) && data.recent_games.length > 0) {
                        const latest = data.recent_games[0];
                        if (latest && latest.rated) {
                            if (latest.white_key) window.invalidateUserInfo(latest.white_key);
                            if (latest.black_key) window.invalidateUserInfo(latest.black_key);
                        }
                    }
                    renderRecentGames(data.recent_games || []);
                    break;

                case 'table_state':
                    if (data.table) {
                        applyFullTableState(data.table, data.my_role);
                    }
                    break;

                case 'table_cancelled':
                    if (currentTable && currentTable.id === data.table_id) {
                        currentTable = null;
                        orientedForKey = null;
                        showView('lobby');
                        setUrlTableParam('');
                        showToast(L.tableCancelled);
                    }
                    break;

                case 'move_made':
                    handleRemoteMove(data);
                    break;

                case 'draw_offered':
                    if (currentTable && currentTable.id === data.table_id) {
                        currentTable.draw_offer = data.by;
                        updateTableChrome();
                        if ((myRole === 'w' || myRole === 'b') && data.by && data.by !== myRole) {
                            if (window.chessSounds?.playOffer) window.chessSounds.playOffer();
                        }
                    }
                    break;

                case 'draw_declined':
                    if (currentTable && currentTable.id === data.table_id) {
                        currentTable.draw_offer = null;
                        updateTableChrome();
                        if (data.by !== myRole) {
                            showToast(L.drawDeclined);
                            if ((myRole === 'w' || myRole === 'b') && window.chessSounds?.playDeclined) {
                                window.chessSounds.playDeclined();
                            }
                        }
                    }
                    break;

                case 'rematch_offered':
                    if (currentTable && currentTable.id === data.table_id) {
                        currentTable.rematch_offer = data.by;
                        updateTableChrome();
                        if ((myRole === 'w' || myRole === 'b') && data.by && data.by !== myRole) {
                            if (window.chessSounds?.playOffer) window.chessSounds.playOffer();
                        }
                    }
                    break;

                case 'rematch_started':
                    // Full table_state follows immediately from server
                    orientedForKey = null;
                    break;

                case 'game_over':
                    handleGameOver(data);
                    break;

                case 'spectators_update':
                    if (currentTable && currentTable.id === data.table_id) {
                        currentTable.spectator_count = data.count;
                        currentTable.spectators = data.spectators || [];
                        updateTableChrome();
                    }
                    break;

                case 'table_chat':
                    if (currentTable && currentTable.id === data.table_id && data.msg) {
                        appendChatMessage(tableChatLog, data.msg);
                        if (
                            (myRole === 'w' || myRole === 'b') &&
                            (data.msg.role === 'w' || data.msg.role === 'b') &&
                            data.msg.role !== myRole &&
                            window.chessSounds?.playMessage
                        ) {
                            window.chessSounds.playMessage();
                        }
                    }
                    break;

                case 'notification':
                    if (data.notification && typeof window.handleIncomingNotifications === 'function') {
                        window.handleIncomingNotifications([data.notification], data.unread_count);
                    }
                    break;

                case 'notifications_pending':
                    if (Array.isArray(data.notifications) && typeof window.handleIncomingNotifications === 'function') {
                        window.handleIncomingNotifications(data.notifications, data.unread_count);
                    }
                    break;

                case 'error':
                    if (data.code === 'table_not_found') {
                        showToast(L.tableNotFound);
                        if (currentTable) {
                            currentTable = null;
                            showView('lobby');
                            setUrlTableParam('');
                        }
                    } else if (data.code === 'rated_requires_account') {
                        showToast(L.ratedRequiresAccount);
                    }
                    break;
            }
        });

        socket.addEventListener('close', () => {
            if (ws !== socket) return;
            setWsPill(L.reconnecting, 'is-warn');
            reconnectTimer = setTimeout(() => {
                reconnectDelay = Math.min(8000, reconnectDelay * 2);
                connectWs();
            }, reconnectDelay);
        });

        socket.addEventListener('error', () => {
            try {
                socket.close();
            } catch (_) {}
        });
    };

    // ------------------------------------------------------------------
    // Board Initialization & Events
    // ------------------------------------------------------------------

    const onBoardReady = () => {
        boardReady = true;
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

        if (pendingTableState) {
            const { table, role } = pendingTableState;
            pendingTableState = null;
            applyFullTableState(table, role);
        }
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

    board.addEventListener('move', (ev) => {
        if (applyingRemoteMove) return;
        if (!currentTable || currentTable.status !== 'playing') return;
        if (myRole !== 'w' && myRole !== 'b') return;
        if (!ev.detail || ev.detail.player !== myRole) return;
        if (window.chessSounds) {
            window.chessSounds.playForSan(board.san || ev.detail.moveString, {
                gameOver: Boolean(ev.detail.defined),
            });
        }

        const isDefined = Boolean(ev.detail.defined);
        wsSend({
            type: 'make_move',
            table_id: currentTable.id,
            uci: ev.detail.moveString,
            san: board.san || ev.detail.moveString,
            fen: board.fen || '',
            eco: board.eco || '',
            defined: isDefined,
            result: isDefined ? board.result : '',
            reason: isDefined ? classifyBoardReason() : '',
        });
        pgnEl.value = board.pgn || '';
        pgnEl.scrollTop = pgnEl.scrollHeight;
    });

    board.addEventListener('dblclick', () => {
        setTimeout(() => renderPlayerBars(), 0);
    });
    board.addEventListener('flipchange', () => {
        renderPlayerBars();
    });

    // ------------------------------------------------------------------
    // UI Event Listeners
    // ------------------------------------------------------------------

    if (tcSelect) {
        tcSelect.addEventListener('change', syncRatedControl);
    }
    if (ratedToggle) {
        ratedToggle.addEventListener('change', () => {
            if (!ratedToggle.disabled) {
                userWantsRated = ratedToggle.checked;
            }
        });
    }
    syncRatedControl();

    createForm.addEventListener('submit', (ev) => {
        ev.preventDefault();
        wsSend({
            type: 'create_table',
            time_control: tcSelect.value,
            color: colorSelect.value,
            rated: Boolean(ratedToggle && !ratedToggle.disabled && ratedToggle.checked),
        });
    });

    btnBackLobby.addEventListener('click', () => {
        if (currentTable) {
            wsSend({ type: 'leave_table', table_id: currentTable.id });
        }
        currentTable = null;
        orientedForKey = null;
        showView('lobby');
        setUrlTableParam('');
    });

    btnCancelTable.addEventListener('click', () => {
        if (currentTable) {
            wsSend({ type: 'cancel_table', table_id: currentTable.id });
        }
    });

    btnShareLink.addEventListener('click', () => {
        if (!currentTable) return;
        const shareUrl = `${window.location.origin}/lounge?table=${encodeURIComponent(currentTable.id)}`;
        if (navigator.clipboard) {
            navigator.clipboard.writeText(shareUrl).then(() => flashCopied(btnShareLink)).catch(() => {});
        }
    });

    btnOfferDraw.addEventListener('click', () => {
        if (currentTable) wsSend({ type: 'offer_draw', table_id: currentTable.id });
    });

    btnAcceptDraw.addEventListener('click', () => {
        if (currentTable) wsSend({ type: 'respond_draw', table_id: currentTable.id, accept: true });
    });

    btnDeclineDraw.addEventListener('click', () => {
        if (currentTable) wsSend({ type: 'respond_draw', table_id: currentTable.id, accept: false });
    });

    btnResign.addEventListener('click', () => {
        if (!currentTable || currentTable.status !== 'playing') return;
        resignDialog.showModal();
    });

    resignConfirmYes.addEventListener('click', () => {
        resignDialog.close();
        if (currentTable && currentTable.status === 'playing') {
            wsSend({ type: 'resign', table_id: currentTable.id });
        }
    });

    resignConfirmNo.addEventListener('click', () => {
        resignDialog.close();
    });

    btnRematch.addEventListener('click', () => {
        if (currentTable) wsSend({ type: 'offer_rematch', table_id: currentTable.id });
    });

    btnAcceptRematch.addEventListener('click', () => {
        if (currentTable) wsSend({ type: 'accept_rematch', table_id: currentTable.id });
    });

    btnOpenPractice.addEventListener('click', () => {
        if (!boardReady) return;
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

    document.getElementById('btn-first').addEventListener('click', () => board.goFirst());
    document.getElementById('btn-prev').addEventListener('click', () => board.goPrev());
    document.getElementById('btn-next').addEventListener('click', () => board.goNext());
    document.getElementById('btn-last').addEventListener('click', () => board.goLast());

    document.getElementById('btn-flip').addEventListener('click', () => {
        board.flip();
        renderPlayerBars();
    });

    bindMovesPgnTabs({ tabMovesBtn, tabPgnBtn, movesPaneEl, pgnPaneEl });

    if (btnBoardSettings && settingsPanelEl) {
        btnBoardSettings.addEventListener('click', () => {
            const open = settingsPanelEl.hidden;
            settingsPanelEl.hidden = !open;
            btnBoardSettings.setAttribute('aria-expanded', String(open));
        });
    }

    board.addEventListener('positionchange', () => {
        renderMovesList();
    });

    btnPromotion.addEventListener('click', () => board.choosePromotion());

    themesSelect.addEventListener('change', (ev) => {
        const nextTheme = ev.target.value;
        board.theme = nextTheme;
        try {
            localStorage.setItem('chessclub_board_theme', nextTheme);
        } catch (_) {}
        fetch(`/set-board-theme/${encodeURIComponent(nextTheme)}`, { credentials: 'same-origin' }).catch(() => {});
    });

    document.getElementById('btn-copy-pgn').addEventListener('click', (ev) => {
        const pgn = pgnEl.value || (currentTable && currentTable.pgn) || '';
        if (navigator.clipboard && pgn) {
            navigator.clipboard.writeText(pgn).then(() => flashCopied(ev.currentTarget)).catch(() => {});
        }
    });

    document.getElementById('btn-copy-fen').addEventListener('click', (ev) => {
        const fen = boardReady ? board.fen : currentTable?.current_fen || '';
        if (navigator.clipboard && fen) {
            navigator.clipboard.writeText(fen).then(() => flashCopied(ev.currentTarget)).catch(() => {});
        }
    });

    lobbyChatForm.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const text = lobbyChatInput.value.trim();
        if (!text) return;
        wsSend({ type: 'send_lobby_chat', text });
        lobbyChatInput.value = '';
    });

    tableChatForm.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const text = tableChatInput.value.trim();
        if (!text || !currentTable) return;
        wsSend({ type: 'send_table_chat', table_id: currentTable.id, text });
        tableChatInput.value = '';
    });

    window.addEventListener('keydown', (ev) => {
        if (tableView.hidden || resignDialog.open) return;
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

    // ------------------------------------------------------------------
    // Lounge User Search + Action Menu (Send PM / Defy)
    // ------------------------------------------------------------------
    const searchCard = document.getElementById('lounge-search-card');
    const searchForm = document.getElementById('lounge-user-search-form');
    const searchInput = document.getElementById('lounge-user-search-input');
    const searchResults = document.getElementById('lounge-user-search-results');

    const defyDlg = document.getElementById('defy-dialog');
    const defyForm = document.getElementById('defy-form');
    const defyToId = document.getElementById('defy-to-user-id');
    const defyToDisplay = document.getElementById('defy-to-display');
    const defyTcSelect = document.getElementById('defy-tc-select');
    const defyColorSelect = document.getElementById('defy-color-select');
    const defyRatedToggle = document.getElementById('defy-rated-toggle');
    const defyOfflineHint = document.getElementById('defy-offline-hint');
    const defyStatusMsg = document.getElementById('defy-status-msg');
    const btnCloseDefyX = document.getElementById('btn-close-defy-x');
    const btnCancelDefy = document.getElementById('btn-cancel-defy');

    let defyTargetOnline = true;

    const syncDefyControls = () => {
        if (!defyTcSelect || !defyRatedToggle) return;
        for (const opt of defyTcSelect.options) {
            opt.disabled = !defyTargetOnline && !POSTAL_CONTROLS.has(opt.value);
        }
        if (!defyTargetOnline) {
            if (!POSTAL_CONTROLS.has(defyTcSelect.value)) {
                defyTcSelect.value = '1d';
            }
            if (defyOfflineHint) defyOfflineHint.hidden = false;
        } else {
            if (defyOfflineHint) defyOfflineHint.hidden = true;
        }
        defyRatedToggle.disabled = false;
    };

    const openDefyDialog = (u) => {
        if (!defyDlg || !u) return;
        defyTargetOnline = Boolean(u.online);
        defyToId.value = String(u.id);
        defyToDisplay.innerHTML = `${u.userinfo_html} ${u.online_badge_html}`;
        defyTcSelect.value = defyTargetOnline ? '5+0' : '1d';
        defyColorSelect.value = 'random';
        defyRatedToggle.checked = true;
        if (defyStatusMsg) {
            defyStatusMsg.hidden = true;
            defyStatusMsg.textContent = '';
        }
        syncDefyControls();
        defyDlg.showModal();
    };

    if (defyTcSelect) {
        defyTcSelect.addEventListener('change', syncDefyControls);
    }
    const closeDefyDlg = () => {
        if (defyDlg && defyDlg.open) defyDlg.close();
    };
    if (btnCloseDefyX) btnCloseDefyX.addEventListener('click', closeDefyDlg);
    if (btnCancelDefy) btnCancelDefy.addEventListener('click', closeDefyDlg);
    if (defyDlg) {
        defyDlg.addEventListener('click', (ev) => {
            if (ev.target === defyDlg) closeDefyDlg();
        });
    }
    if (defyForm) {
        defyForm.addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const to_user_id = defyToId.value.trim();
            if (!to_user_id) return;
            const time_control = (!defyTargetOnline && !POSTAL_CONTROLS.has(defyTcSelect.value))
                ? '1d'
                : defyTcSelect.value;
            const color_pref = defyColorSelect.value;
            const rated = (!defyRatedToggle.disabled && defyRatedToggle.checked) ? '1' : '0';
            try {
                const res = await fetch('/api/challenges', {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        to_user_id: Number(to_user_id),
                        time_control,
                        color_pref,
                        rated: rated === '1',
                    }),
                });
                const data = await res.json();
                if (data && data.ok) {
                    if (defyStatusMsg) {
                        defyStatusMsg.textContent = searchCard?.dataset.defySent || 'Challenge sent!';
                        defyStatusMsg.className = 'pm-status-msg is-ok';
                        defyStatusMsg.hidden = false;
                    }
                    setTimeout(closeDefyDlg, 650);
                } else if (defyStatusMsg) {
                    defyStatusMsg.textContent = searchCard?.dataset.defyError || 'Could not send challenge.';
                    defyStatusMsg.className = 'pm-status-msg is-err';
                    defyStatusMsg.hidden = false;
                }
            } catch (_) {
                if (defyStatusMsg) {
                    defyStatusMsg.textContent = searchCard?.dataset.defyError || 'Could not send challenge.';
                    defyStatusMsg.className = 'pm-status-msg is-err';
                    defyStatusMsg.hidden = false;
                }
            }
        });
    }

    const closeAllSearchMenus = () => {
        if (!searchResults) return;
        searchResults.querySelectorAll('.search-action-menu').forEach((m) => {
            m.hidden = true;
        });
    };
    document.addEventListener('click', (ev) => {
        if (!ev.target.closest('.search-action-wrap')) {
            closeAllSearchMenus();
        }
    });

    const renderSearchResults = (items) => {
        if (!searchResults) return;
        searchResults.innerHTML = '';
        if (!items.length) {
            const p = document.createElement('p');
            p.className = 'lounge-empty';
            p.textContent = searchCard?.dataset.noResults || 'No matching players found.';
            searchResults.appendChild(p);
            return;
        }
        const canAct = root.dataset.isAuthenticated === '1';
        const pmLbl = searchCard?.dataset.sendPm || 'Send private message';
        const defyLbl = searchCard?.dataset.defy || 'Defy';
        const loginHint = searchCard?.dataset.loginRequired || 'Sign in to message or defy';

        for (const u of items) {
            const row = document.createElement('div');
            row.className = 'search-user-row';

            const info = document.createElement('div');
            info.className = 'search-user-info';
            info.innerHTML = `${u.userinfo_html} ${u.online_badge_html}`;
            row.appendChild(info);

            if (canAct) {
                const wrap = document.createElement('div');
                wrap.className = 'search-action-wrap';

                const toggle = document.createElement('button');
                toggle.type = 'button';
                toggle.className = 'btn btn-nav-soft btn-sm search-action-toggle';
                toggle.textContent = '⋯';
                toggle.setAttribute('aria-haspopup', 'menu');

                const menu = document.createElement('div');
                menu.className = 'search-action-menu';
                menu.hidden = true;

                const btnPm = document.createElement('button');
                btnPm.type = 'button';
                btnPm.className = 'search-action-item';
                btnPm.textContent = `\u2709 ${pmLbl}`;
                btnPm.addEventListener('click', () => {
                    closeAllSearchMenus();
                    if (typeof window.openPmDialog === 'function') {
                        window.openPmDialog(u);
                    }
                });

                const btnDefy = document.createElement('button');
                btnDefy.type = 'button';
                btnDefy.className = 'search-action-item';
                btnDefy.textContent = u.online ? `\u2694 ${defyLbl}` : `\u2694 ${defyLbl} (1d–7d)`;
                btnDefy.addEventListener('click', () => {
                    closeAllSearchMenus();
                    openDefyDialog(u);
                });

                menu.appendChild(btnPm);
                menu.appendChild(btnDefy);

                toggle.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    const willOpen = menu.hidden;
                    closeAllSearchMenus();
                    menu.hidden = !willOpen;
                });

                wrap.appendChild(toggle);
                wrap.appendChild(menu);
                row.appendChild(wrap);
            } else {
                const hint = document.createElement('span');
                hint.className = 'lounge-muted';
                hint.style.fontSize = '0.8rem';
                hint.textContent = loginHint;
                row.appendChild(hint);
            }
            searchResults.appendChild(row);
        }
    };

    const runUserSearch = async () => {
        if (!searchInput || !searchResults) return;
        const q = searchInput.value.trim();
        if (!q) {
            searchResults.innerHTML = '';
            return;
        }
        try {
            const res = await fetch(`/api/users/search?q=${encodeURIComponent(q)}`, {
                credentials: 'same-origin',
            });
            const data = await res.json();
            if (data && data.ok) {
                renderSearchResults(data.results || []);
            }
        } catch (_) {}
    };

    if (searchForm && searchInput) {
        let searchTimer = null;
        searchForm.addEventListener('submit', (ev) => {
            ev.preventDefault();
            clearTimeout(searchTimer);
            runUserSearch();
        });
        searchInput.addEventListener('input', () => {
            clearTimeout(searchTimer);
            if (!searchInput.value.trim()) {
                if (searchResults) searchResults.innerHTML = '';
                return;
            }
            searchTimer = setTimeout(runUserSearch, 280);
        });
    }

    connectWs();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPlayLounge);
} else {
    initPlayLounge();
}
