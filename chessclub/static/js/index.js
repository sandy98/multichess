console.log('Loaded');

window.togglePasswordField = function (inputId, btn) {
    const inp = document.getElementById(inputId);
    if (!inp) return;
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    if (btn) {
        btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    }
};

// Register PWA Service Worker for installability & offline shell caching
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
}
