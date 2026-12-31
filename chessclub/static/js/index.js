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

window.togglePasswordField = function (inputId, btn) {
    const inp = document.getElementById(inputId);
    if (!inp) return;
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    if (btn) {
        const showLabel = btn.dataset.showLabel || 'Show password';
        const hideLabel = btn.dataset.hideLabel || 'Hide password';
        btn.setAttribute('aria-label', show ? hideLabel : showLabel);
    }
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

window.addEventListener('DOMContentLoaded', () => {
    const currentTheme = document.documentElement.dataset.theme || 'chessy-light';
    window.applyChessTheme(currentTheme, false);

    const currentBoardTheme = document.documentElement.dataset.boardTheme || 'wood';
    updateBoardSwatch(currentBoardTheme);

    const soundAttr = document.documentElement.dataset.soundEnabled;
    window.applyChessSound(soundAttr !== '0', false);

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
});

// Register PWA Service Worker for installability & offline shell caching
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
}
