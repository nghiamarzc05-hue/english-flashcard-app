// ========================================================
// FILE: idioms.js - MODULE TRA CỨU & HỌC 1.000 IDIOM
// Hỗ trợ tìm kiếm, lọc theo 26 nhóm chủ đề và mức độ hay dùng.
// ========================================================
(function () {
    'use strict';

    const PAGE_SIZE = 60;

    let allIdioms = [];
    let currentTopic = 'all';
    let currentFreq = 'all';
    let query = '';
    let visibleLimit = PAGE_SIZE;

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
        const src = window.IDIOMS_DATA || {};
        allIdioms = Array.isArray(src.idioms) ? src.idioms : [];
    }

    function populateFilters() {
        const topicSel = document.getElementById('idiomsTopicFilter');
        if (!topicSel) return;
        const topicMap = new Map();
        allIdioms.forEach((it) => {
            const t = String(it.topic_vi || '').trim();
            if (t) topicMap.set(t, (topicMap.get(t) || 0) + 1);
        });
        const topics = [...topicMap.keys()].sort((a, b) => a.localeCompare(b, 'vi'));
        topicSel.innerHTML = `<option value="all">Tất cả chủ đề (${topics.length})</option>`;
        topics.forEach((t) => {
            const opt = document.createElement('option');
            opt.value = t;
            opt.textContent = `${t} (${topicMap.get(t)})`;
            topicSel.appendChild(opt);
        });
        topicSel.value = topics.includes(currentTopic) ? currentTopic : 'all';
    }

    function idiomSortKey(str) {
        return String(str || '').replace(/^[^a-zA-Z0-9]+/, '').trim().toLowerCase();
    }

    function compareIdioms(a, b) {
        const ka = idiomSortKey(a.idiom);
        const kb = idiomSortKey(b.idiom);
        const cmp = ka.localeCompare(kb, 'en', { sensitivity: 'base' });
        if (cmp !== 0) return cmp;
        return String(a.idiom || '').localeCompare(String(b.idiom || ''), 'en', { sensitivity: 'base' });
    }

    function getFiltered() {
        const q = query.trim().toLowerCase();
        const filtered = allIdioms.filter((it) => {
            if (currentTopic !== 'all' && it.topic_vi !== currentTopic) return false;
            if (currentFreq !== 'all' && String(it.frequency_level) !== currentFreq) return false;
            if (q) {
                const hay = `${it.idiom || ''} ${it.meaning_vi || ''} ${it.usage_vi || ''} ${it.example_en || ''} ${it.example_vi || ''} ${it.topic_vi || ''} ${it.topic_en || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const grouped = new Map();
        filtered.forEach((it) => {
            const topic = String(it.topic_vi || '').trim() || 'Khác';
            if (!grouped.has(topic)) grouped.set(topic, []);
            grouped.get(topic).push(it);
        });

        const orderedTopics = [...grouped.keys()].sort((a, b) => a.localeCompare(b, 'vi'));
        const ordered = [];
        const groupCounts = new Map();
        orderedTopics.forEach((topic) => {
            const items = grouped.get(topic).sort(compareIdioms);
            groupCounts.set(topic, items.length);
            items.forEach((it) => ordered.push(it));
        });

        return { ordered, groupCounts };
    }

    function render() {
        const countEl = document.getElementById('idiomsResultCount');
        const totalBadge = document.getElementById('idiomsTotalBadge');
        const listEl = document.getElementById('idiomsList');
        const loadMoreWrap = document.getElementById('idiomsLoadMoreWrap');
        const loadMoreBtn = document.getElementById('idiomsLoadMoreBtn');
        const emptyEl = document.getElementById('idiomsEmptyState');

        const topicCount = new Set(allIdioms.map((x) => x.topic_vi).filter(Boolean)).size;
        if (totalBadge) totalBadge.innerText = `${allIdioms.length} idiom • ${topicCount} chủ đề`;

        const { ordered: filtered, groupCounts } = getFiltered();
        if (countEl) countEl.innerText = `${filtered.length} kết quả`;

        if (!listEl) return;
        if (filtered.length === 0) {
            listEl.innerHTML = '';
            if (loadMoreWrap) loadMoreWrap.style.display = 'none';
            if (emptyEl) emptyEl.style.display = 'block';
            return;
        }

        if (emptyEl) emptyEl.style.display = 'none';
        const slice = filtered.slice(0, visibleLimit);

        let lastTopic = null;
        listEl.innerHTML = slice.map((it, idx) => {
            const topic = String(it.topic_vi || '').trim() || 'Khác';
            let headerHtml = '';
            if (topic !== lastTopic) {
                lastTopic = topic;
                const totalInTopic = groupCounts.get(topic) || 0;
                headerHtml = `
                    <div class="idiom-group-header">
                        <span class="idiom-group-title">${escapeText(topic)}</span>
                        <span class="idiom-group-count">${totalInTopic} idiom</span>
                    </div>
                `;
            }
            const lvl = Number(it.frequency_level) || 2;
            const freqLabel = it.frequency_label_vi || (lvl === 3 ? 'Rất hay dùng' : lvl === 1 ? 'Ít gặp hơn' : 'Khá hay dùng');
            return `${headerHtml}
                <article class="idiom-card">
                    <div class="idiom-card-top">
                        <span class="idiom-topic-tag">${escapeText(it.topic_vi || '')}</span>
                        <span class="idiom-freq-badge freq-${lvl}">${escapeText(freqLabel)}</span>
                    </div>
                    <div class="idiom-title-row">
                        <h3 class="idiom-phrase">${escapeText(it.idiom || '')}</h3>
                        <button type="button" class="verb-speak-btn" data-speak-idiom="${idx}" title="Nghe idiom">
                            <i class="fa-solid fa-volume-high"></i>
                        </button>
                    </div>
                    <p class="idiom-meaning">${escapeText(it.meaning_vi || '')}</p>
                    ${it.usage_vi ? `<p class="idiom-usage"><i class="fa-solid fa-circle-info"></i> ${escapeText(it.usage_vi)}</p>` : ''}
                    <div class="idiom-example-box">
                        <div class="idiom-example-en-row">
                            <span class="idiom-example-en">${escapeText(it.example_en || '')}</span>
                            <button type="button" class="verb-speak-btn" data-speak-ex="${idx}" title="Nghe câu ví dụ">
                                <i class="fa-solid fa-volume-high"></i>
                            </button>
                        </div>
                        ${it.example_vi ? `<p class="idiom-example-vi">${escapeText(it.example_vi)}</p>` : ''}
                    </div>
                </article>
            `;
        }).join('');

        listEl.querySelectorAll('[data-speak-idiom]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const it = slice[parseInt(btn.dataset.speakIdiom, 10)];
                if (it) speak(it.idiom);
            });
        });
        listEl.querySelectorAll('[data-speak-ex]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const it = slice[parseInt(btn.dataset.speakEx, 10)];
                if (it) speak(it.example_en);
            });
        });

        const remaining = filtered.length - slice.length;
        if (loadMoreWrap && loadMoreBtn) {
            if (remaining > 0) {
                loadMoreWrap.style.display = 'flex';
                loadMoreBtn.innerText = `Xem thêm (${remaining} idiom còn lại)`;
            } else {
                loadMoreWrap.style.display = 'none';
            }
        }
    }

    function bindEvents() {
        const searchInput = document.getElementById('idiomsSearchInput');
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                query = searchInput.value || '';
                visibleLimit = PAGE_SIZE;
                render();
            });
        }

        const topicSel = document.getElementById('idiomsTopicFilter');
        if (topicSel) {
            topicSel.addEventListener('change', () => {
                currentTopic = topicSel.value || 'all';
                visibleLimit = PAGE_SIZE;
                render();
            });
        }

        const freqSel = document.getElementById('idiomsFreqFilter');
        if (freqSel) {
            freqSel.addEventListener('change', () => {
                currentFreq = freqSel.value || 'all';
                visibleLimit = PAGE_SIZE;
                render();
            });
        }

        const loadMoreBtn = document.getElementById('idiomsLoadMoreBtn');
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => {
                visibleLimit += PAGE_SIZE;
                render();
            });
        }
    }

    function init() {
        try {
            loadData();
            populateFilters();
            bindEvents();
            render();
        } catch (err) {
            console.error('[idioms] Lỗi khởi tạo:', err);
        }
    }

    window.IdiomsModule = {
        onEnterView: render,
        getCounts: () => ({
            total: allIdioms.length,
            topics: new Set(allIdioms.map((x) => x.topic_vi).filter(Boolean)).size
        })
    };

    document.addEventListener('DOMContentLoaded', init);
})();
