const THEME_NAV_COLORS = {
    'chessy-light': { bg: '#5c381e', fg: '#fffdf8', sel: '#f0d9b5' },
    'chessy-dark': { bg: '#1d1814', fg: '#efe7da', sel: '#c79a4b' },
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

window.changeChessLang = function (lang) {
    fetch(`/set-lang/${encodeURIComponent(lang)}`, { credentials: 'same-origin' })
        .then(() => window.location.reload())
        .catch(() => window.location.reload());
};

window.addEventListener('DOMContentLoaded', () => {
    const currentTheme = document.documentElement.dataset.theme || 'chessy-light';
    window.applyChessTheme(currentTheme, false);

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
});

// Register PWA Service Worker for installability & offline shell caching
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
}
