// ========================================================
// FILE: irregular-verbs.js - MODULE ĐỘNG TỪ BẤT QUY TẮC
// Hiển thị 2 tab: Đầy đủ (180) & Hay dùng (106), tìm kiếm V1/V2/V3/nghĩa.
// ========================================================
(function () {
    'use strict';

    let fullList = [];
    let commonList = [];
    let activeTab = 'full'; // 'full' | 'common'
    let query = '';
    let ipaVariant = 'en-GB';

    const escapeText = (s) => {
        if (typeof window.esc === 'function') return window.esc(s);
        return String(s ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    };

    const speak = (text) => {
        if (text && typeof window.playWordSound === 'function') {
            window.playWordSound(text);
        }
    };

    function loadData() {
        const src = window.IRREGULAR_VERBS_DATA || {};
        const tables = src.tables || {};
        fullList = Array.isArray(tables.full) ? tables.full : [];
        commonList = Array.isArray(tables.common)
            ? tables.common
            : fullList.filter((v) => Boolean(v && v.common));
        ipaVariant = (src.meta && src.meta.ipa_variant) ? String(src.meta.ipa_variant) : 'en-GB';
    }

    function getFiltered() {
        const base = activeTab === 'common' ? commonList : fullList;
        const q = query.trim().toLowerCase();
        if (!q) return base;
        return base.filter((v) => {
            const hay = `${v.v1 || ''} ${v.v2 || ''} ${v.v3 || ''} ${v.meaning_vi || ''}`.toLowerCase();
            return hay.includes(q);
        });
    }

    function render() {
        const fullCountEl = document.getElementById('verbsFullCount');
        const commonCountEl = document.getElementById('verbsCommonCount');
        const resultCountEl = document.getElementById('verbsResultCount');
        const ipaTagEl = document.getElementById('verbsIpaVariant');
        const tbody = document.getElementById('verbsTableBody');
        const emptyEl = document.getElementById('verbsEmptyState');
        const tableWrap = document.getElementById('verbsTableWrap');

        if (fullCountEl) fullCountEl.innerText = fullList.length;
        if (commonCountEl) commonCountEl.innerText = commonList.length;
        if (ipaTagEl) ipaTagEl.innerText = `IPA: ${ipaVariant}`;

        document.querySelectorAll('[data-verbs-tab]').forEach((btn) => {
            const active = btn.dataset.verbsTab === activeTab;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
        });

        const rows = getFiltered();
        if (resultCountEl) resultCountEl.innerText = `${rows.length} động từ`;

        if (!tbody) return;
        if (rows.length === 0) {
            tbody.innerHTML = '';
            if (tableWrap) tableWrap.style.display = 'none';
            if (emptyEl) emptyEl.style.display = 'block';
            return;
        }

        if (tableWrap) tableWrap.style.display = 'block';
        if (emptyEl) emptyEl.style.display = 'none';

        tbody.innerHTML = rows.map((v, idx) => {
            const ipa = v.ipa || {};
            const v1 = String(v.v1 || '');
            const v2 = String(v.v2 || '');
            const v3 = String(v.v3 || '');
            const commonBadge = v.common ? '<span class="verb-common-dot" title="Động từ hay dùng">★</span>' : '';
            return `
                <tr class="verb-row">
                    <td class="verb-idx" data-label="#">${idx + 1}</td>
                    <td class="verb-form" data-label="V1 (Nguyên mẫu)">
                        <div class="verb-form-top">
                            <strong>${escapeText(v1)}</strong>${commonBadge}
                            <button type="button" class="verb-speak-btn" data-speak="${escapeText(v1)}" title="Nghe ${escapeText(v1)}"><i class="fa-solid fa-volume-high"></i></button>
                        </div>
                        <span class="verb-ipa">${escapeText(ipa.v1 || '')}</span>
                    </td>
                    <td class="verb-form" data-label="V2 (Quá khứ)">
                        <div class="verb-form-top">
                            <strong>${escapeText(v2)}</strong>
                            <button type="button" class="verb-speak-btn" data-speak="${escapeText(v2)}" title="Nghe ${escapeText(v2)}"><i class="fa-solid fa-volume-high"></i></button>
                        </div>
                        <span class="verb-ipa">${escapeText(ipa.v2 || '')}</span>
                    </td>
                    <td class="verb-form" data-label="V3 (Phân từ 2)">
                        <div class="verb-form-top">
                            <strong>${escapeText(v3)}</strong>
                            <button type="button" class="verb-speak-btn" data-speak="${escapeText(v3)}" title="Nghe ${escapeText(v3)}"><i class="fa-solid fa-volume-high"></i></button>
                        </div>
                        <span class="verb-ipa">${escapeText(ipa.v3 || '')}</span>
                    </td>
                    <td class="verb-meaning" data-label="Nghĩa tiếng Việt">${escapeText(v.meaning_vi || '')}</td>
                </tr>
            `;
        }).join('');

        tbody.querySelectorAll('.verb-speak-btn').forEach((btn) => {
            btn.addEventListener('click', () => speak(btn.dataset.speak || ''));
        });
    }

    function bindEvents() {
        document.querySelectorAll('[data-verbs-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
                activeTab = btn.dataset.verbsTab || 'full';
                render();
            });
        });

        const searchInput = document.getElementById('verbsSearchInput');
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                query = searchInput.value || '';
                render();
            });
        }
    }

    function init() {
        try {
            loadData();
            bindEvents();
            render();
        } catch (err) {
            console.error('[irregular-verbs] Lỗi khởi tạo:', err);
        }
    }

    window.IrregularVerbsModule = {
        onEnterView: render,
        getCounts: () => ({ full: fullList.length, common: commonList.length })
    };

    document.addEventListener('DOMContentLoaded', init);
})();
