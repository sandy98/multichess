const THEME_NAV_COLORS = {
    'chessy-light': { bg: '#163f2a', fg: '#f7f5ef', sel: '#d4af37' },
    'chessy-dark': { bg: '#0e1f16', fg: '#edeae1', sel: '#d4af37' },
};

const BOARD_SWATCHES = {
    wood: ['#f0d9b5', '#b58863'],
    green: ['#eeeed2', '#769656'],
    blue: ['#dee3e6', '#8ca2ad'],
    acqua: ['#edf3f4', '#6b9ea8'],
    teal: ['#e0f2f1', '#2e7d7b'],
};

const EYE_OPEN_SVG =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF_SVG =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

window.togglePasswordField = function (inputId, btn) {
    const inp = typeof inputId === 'string' ? document.getElementById(inputId) : inputId;
    if (!inp) return;
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    if (btn) {
        const showLabel = btn.dataset.showLabel || document.documentElement.dataset.showPw || 'Show password';
        const hideLabel = btn.dataset.hideLabel || document.documentElement.dataset.hidePw || 'Hide password';
        btn.setAttribute('aria-label', show ? hideLabel : showLabel);
        btn.setAttribute('title', show ? hideLabel : showLabel);
        btn.innerHTML = show ? EYE_OFF_SVG : EYE_OPEN_SVG;
    }
};

const enhancePasswordFields = () => {
    const showLabel = document.documentElement.dataset.showPw || 'Show password';
    const hideLabel = document.documentElement.dataset.hidePw || 'Hide password';
    document.querySelectorAll('input[type="password"]').forEach((inp) => {
        if (inp.closest('.oxi-nav-pw') || inp.closest('.oxi-pw-wrap')) return;
        const wrap = document.createElement('div');
        wrap.className = 'oxi-pw-wrap';
        inp.parentNode.insertBefore(wrap, inp);
        wrap.appendChild(inp);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'oxi-pw-eye';
        btn.dataset.showLabel = showLabel;
        btn.dataset.hideLabel = hideLabel;
        btn.setAttribute('aria-label', showLabel);
        btn.setAttribute('title', showLabel);
        btn.innerHTML = EYE_OPEN_SVG;
        btn.addEventListener('click', () => window.togglePasswordField(inp, btn));
        wrap.appendChild(btn);
    });
};

window.applyChessTheme = function (theme, persist = true) {
    const valid = Object.prototype.hasOwnProperty.call(THEME_NAV_COLORS, theme)
        ? theme
        : 'chessy-light';
    document.documentElement.dataset.theme = valid;

    const palette = THEME_NAV_COLORS[valid];
    const menu = document.querySelector('flex-menu');
    if (menu) {
        menu.setAttribute('bg-color', palette.bg);
        menu.setAttribute('fg-color', palette.fg);
        menu.setAttribute('sel-color', palette.sel);
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
        metaTheme.setAttribute('content', palette.bg);
    }
    const sel = document.getElementById('theme-select');
    if (sel && sel.value !== valid) {
        sel.value = valid;
    }

    if (persist) {
        try {
            localStorage.setItem('chessclub_theme', valid);
        } catch (_) {}
        fetch(`/set-theme/${encodeURIComponent(valid)}`, { credentials: 'same-origin' }).catch(() => {});
    }
};

const updateBoardSwatch = (boardTheme) => {
    const swatch = document.getElementById('prefs-board-swatch');
    if (!swatch) return;
    const colors = BOARD_SWATCHES[boardTheme] || BOARD_SWATCHES.wood;
    swatch.style.setProperty('--sw-light', colors[0]);
    swatch.style.setProperty('--sw-dark', colors[1]);
};

window.applyBoardTheme = function (boardTheme, persist = true) {
    const valid = Object.prototype.hasOwnProperty.call(BOARD_SWATCHES, boardTheme)
        ? boardTheme
        : 'wood';
    document.documentElement.dataset.boardTheme = valid;
    updateBoardSwatch(valid);

    const prefsSel = document.getElementById('prefs-board-theme');
    if (prefsSel && prefsSel.value !== valid) prefsSel.value = valid;

    const roomSel = document.getElementById('cbo-themes');
    if (roomSel && roomSel.value !== valid) roomSel.value = valid;

    document.querySelectorAll('chess-board').forEach((b) => {
        if (b.theme !== valid) {
            b.theme = valid;
        }
    });

    if (persist) {
        try {
            localStorage.setItem('chessclub_board_theme', valid);
        } catch (_) {}
        fetch(`/set-board-theme/${encodeURIComponent(valid)}`, { credentials: 'same-origin' }).catch(() => {});
    }
};

window.applyChessSound = function (enabled, persist = true) {
    const on = Boolean(enabled);
    window.chessclubSoundsEnabled = on;
    document.documentElement.dataset.soundEnabled = on ? '1' : '0';

    const toggle = document.getElementById('prefs-sound-toggle');
    if (toggle && toggle.checked !== on) toggle.checked = on;

    if (persist) {
        try {
            localStorage.setItem('chessclub_sound', on ? '1' : '0');
        } catch (_) {}
        fetch(`/set-sound/${on ? 'on' : 'off'}`, { credentials: 'same-origin' }).catch(() => {});
    }
};

window.changeChessLang = function (lang) {
    fetch(`/set-lang/${encodeURIComponent(lang)}`, { credentials: 'same-origin' })
        .then(() => window.location.reload())
        .catch(() => window.location.reload());
};

const _userInfoCache = new Map();

window.invalidateUserInfo = function (playerKey) {
    if (typeof playerKey !== 'string') return;
    const match = playerKey.match(/^user:(\d+)$/);
    if (match) {
        _userInfoCache.delete(match[1]);
    }
};

window.hydrateUserInfo = function (containerEl, playerKey) {
    if (!containerEl || typeof playerKey !== 'string') return;
    const match = playerKey.match(/^user:(\d+)$/);
    if (!match) return;
    const uid = match[1];
    const applyHtml = (markup) => {
        if (markup && containerEl.isConnected) {
            containerEl.innerHTML = markup;
        }
    };
    if (_userInfoCache.has(uid)) {
        const cached = _userInfoCache.get(uid);
        if (typeof cached === 'string') {
            applyHtml(cached);
        } else if (cached && typeof cached.then === 'function') {
            cached.then(applyHtml);
        }
        return;
    }
    const req = fetch(`/api/userinfo/${encodeURIComponent(uid)}`, { credentials: 'same-origin' })
        .then((res) => (res.ok ? res.text() : ''))
        .then((markup) => {
            const clean = markup.trim();
            _userInfoCache.set(uid, clean);
            return clean;
        })
        .catch(() => {
            _userInfoCache.delete(uid);
            return '';
        });
    _userInfoCache.set(uid, req);
    req.then(applyHtml);
};

window.addEventListener('DOMContentLoaded', () => {
    const currentTheme = document.documentElement.dataset.theme || 'chessy-light';
    window.applyChessTheme(currentTheme, false);

    const currentBoardTheme = document.documentElement.dataset.boardTheme || 'wood';
    updateBoardSwatch(currentBoardTheme);

    const soundAttr = document.documentElement.dataset.soundEnabled;
    window.applyChessSound(soundAttr !== '0', false);
    enhancePasswordFields();

    // Preferences dialog
    const prefsDlg = document.getElementById('prefs-dialog');
    const btnOpenPrefs = document.getElementById('btn-open-prefs');
    const btnClosePrefs = document.getElementById('btn-close-prefs');
    const btnClosePrefsX = document.getElementById('btn-close-prefs-x');

    if (prefsDlg && btnOpenPrefs) {
        btnOpenPrefs.addEventListener('click', () => {
            const bt = document.documentElement.dataset.boardTheme || 'wood';
            updateBoardSwatch(bt);
            const prefsBoardSel = document.getElementById('prefs-board-theme');
            if (prefsBoardSel) prefsBoardSel.value = bt;
            prefsDlg.showModal();
        });
        if (btnClosePrefs) btnClosePrefs.addEventListener('click', () => prefsDlg.close());
        if (btnClosePrefsX) btnClosePrefsX.addEventListener('click', () => prefsDlg.close());
        prefsDlg.addEventListener('click', (ev) => {
            if (ev.target === prefsDlg) prefsDlg.close();
        });
    }

    const themeSelect = document.getElementById('theme-select');
    if (themeSelect) {
        themeSelect.addEventListener('change', (e) => {
            window.applyChessTheme(e.target.value, true);
        });
    }

    const langSelect = document.getElementById('lang-select');
    if (langSelect) {
        langSelect.addEventListener('change', (e) => {
            window.changeChessLang(e.target.value);
        });
    }

    const prefsBoardSel = document.getElementById('prefs-board-theme');
    if (prefsBoardSel) {
        prefsBoardSel.addEventListener('change', (e) => {
            window.applyBoardTheme(e.target.value, true);
        });
    }

    const soundToggle = document.getElementById('prefs-sound-toggle');
    if (soundToggle) {
        soundToggle.addEventListener('change', (e) => {
            window.applyChessSound(e.target.checked, true);
            if (e.target.checked && window.chessSounds) {
                window.chessSounds.playMove(true);
            }
        });
    }

    const btnTestSound = document.getElementById('btn-test-sound');
    if (btnTestSound) {
        btnTestSound.addEventListener('click', () => {
            if (window.chessSounds) window.chessSounds.playPreview();
        });
    }

    // Keep Preferences dialog in sync when board theme changes from <chess-board> context menu
    document.addEventListener('boardthemechange', (ev) => {
        const next = ev.detail && ev.detail.theme;
        if (next) window.applyBoardTheme(next, true);
    });

    // Lightweight presence heartbeat & notifications system for authenticated users
    if (document.documentElement.dataset.authenticated === '1') {
        const popupStack = document.getElementById('notif-popup-stack');
        const navBadge = document.getElementById('nav-notif-badge');
        const btnOpenNotifs = document.getElementById('btn-open-notifs');
        const notifDlg = document.getElementById('notif-dialog');
        const notifList = document.getElementById('notif-list');
        const btnCloseNotifs = document.getElementById('btn-close-notifs');
        const btnCloseNotifsX = document.getElementById('btn-close-notifs-x');
        const btnReadAll = document.getElementById('btn-notifs-read-all');

        const pmDlg = document.getElementById('pm-dialog');
        const pmForm = document.getElementById('pm-form');
        const pmToId = document.getElementById('pm-to-user-id');
        const pmToDisplay = document.getElementById('pm-to-display');
        const pmTitleInput = document.getElementById('pm-title-input');
        const pmBodyInput = document.getElementById('pm-body-input');
        const pmStatusMsg = document.getElementById('pm-status-msg');
        const btnClosePmX = document.getElementById('btn-close-pm-x');
        const btnCancelPm = document.getElementById('btn-cancel-pm');

        const NL = {
            msgFrom: popupStack?.dataset.msgFrom || 'Message from',
            defyFrom: popupStack?.dataset.defyFrom || 'Challenge from',
            defyAccepted: popupStack?.dataset.defyAccepted || 'Challenge accepted by',
            defyDeclined: popupStack?.dataset.defyDeclined || 'Challenge declined by',
            accept: popupStack?.dataset.accept || 'Accept',
            decline: popupStack?.dataset.decline || 'Decline',
            reply: popupStack?.dataset.reply || 'Reply',
            openTable: popupStack?.dataset.openTable || 'Open Table',
            markRead: popupStack?.dataset.markRead || 'Mark read',
            dismiss: popupStack?.dataset.dismiss || 'Dismiss',
            empty: popupStack?.dataset.empty || 'No notifications yet.',
            statusAccepted: popupStack?.dataset.statusAccepted || 'Accepted',
            statusDeclined: popupStack?.dataset.statusDeclined || 'Declined',
            statusPending: popupStack?.dataset.statusPending || 'Pending',
            tcUntimed: popupStack?.dataset.tcUntimed || 'Untimed',
            tc1d: popupStack?.dataset.tc1d || '1 day / move',
            tc2d: popupStack?.dataset.tc2d || '2 days / move',
            tc3d: popupStack?.dataset.tc3d || '3 days / move',
            tc7d: popupStack?.dataset.tc7d || '7 days / move',
            rated: popupStack?.dataset.rated || 'Rated',
            casual: popupStack?.dataset.casual || 'Casual',
            pmSent: popupStack?.dataset.pmSent || 'Message sent.',
            pmError: popupStack?.dataset.pmError || 'Could not send message.',
        };

        const escHtml = (s) => String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');

        const formatUtcShort = (iso) => (iso ? String(iso).replace('T', ' ').replace(/Z$/, ' UTC') : '');

        const shownPopupIds = new Set();
        try {
            const saved = JSON.parse(sessionStorage.getItem('4k_shown_notifs') || '[]');
            if (Array.isArray(saved)) saved.forEach((id) => shownPopupIds.add(Number(id)));
        } catch (_) {}
        const rememberPopupId = (id) => {
            shownPopupIds.add(Number(id));
            try {
                const arr = Array.from(shownPopupIds).slice(-60);
                sessionStorage.setItem('4k_shown_notifs', JSON.stringify(arr));
            } catch (_) {}
        };

        const updateNavBadge = (count) => {
            if (!navBadge) return;
            const n = Number(count) || 0;
            if (n > 0) {
                navBadge.textContent = n > 99 ? '99+' : String(n);
                navBadge.hidden = false;
            } else {
                navBadge.textContent = '0';
                navBadge.hidden = true;
            }
        };

        const markNotifRead = async (id) => {
            try {
                const res = await fetch(`/api/notifications/${encodeURIComponent(id)}/read`, {
                    method: 'POST',
                    credentials: 'same-origin',
                });
                const data = await res.json();
                if (data && typeof data.unread_count === 'number') {
                    updateNavBadge(data.unread_count);
                }
            } catch (_) {}
        };

        const respondChallenge = async (challengeId, action, notifId) => {
            try {
                const res = await fetch(`/api/challenges/${encodeURIComponent(challengeId)}/respond`, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action }),
                });
                const data = await res.json();
                if (notifId) await markNotifRead(notifId);
                if (data && data.ok && data.status === 'accepted' && data.url) {
                    window.location.href = data.url;
                    return;
                }
                if (notifDlg && notifDlg.open) loadNotificationsInbox();
            } catch (_) {}
        };

        window.openPmDialog = function (targetUser, defaultSubject = '') {
            if (!pmDlg || !targetUser) return;
            pmToId.value = String(targetUser.id || '');
            pmToDisplay.innerHTML = targetUser.userinfo_html || escHtml(targetUser.fullname || targetUser.name || '');
            pmTitleInput.value = defaultSubject;
            pmBodyInput.value = '';
            if (pmStatusMsg) {
                pmStatusMsg.hidden = true;
                pmStatusMsg.textContent = '';
            }
            pmDlg.showModal();
            setTimeout(() => (defaultSubject ? pmBodyInput : pmTitleInput).focus(), 30);
        };

        const closePmDlg = () => {
            if (pmDlg && pmDlg.open) pmDlg.close();
        };
        if (btnClosePmX) btnClosePmX.addEventListener('click', closePmDlg);
        if (btnCancelPm) btnCancelPm.addEventListener('click', closePmDlg);
        if (pmDlg) {
            pmDlg.addEventListener('click', (ev) => {
                if (ev.target === pmDlg) closePmDlg();
            });
        }
        if (pmForm) {
            pmForm.addEventListener('submit', async (ev) => {
                ev.preventDefault();
                const to_user_id = pmToId.value.trim();
                const title = pmTitleInput.value.trim();
                const body = pmBodyInput.value.trim();
                if (!to_user_id || !title || !body) return;
                try {
                    const res = await fetch('/api/messages', {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ to_user_id: Number(to_user_id), title, body }),
                    });
                    const data = await res.json();
                    if (data && data.ok) {
                        if (pmStatusMsg) {
                            pmStatusMsg.textContent = NL.pmSent;
                            pmStatusMsg.className = 'pm-status-msg is-ok';
                            pmStatusMsg.hidden = false;
                        }
                        setTimeout(closePmDlg, 650);
                    } else if (pmStatusMsg) {
                        pmStatusMsg.textContent = NL.pmError;
                        pmStatusMsg.className = 'pm-status-msg is-err';
                        pmStatusMsg.hidden = false;
                    }
                } catch (_) {
                    if (pmStatusMsg) {
                        pmStatusMsg.textContent = NL.pmError;
                        pmStatusMsg.className = 'pm-status-msg is-err';
                        pmStatusMsg.hidden = false;
                    }
                }
            });
        }

        const buildNotifCard = (item, isPopup) => {
            const card = document.createElement('div');
            card.className = isPopup
                ? 'notif-popup-card'
                : `notif-item${item.read ? ' is-read' : ' is-unread'}`;
            card.dataset.notifId = String(item.id);

            const tcMap = { '1d': NL.tc1d, '2d': NL.tc2d, '3d': NL.tc3d, '7d': NL.tc7d, untimed: NL.tcUntimed };
            const tcLabel = tcMap[item.time_control] || item.time_control || '';
            const ratedLabel = item.rated ? NL.rated : NL.casual;
            let heading = '';
            let bodyHtml = '';
            let actionsHtml = '';

            if (item.type === 'message') {
                heading = `&#9993; ${escHtml(NL.msgFrom)}`;
                bodyHtml =
                    `<div class="notif-sender">${item.from_userinfo_html || escHtml(item.from_name)}</div>` +
                    `<div class="notif-msg-title">${escHtml(item.title)}</div>` +
                    `<div class="notif-msg-body">${escHtml(item.body)}</div>`;
                actionsHtml = `<button type="button" class="btn btn-sm btn-accent" data-action="reply">${escHtml(NL.reply)}</button>`;
            } else if (item.type === 'defy') {
                heading = `&#9876; ${escHtml(NL.defyFrom)}`;
                bodyHtml =
                    `<div class="notif-sender">${item.from_userinfo_html || escHtml(item.from_name)}</div>` +
                    `<div class="notif-meta">${escHtml(tcLabel)} &middot; ${escHtml(ratedLabel)}</div>`;
                if (item.challenge_status === 'pending') {
                    actionsHtml =
                        `<button type="button" class="btn btn-sm" data-action="accept">${escHtml(NL.accept)}</button>` +
                        `<button type="button" class="btn btn-sm btn-danger" data-action="decline">${escHtml(NL.decline)}</button>`;
                } else if (item.challenge_status === 'accepted' && item.table_id) {
                    actionsHtml = `<a class="btn btn-sm" href="/lounge?table=${encodeURIComponent(item.table_id)}">${escHtml(NL.openTable)}</a>`;
                } else {
                    const st = item.challenge_status === 'accepted' ? NL.statusAccepted : NL.statusDeclined;
                    actionsHtml = `<span class="oxi-badge">${escHtml(st)}</span>`;
                }
            } else if (item.type === 'defy_accepted') {
                heading = `&#9876; ${escHtml(NL.defyAccepted)}`;
                bodyHtml =
                    `<div class="notif-sender">${item.from_userinfo_html || escHtml(item.from_name)}</div>` +
                    `<div class="notif-meta">${escHtml(tcLabel)} &middot; ${escHtml(ratedLabel)}</div>`;
                if (item.table_id) {
                    actionsHtml = `<a class="btn btn-sm" data-action="open-table" href="/lounge?table=${encodeURIComponent(item.table_id)}">${escHtml(NL.openTable)}</a>`;
                }
            } else if (item.type === 'defy_declined') {
                heading = `&#9876; ${escHtml(NL.defyDeclined)}`;
                bodyHtml =
                    `<div class="notif-sender">${item.from_userinfo_html || escHtml(item.from_name)}</div>` +
                    `<div class="notif-meta">${escHtml(tcLabel)}</div>`;
            }

            if (isPopup) {
                actionsHtml += `<button type="button" class="btn btn-sm btn-ghost" data-action="dismiss">${escHtml(NL.dismiss)}</button>`;
            } else if (!item.read) {
                actionsHtml += `<button type="button" class="btn btn-sm btn-ghost" data-action="mark-read">${escHtml(NL.markRead)}</button>`;
            }

            card.innerHTML =
                `<div class="notif-head">` +
                `<span class="notif-type">${heading}</span>` +
                `<span class="notif-time">${escHtml(formatUtcShort(item.created_at))}</span>` +
                `</div>` +
                `<div class="notif-content">${bodyHtml}</div>` +
                `<div class="notif-actions">${actionsHtml}</div>`;

            card.addEventListener('click', async (ev) => {
                const btn = ev.target.closest('[data-action]');
                if (!btn) return;
                const act = btn.dataset.action;
                if (act === 'dismiss') {
                    await markNotifRead(item.id);
                    card.remove();
                } else if (act === 'mark-read') {
                    await markNotifRead(item.id);
                    card.classList.remove('is-unread');
                    card.classList.add('is-read');
                    btn.remove();
                } else if (act === 'reply') {
                    await markNotifRead(item.id);
                    if (isPopup) card.remove();
                    if (notifDlg && notifDlg.open) notifDlg.close();
                    const subj = item.title && !/^re:/i.test(item.title) ? `Re: ${item.title}` : (item.title || '');
                    window.openPmDialog(
                        { id: item.from_user_id, fullname: item.from_name, userinfo_html: item.from_userinfo_html },
                        subj
                    );
                } else if (act === 'accept' || act === 'decline') {
                    btn.disabled = true;
                    await respondChallenge(item.challenge_id, act, item.id);
                    if (isPopup) card.remove();
                } else if (act === 'open-table') {
                    await markNotifRead(item.id);
                }
            });

            return card;
        };

        const showNotifPopups = (items) => {
            if (!popupStack || !Array.isArray(items) || !items.length) return;
            let addedAny = false;
            for (const item of items) {
                if (shownPopupIds.has(Number(item.id))) continue;
                rememberPopupId(item.id);
                if (popupStack.querySelector(`[data-notif-id="${item.id}"]`)) continue;
                popupStack.appendChild(buildNotifCard(item, true));
                addedAny = true;
            }
            if (addedAny && window.chessSounds) {
                if (typeof window.chessSounds.playOffer === 'function') {
                    window.chessSounds.playOffer();
                } else if (typeof window.chessSounds.playMessage === 'function') {
                    window.chessSounds.playMessage();
                }
            }
        };

        window.handleIncomingNotifications = function (items, unreadCount) {
            if (typeof unreadCount === 'number') updateNavBadge(unreadCount);
            if (Array.isArray(items) && items.length) {
                showNotifPopups(items);
            }
            if (notifDlg && notifDlg.open) {
                loadNotificationsInbox();
            }
        };

        const loadNotificationsInbox = async () => {
            if (!notifList) return;
            try {
                const res = await fetch('/api/notifications', { credentials: 'same-origin' });
                const data = await res.json();
                if (!data || !data.ok) return;
                updateNavBadge(data.unread_count);
                notifList.innerHTML = '';
                if (!data.items || !data.items.length) {
                    notifList.innerHTML = `<p class="lounge-empty">${escHtml(NL.empty)}</p>`;
                    return;
                }
                for (const item of data.items) {
                    notifList.appendChild(buildNotifCard(item, false));
                }
            } catch (_) {}
        };

        if (btnOpenNotifs && notifDlg) {
            btnOpenNotifs.addEventListener('click', () => {
                notifDlg.showModal();
                loadNotificationsInbox();
            });
            if (btnCloseNotifs) btnCloseNotifs.addEventListener('click', () => notifDlg.close());
            if (btnCloseNotifsX) btnCloseNotifsX.addEventListener('click', () => notifDlg.close());
            notifDlg.addEventListener('click', (ev) => {
                if (ev.target === notifDlg) notifDlg.close();
            });
        }
        if (btnReadAll) {
            btnReadAll.addEventListener('click', async () => {
                try {
                    await fetch('/api/notifications/read-all', {
                        method: 'POST',
                        credentials: 'same-origin',
                    });
                    updateNavBadge(0);
                    if (popupStack) popupStack.innerHTML = '';
                    loadNotificationsInbox();
                } catch (_) {}
            });
        }

        const sendPing = () => {
            if (document.visibilityState !== 'visible') return;
            fetch('/api/ping', {
                method: 'POST',
                credentials: 'same-origin',
                keepalive: true,
            })
                .then((res) => (res.ok ? res.json() : null))
                .then((data) => {
                    if (!data || !data.ok) return;
                    updateNavBadge(data.unread_count);
                    if (!data.playing_timed && Array.isArray(data.pending) && data.pending.length) {
                        showNotifPopups(data.pending);
                    }
                })
                .catch(() => {});
        };
        sendPing();
        setInterval(sendPing, 25000);
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') sendPing();
        });
    }
});

// Register PWA Service Worker for installability & offline shell caching
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
}
