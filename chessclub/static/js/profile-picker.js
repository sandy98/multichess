// Shared interactive Country Flag & Avatar (stock + resized upload) picker
(function () {
    const initPicker = () => {
        const countrySelect = document.getElementById('country-select');
        const flagPreview = document.getElementById('country-flag-preview');
        const flagsJsonEl = document.getElementById('countries-flags-data');

        if (countrySelect && flagPreview && flagsJsonEl) {
            let flagsMap = {};
            try {
                flagsMap = JSON.parse(flagsJsonEl.textContent || '{}');
            } catch (_) {}
            countrySelect.addEventListener('change', () => {
                const svg = flagsMap[countrySelect.value] || '';
                flagPreview.innerHTML = svg;
            });
        }

        const avatarInput = document.getElementById('avatar-value');
        const avatarPreview = document.getElementById('avatar-preview');
        const avatarGrid = document.getElementById('avatar-grid');
        const fileInput = document.getElementById('avatar-file');

        if (avatarInput && avatarPreview && avatarGrid) {
            const buttons = Array.from(avatarGrid.querySelectorAll('.avatar-choice'));
            buttons.forEach((btn) => {
                btn.addEventListener('click', () => {
                    const id = btn.dataset.avatarId || '';
                    const img = btn.querySelector('img');
                    avatarInput.value = id;
                    if (img) avatarPreview.src = img.src;
                    buttons.forEach((b) => b.classList.toggle('is-selected', b === btn));
                    if (fileInput) fileInput.value = '';
                });
            });

            if (fileInput) {
                fileInput.addEventListener('change', () => {
                    const file = fileInput.files && fileInput.files[0];
                    if (!file || !file.type.startsWith('image/')) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                        const img = new Image();
                        img.onload = () => {
                            const size = 128;
                            const canvas = document.createElement('canvas');
                            canvas.width = size;
                            canvas.height = size;
                            const ctx = canvas.getContext('2d');
                            if (!ctx) return;

                            // Center-crop square
                            const minSide = Math.min(img.width, img.height);
                            const sx = Math.floor((img.width - minSide) / 2);
                            const sy = Math.floor((img.height - minSide) / 2);
                            ctx.fillStyle = '#ffffff';
                            ctx.fillRect(0, 0, size, size);
                            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

                            let dataUrl = canvas.toDataURL('image/jpeg', 0.85);
                            if (dataUrl.length > 46000) {
                                dataUrl = canvas.toDataURL('image/jpeg', 0.65);
                            }
                            avatarInput.value = dataUrl;
                            avatarPreview.src = dataUrl;
                            buttons.forEach((b) => b.classList.remove('is-selected'));
                        };
                        img.src = String(reader.result || '');
                    };
                    reader.readAsDataURL(file);
                });
            }
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPicker);
    } else {
        initPicker();
    }
})();
