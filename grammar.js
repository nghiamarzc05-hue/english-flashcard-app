// ========================================================
// FILE: grammar.js - MODULE NGỮ PHÁP ĐỘC LẬP
// Tách biệt hoàn toàn dữ liệu & tiến độ với phần Từ vựng.
// ========================================================
(function () {
    'use strict';

    const STORAGE_KEY = 'grammarProgress';

    let chapters = [];
    let currentFilter = 'all'; // 'all' | 'unstarted' | 'in_progress' | 'completed'
    let currentGroup = 'all';
    let currentQuery = '';
    let currentChapterId = null;
    let currentSubTab = 'theory'; // 'theory' | 'exercises'
    let currentAnswers = {}; // { [exIdx]: value }
    let graded = false;
    let progress = {
        completedChapters: [],
        exerciseScores: {}, // { [chapterId]: { best, total, attempts } }
        lastChapterId: null
    };

    const escapeText = (s) => {
        if (typeof window.esc === 'function') return window.esc(s);
        return String(s ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    };

    const notify = (msg, type) => {
        if (typeof window.showToast === 'function') window.showToast(msg, type);
    };

    const speakText = (text) => {
        if (!text) return;
        if (typeof window.playWordSound === 'function') {
            window.playWordSound(text);
        }
    };

    const playFx = (kind) => {
        if (typeof window.AudioFX === 'undefined') return;
        if (kind === 'correct' && typeof window.AudioFX.playCorrect === 'function') window.AudioFX.playCorrect();
        if (kind === 'wrong' && typeof window.AudioFX.playWrong === 'function') window.AudioFX.playWrong();
    };

    function isValidProgress(v) {
        return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
    }

    function loadProgress() {
        const fallback = { completedChapters: [], exerciseScores: {}, lastChapterId: null };
        let loaded = fallback;
        if (typeof window.readJSON === 'function') {
            loaded = window.readJSON(STORAGE_KEY, fallback, isValidProgress);
        } else {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                const parsed = raw ? JSON.parse(raw) : null;
                if (isValidProgress(parsed)) loaded = parsed;
            } catch (err) {
                console.warn('[grammar] Lỗi đọc grammarProgress:', err);
            }
        }
        progress = {
            completedChapters: Array.isArray(loaded.completedChapters) ? loaded.completedChapters.filter((x) => typeof x === 'string') : [],
            exerciseScores: (loaded.exerciseScores && typeof loaded.exerciseScores === 'object' && !Array.isArray(loaded.exerciseScores)) ? loaded.exerciseScores : {},
            lastChapterId: typeof loaded.lastChapterId === 'string' ? loaded.lastChapterId : null
        };
    }

    function persistProgress() {
        if (typeof window.save === 'function') {
            return window.save(STORAGE_KEY, progress);
        }
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
            return true;
        } catch (err) {
            console.error('[grammar] Lỗi lưu grammarProgress:', err);
            notify('Không lưu được tiến độ ngữ pháp.', 'error');
            return false;
        }
    }

    function normalizeSection(sec, idx) {
        if (typeof sec === 'string') {
            return { title: `Phần ${idx + 1}`, formulas: [], content: sec, signals: [], notes: [], examples: [] };
        }
        if (!sec || typeof sec !== 'object') return null;
        const notes = Array.isArray(sec.notes)
            ? sec.notes
            : Array.isArray(sec.points)
                ? sec.points
                : Array.isArray(sec.rules)
                    ? sec.rules
                    : [];
        const formulas = Array.isArray(sec.formulas)
            ? sec.formulas.map((f) => String(f ?? '').trim()).filter(Boolean)
            : (sec.formula || sec.structure)
                ? [String(sec.formula || sec.structure).trim()]
                : [];
        const signals = Array.isArray(sec.signals)
            ? sec.signals.map((s) => String(s ?? '').trim()).filter(Boolean)
            : [];
        const examples = Array.isArray(sec.examples)
            ? sec.examples.map(normalizeExample).filter(Boolean)
            : [];
        return {
            title: String(sec.heading_vi || sec.title || sec.heading || `Phần ${idx + 1}`),
            formulas,
            content: String(sec.body_vi || sec.content || sec.description || sec.body || ''),
            signals,
            notes: notes.map((n) => String(n ?? '')).filter(Boolean),
            examples
        };
    }

    function normalizeExample(ex) {
        if (typeof ex === 'string') {
            return { en: ex, vi: '', note: '' };
        }
        if (!ex || typeof ex !== 'object') return null;
        const en = String(ex.en || ex.sentence || ex.example || '').trim();
        if (!en) return null;
        return {
            en,
            vi: String(ex.vi || ex.translation || ex.meaning_vi || '').trim(),
            note: String(ex.note_vi || ex.note || ex.explanation || '').trim()
        };
    }

    function normalizeMistake(m) {
        if (!m || typeof m !== 'object') return null;
        const wrong = String(m.wrong || '').trim();
        const correct = String(m.correct || '').trim();
        if (!wrong && !correct) return null;
        return {
            wrong,
            correct,
            note: String(m.note_vi || m.note || '').trim()
        };
    }

    function normalizeExercise(ex, idx) {
        if (!ex || typeof ex !== 'object') return null;
        const question = String(ex.question || ex.prompt || '').trim();
        if (!question) return null;
        const options = Array.isArray(ex.options) ? ex.options.map((o) => String(o ?? '')) : [];
        const isFill = ex.type === 'fill' || ex.type === 'fill_blank' || options.length === 0;
        let accepted = [];
        let answerIndex = -1;

        if (isFill) {
            if (Array.isArray(ex.answer)) accepted = ex.answer.map((a) => String(a ?? '').trim());
            else if (ex.answer !== undefined && ex.answer !== null) accepted = [String(ex.answer).trim()];
        } else {
            if (typeof ex.answer === 'number' && Number.isInteger(ex.answer) && ex.answer >= 0 && ex.answer < options.length) {
                answerIndex = ex.answer;
            } else if (typeof ex.answer === 'string') {
                answerIndex = options.findIndex((o) => o.trim().toLowerCase() === ex.answer.trim().toLowerCase());
            }
            if (answerIndex < 0 && typeof ex.correctIndex === 'number') answerIndex = ex.correctIndex;
        }

        return {
            id: String(ex.id || `ex-${idx + 1}`),
            type: isFill ? 'fill' : 'mcq',
            question,
            options,
            answerIndex,
            accepted,
            explanation: String(ex.explanation_vi || ex.explanation || ex.note || '').trim()
        };
    }

    function normalizeChapters(raw) {
        const list = Array.isArray(raw)
            ? raw
            : (raw && Array.isArray(raw.chapters))
                ? raw.chapters
                : [];
        const result = [];
        list.forEach((ch, idx) => {
            if (!ch || typeof ch !== 'object') {
                console.warn('[grammar] Bỏ qua chapter không hợp lệ:', ch);
                return;
            }
            const id = String(ch.id || `unit-${idx + 1}`).trim();
            const unitNum = Number.isInteger(ch.unit) ? ch.unit : idx + 1;
            const titleEn = String(ch.title_en || '').trim();
            const titleVi = String(ch.title_vi || '').trim();
            const title = String(ch.title || ch.ten || (titleEn && titleVi ? `${titleEn} — ${titleVi}` : (titleEn || titleVi)) || `Unit ${unitNum}`).trim();
            result.push({
                id,
                unit: unitNum,
                title,
                titleEn,
                titleVi,
                group: String(ch.group_vi || ch.group_en || '').trim(),
                groupEn: String(ch.group_en || '').trim(),
                subtitle: String(ch.goal_vi || ch.subtitle || ch.summary || ch.description || '').trim(),
                level: String(ch.level || ch.group_vi || '').trim(),
                summary: String(ch.summary_vi || '').trim(),
                sections: Array.isArray(ch.sections) ? ch.sections.map(normalizeSection).filter(Boolean) : [],
                examples: Array.isArray(ch.examples) ? ch.examples.map(normalizeExample).filter(Boolean) : [],
                commonMistakes: Array.isArray(ch.common_mistakes) ? ch.common_mistakes.map(normalizeMistake).filter(Boolean) : [],
                exercises: Array.isArray(ch.exercises) ? ch.exercises.map(normalizeExercise).filter(Boolean) : []
            });
        });
        return result;
    }

    function loadDataFromGlobal() {
        const source = window.GRAMMAR_DATA || window.grammarData || (Array.isArray(window.chapters) ? { chapters: window.chapters } : null);
        chapters = normalizeChapters(source);
    }

    function setData(data) {
        chapters = normalizeChapters(data);
        if (currentChapterId && !chapters.some((c) => c.id === currentChapterId)) {
            currentChapterId = null;
        }
        renderList();
        if (currentChapterId) renderDetail();
    }

    function getChapterStatus(ch) {
        if (progress.completedChapters.includes(ch.id)) return 'completed';
        const scoreObj = progress.exerciseScores[ch.id];
        if (scoreObj && scoreObj.attempts > 0) return 'in_progress';
        return 'unstarted';
    }

    function populateGroupFilter() {
        const sel = document.getElementById('grammarGroupFilter');
        if (!sel) return;
        const groups = [...new Set(chapters.map((c) => c.group).filter(Boolean))];
        sel.innerHTML = '<option value="all">Tất cả nhóm (' + groups.length + ')</option>';
        groups.forEach((g) => {
            const opt = document.createElement('option');
            opt.value = g;
            opt.textContent = g;
            sel.appendChild(opt);
        });
        sel.value = groups.includes(currentGroup) ? currentGroup : 'all';
        if (sel.value !== currentGroup) currentGroup = 'all';
    }

    function getFilteredChapters() {
        const q = currentQuery.trim().toLowerCase();
        return chapters.filter((ch) => {
            if (currentFilter !== 'all' && getChapterStatus(ch) !== currentFilter) return false;
            if (currentGroup !== 'all' && ch.group !== currentGroup) return false;
            if (q) {
                const hay = `unit ${ch.unit} ${ch.title} ${ch.titleEn} ${ch.titleVi} ${ch.group} ${ch.groupEn} ${ch.subtitle}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }

    function updateStats() {
        const total = chapters.length;
        const completed = chapters.filter((c) => progress.completedChapters.includes(c.id)).length;
        const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

        let totalEx = 0;
        let bestSum = 0;
        chapters.forEach((c) => {
            totalEx += c.exercises.length;
            const sc = progress.exerciseScores[c.id];
            if (sc && typeof sc.best === 'number') {
                bestSum += Math.min(sc.best, c.exercises.length);
            }
        });

        const setText = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.innerText = val;
        };
        setText('grammarStatCompleted', `${completed} / ${total}`);
        setText('grammarStatExercises', `${bestSum} / ${totalEx}`);
        setText('grammarStatProgress', `${pct}%`);

        const fill = document.getElementById('grammarOverallFill');
        if (fill) fill.style.width = `${pct}%`;

        let unstarted = 0, inProgress = 0;
        chapters.forEach((c) => {
            const st = getChapterStatus(c);
            if (st === 'unstarted') unstarted++;
            else if (st === 'in_progress') inProgress++;
        });
        setText('grammarCountAll', total);
        setText('grammarCountUnstarted', unstarted);
        setText('grammarCountInProgress', inProgress);
        setText('grammarCountCompleted', completed);

        const searchInput = document.getElementById('grammarSearchInput');
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                currentQuery = searchInput.value || '';
                renderList();
            });
        }

        const groupSelect = document.getElementById('grammarGroupFilter');
        if (groupSelect) {
            groupSelect.addEventListener('change', () => {
                currentGroup = groupSelect.value || 'all';
                renderList();
            });
        }

        document.querySelectorAll('[data-grammar-filter]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.grammarFilter === currentFilter);
        });
    }

    function renderList() {
        const listEl = document.getElementById('grammarUnitList');
        const listScreen = document.getElementById('grammarListScreen');
        const detailScreen = document.getElementById('grammarDetailScreen');
        if (listScreen) listScreen.style.display = 'block';
        if (detailScreen) detailScreen.style.display = 'none';

        updateStats();
        if (!listEl) return;
        listEl.innerHTML = '';

        if (chapters.length === 0) {
            listEl.innerHTML = `
                <div class="grammar-empty-state">
                    <i class="fa-solid fa-book-bookmark"></i>
                    <h3>Chưa có dữ liệu Ngữ pháp</h3>
                    <p>Hãy nạp file <code>data/grammar.js</code> theo cấu trúc <code>chapters[]</code> (gồm <code>id</code>, <code>title</code>, <code>sections[]</code>, <code>examples[]</code>, <code>exercises[]</code>).</p>
                </div>
            `;
            return;
        }

        const filtered = getFilteredChapters();
        if (filtered.length === 0) {
            listEl.innerHTML = `
                <div class="grammar-empty-state">
                    <i class="fa-solid fa-filter"></i>
                    <h3>Không có unit nào trong mục lọc này</h3>
                    <p>Chọn bộ lọc khác để xem danh sách chương ngữ pháp.</p>
                </div>
            `;
            return;
        }

        filtered.forEach((ch) => {
            const idx = chapters.findIndex((c) => c.id === ch.id);
            const status = getChapterStatus(ch);
            const scoreObj = progress.exerciseScores[ch.id];
            const statusLabel = status === 'completed'
                ? 'Đã hoàn thành'
                : status === 'in_progress'
                    ? 'Đang học'
                    : 'Chưa học';
            const card = document.createElement('button');
            card.type = 'button';
            card.className = `grammar-unit-card status-${status}`;
            card.innerHTML = `
                <div class="grammar-unit-top">
                    <span class="grammar-unit-index">UNIT ${ch.unit}${ch.level ? ` • ${escapeText(ch.level)}` : ''}</span>
                    <span class="grammar-status-badge status-${status}">${statusLabel}</span>
                </div>
                <h3 class="grammar-unit-title">${escapeText(ch.title)}</h3>
                ${ch.subtitle ? `<p class="grammar-unit-sub">${escapeText(ch.subtitle)}</p>` : ''}
                <div class="grammar-unit-meta">
                    <span><i class="fa-solid fa-layer-group"></i> ${ch.sections.length} mục</span>
                    <span><i class="fa-solid fa-quote-left"></i> ${ch.examples.length} ví dụ</span>
                    <span><i class="fa-solid fa-pen-to-square"></i> ${ch.exercises.length} bài tập</span>
                    ${scoreObj ? `<span class="grammar-unit-score"><i class="fa-solid fa-trophy"></i> ${scoreObj.best}/${ch.exercises.length}</span>` : ''}
                </div>
            `;
            card.addEventListener('click', () => openChapter(ch.id));
            listEl.appendChild(card);
        });
    }

    function openChapter(chapterId) {
        const ch = chapters.find((c) => c.id === chapterId);
        if (!ch) return;
        currentChapterId = ch.id;
        currentSubTab = 'theory';
        currentAnswers = {};
        graded = false;
        progress.lastChapterId = ch.id;
        persistProgress();
        renderDetail();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function renderDetail() {
        const ch = chapters.find((c) => c.id === currentChapterId);
        if (!ch) {
            renderList();
            return;
        }
        const listScreen = document.getElementById('grammarListScreen');
        const detailScreen = document.getElementById('grammarDetailScreen');
        if (listScreen) listScreen.style.display = 'none';
        if (detailScreen) detailScreen.style.display = 'block';

        const titleEl = document.getElementById('grammarDetailTitle');
        const subEl = document.getElementById('grammarDetailSubtitle');
        const levelEl = document.getElementById('grammarDetailLevel');
        const exCountEl = document.getElementById('grammarExerciseTabCount');
        const completeBtn = document.getElementById('grammarToggleCompleteBtn');
        const isDone = progress.completedChapters.includes(ch.id);

        if (titleEl) titleEl.innerText = ch.title;
        if (subEl) {
            subEl.innerText = ch.subtitle || '';
            subEl.style.display = ch.subtitle ? 'block' : 'none';
        }
        if (levelEl) {
            levelEl.innerText = ch.level || '';
            levelEl.style.display = ch.level ? 'inline-flex' : 'none';
        }
        if (exCountEl) exCountEl.innerText = ch.exercises.length;
        if (completeBtn) {
            completeBtn.classList.toggle('completed', isDone);
            completeBtn.innerHTML = isDone
                ? '<i class="fa-solid fa-circle-check"></i> <span>Đã hoàn thành</span>'
                : '<i class="fa-regular fa-circle-check"></i> <span>Đánh dấu hoàn thành</span>';
        }

        document.querySelectorAll('[data-grammar-tab]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.grammarTab === currentSubTab);
        });

        const theoryPane = document.getElementById('grammarTheoryPane');
        const exercisesPane = document.getElementById('grammarExercisesPane');
        if (theoryPane) theoryPane.style.display = currentSubTab === 'theory' ? 'block' : 'none';
        if (exercisesPane) exercisesPane.style.display = currentSubTab === 'exercises' ? 'block' : 'none';

        if (currentSubTab === 'theory') {
            renderTheoryPane(ch, theoryPane);
        } else {
            renderExercisesPane(ch, exercisesPane);
        }
    }

    function buildExampleCardHTML(ex, idx) {
        return `
            <div class="grammar-example-item">
                <div class="grammar-example-main">
                    <div class="grammar-example-en">${escapeText(ex.en)}</div>
                    ${ex.vi ? `<div class="grammar-example-vi">${escapeText(ex.vi)}</div>` : ''}
                    ${ex.note ? `<div class="grammar-example-note"><i class="fa-solid fa-circle-info"></i> ${escapeText(ex.note)}</div>` : ''}
                </div>
                <button type="button" class="example-speak-btn" data-speak-idx="${idx}" title="Nghe phát âm">
                    <i class="fa-solid fa-volume-high"></i>
                </button>
            </div>
        `;
    }

    function renderTheoryPane(ch, container) {
        if (!container) return;
        const sectionsHtml = ch.sections.length > 0
            ? ch.sections.map((sec) => `
                <article class="grammar-section-card">
                    <h4>${escapeText(sec.title)}</h4>
                    ${sec.formulas.map((f) => `<div class="grammar-formula-box">${escapeText(f)}</div>`).join('')}
                    ${sec.content ? `<p class="grammar-section-content">${escapeText(sec.content)}</p>` : ''}
                    ${sec.signals.length > 0 ? `<div class="grammar-signals-wrap"><span class="grammar-signals-label">Dấu hiệu:</span>${sec.signals.map((s) => `<span class="grammar-signal-chip">${escapeText(s)}</span>`).join('')}</div>` : ''}
                    ${sec.notes.length > 0 ? `<ul class="grammar-notes-list">${sec.notes.map((n) => `<li>${escapeText(n)}</li>`).join('')}</ul>` : ''}
                </article>
            `).join('')
            : '<div class="grammar-empty-inline">Unit này chưa có phần lý thuyết (sections[]).</div>';

        const mistakesHtml = ch.commonMistakes && ch.commonMistakes.length > 0
            ? `
                <div class="grammar-section-card">
                    <h4><i class="fa-solid fa-triangle-exclamation" style="color:var(--warning); margin-right:8px;"></i>Lỗi thường gặp</h4>
                    <div class="grammar-mistakes-list">
                        ${ch.commonMistakes.map((m) => `
                            <div class="grammar-mistake-item">
                                ${m.wrong ? `<div class="grammar-mistake-wrong"><i class="fa-solid fa-xmark"></i> ${escapeText(m.wrong)}</div>` : ''}
                                ${m.correct ? `<div class="grammar-mistake-correct"><i class="fa-solid fa-check"></i> ${escapeText(m.correct)}</div>` : ''}
                                ${m.note ? `<div class="grammar-example-note">${escapeText(m.note)}</div>` : ''}
                            </div>
                        `).join('')}
                    </div>
                </div>
            `
            : '';

        const summaryHtml = ch.summary
            ? `
                <div class="grammar-section-card grammar-summary-card">
                    <h4><i class="fa-solid fa-lightbulb" style="color:var(--warning); margin-right:8px;"></i>Tóm tắt &amp; mẹo nhớ</h4>
                    <p class="grammar-section-content">${escapeText(ch.summary)}</p>
                </div>
            `
            : '';

        const examplesHtml = ch.examples.length > 0
            ? `
                <div class="grammar-section-card">
                    <h4><i class="fa-solid fa-quote-left" style="color:var(--primary); margin-right:8px;"></i>Ví dụ minh họa</h4>
                    <div class="grammar-examples-list">
                        ${ch.examples.map((ex, i) => buildExampleCardHTML(ex, i)).join('')}
                    </div>
                </div>
            `
            : '';

        const ctaHtml = ch.exercises.length > 0
            ? `
                <div class="grammar-bottom-cta">
                    <button type="button" class="primary-action-btn" id="grammarGoExercisesBtn">
                        <i class="fa-solid fa-pen-to-square"></i> Làm bài tập (${ch.exercises.length} câu)
                    </button>
                </div>
            `
            : '';

        container.innerHTML = sectionsHtml + examplesHtml + mistakesHtml + summaryHtml + ctaHtml;

        container.querySelectorAll('[data-speak-idx]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const i = parseInt(btn.dataset.speakIdx, 10);
                if (ch.examples[i]) speakText(ch.examples[i].en);
            });
        });

        const goBtn = document.getElementById('grammarGoExercisesBtn');
        if (goBtn) {
            goBtn.addEventListener('click', () => {
                currentSubTab = 'exercises';
                renderDetail();
            });
        }
    }

    function checkExerciseAnswer(ex, userVal) {
        if (ex.type === 'mcq') {
            return Number(userVal) === ex.answerIndex;
        }
        const norm = String(userVal ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
        if (!norm) return false;
        return ex.accepted.some((a) => a.trim().toLowerCase().replace(/\s+/g, ' ') === norm);
    }

    function renderExercisesPane(ch, container) {
        if (!container) return;
        if (ch.exercises.length === 0) {
            container.innerHTML = '<div class="grammar-empty-state"><i class="fa-solid fa-pen-to-square"></i><h3>Chưa có bài tập</h3><p>Unit này chưa có câu hỏi trong <code>exercises[]</code>.</p></div>';
            return;
        }

        let summaryHtml = '';
        if (graded) {
            const correctCount = ch.exercises.filter((ex, idx) => checkExerciseAnswer(ex, currentAnswers[idx])).length;
            const total = ch.exercises.length;
            const pct = Math.round((correctCount / total) * 100);
            const passed = pct >= 80;
            summaryHtml = `
                <div class="grammar-score-banner ${passed ? 'passed' : 'retry'}">
                    <div>
                        <strong>Kết quả: ${correctCount} / ${total} (${pct}%)</strong>
                        <p>${passed ? 'Xuất sắc! Unit này đã được đánh dấu hoàn thành.' : 'Đạt từ 80% trở lên để tự động hoàn thành unit. Thử lại nhé!'}</p>
                    </div>
                </div>
            `;
        }

        const cardsHtml = ch.exercises.map((ex, idx) => {
            const userVal = currentAnswers[idx];
            const isCorrect = graded ? checkExerciseAnswer(ex, userVal) : null;
            const cardCls = graded ? (isCorrect ? 'is-correct' : 'is-wrong') : '';
            let bodyHtml = '';

            if (ex.type === 'mcq') {
                bodyHtml = `
                    <div class="grammar-options-grid">
                        ${ex.options.map((opt, optIdx) => {
                            const selected = Number(userVal) === optIdx;
                            let optCls = selected ? 'selected' : '';
                            if (graded) {
                                if (optIdx === ex.answerIndex) optCls += ' correct';
                                else if (selected && optIdx !== ex.answerIndex) optCls += ' wrong';
                            }
                            return `<button type="button" class="grammar-opt-btn ${optCls}" data-ex-idx="${idx}" data-opt-idx="${optIdx}" ${graded ? 'disabled' : ''}>${escapeText(opt)}</button>`;
                        }).join('')}
                    </div>
                `;
            } else {
                bodyHtml = `
                    <div class="grammar-fill-wrap">
                        <input type="text" class="grammar-fill-input" data-fill-idx="${idx}" value="${escapeText(userVal || '')}" placeholder="Nhập đáp án của bạn..." ${graded ? 'disabled' : ''}>
                        ${graded && !isCorrect && ex.accepted.length > 0 ? `<div class="grammar-correct-hint">Đáp án đúng: <strong>${escapeText(ex.accepted.join(' / '))}</strong></div>` : ''}
                    </div>
                `;
            }

            const explainHtml = graded && ex.explanation
                ? `<div class="grammar-explanation"><i class="fa-solid fa-lightbulb"></i> ${escapeText(ex.explanation)}</div>`
                : '';

            return `
                <article class="grammar-exercise-card ${cardCls}">
                    <div class="grammar-ex-head">
                        <span class="grammar-ex-num">Câu ${idx + 1}</span>
                        ${graded ? `<span class="grammar-ex-result">${isCorrect ? '✓ Đúng' : '✕ Chưa đúng'}</span>` : ''}
                    </div>
                    <p class="grammar-ex-question">${escapeText(ex.question)}</p>
                    ${bodyHtml}
                    ${explainHtml}
                </article>
            `;
        }).join('');

        const curIdx = chapters.findIndex((c) => c.id === ch.id);
        const nextChapter = curIdx >= 0 && curIdx < chapters.length - 1 ? chapters[curIdx + 1] : null;
        const actionsHtml = graded
            ? `
                <div class="grammar-bottom-cta">
                    <button type="button" class="action-pill-btn" id="grammarRetryBtn"><i class="fa-solid fa-rotate-right"></i> Làm lại</button>
                    ${nextChapter ? `<button type="button" class="primary-action-btn" id="grammarNextUnitBtn">Unit tiếp theo <i class="fa-solid fa-arrow-right"></i></button>` : ''}
                </div>
            `
            : `
                <div class="grammar-bottom-cta">
                    <button type="button" class="primary-action-btn" id="grammarSubmitBtn"><i class="fa-solid fa-check"></i> Kiểm tra đáp án</button>
                </div>
            `;

        container.innerHTML = summaryHtml + cardsHtml + actionsHtml;

        if (!graded) {
            container.querySelectorAll('.grammar-opt-btn').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const exIdx = parseInt(btn.dataset.exIdx, 10);
                    const optIdx = parseInt(btn.dataset.optIdx, 10);
                    currentAnswers[exIdx] = optIdx;
                    container.querySelectorAll(`.grammar-opt-btn[data-ex-idx="${exIdx}"]`).forEach((b) => {
                        b.classList.toggle('selected', parseInt(b.dataset.optIdx, 10) === optIdx);
                    });
                });
            });
            container.querySelectorAll('.grammar-fill-input').forEach((input) => {
                input.addEventListener('input', () => {
                    const exIdx = parseInt(input.dataset.fillIdx, 10);
                    currentAnswers[exIdx] = input.value;
                });
            });
            const submitBtn = document.getElementById('grammarSubmitBtn');
            if (submitBtn) submitBtn.addEventListener('click', () => submitExercises(ch));
        } else {
            const retryBtn = document.getElementById('grammarRetryBtn');
            if (retryBtn) {
                retryBtn.addEventListener('click', () => {
                    currentAnswers = {};
                    graded = false;
                    renderDetail();
                });
            }
            const nextBtn = document.getElementById('grammarNextUnitBtn');
            if (nextBtn && nextChapter) {
                nextBtn.addEventListener('click', () => openChapter(nextChapter.id));
            }
        }
    }

    function submitExercises(ch) {
        const correctCount = ch.exercises.filter((ex, idx) => checkExerciseAnswer(ex, currentAnswers[idx])).length;
        const total = ch.exercises.length;
        const pct = Math.round((correctCount / total) * 100);
        const prev = progress.exerciseScores[ch.id] || { best: 0, total, attempts: 0 };
        const nextBest = Math.max(prev.best || 0, correctCount);
        const nextCompleted = pct >= 80 && !progress.completedChapters.includes(ch.id)
            ? [...progress.completedChapters, ch.id]
            : progress.completedChapters;

        const prevSnapshot = JSON.parse(JSON.stringify(progress));
        progress.exerciseScores[ch.id] = { best: nextBest, total, attempts: (prev.attempts || 0) + 1 };
        progress.completedChapters = nextCompleted;
        if (!persistProgress()) {
            progress = prevSnapshot;
            return;
        }

        graded = true;
        if (pct >= 80) {
            playFx('correct');
            notify(`Hoàn thành! Điểm: ${correctCount}/${total} (${pct}%)`, 'success');
        } else {
            playFx('wrong');
            notify(`Điểm của bạn: ${correctCount}/${total} (${pct}%). Xem giải thích và thử lại nhé!`, 'info');
        }
        renderDetail();
    }

    function toggleCompleteCurrent() {
        const ch = chapters.find((c) => c.id === currentChapterId);
        if (!ch) return;
        const prevList = [...progress.completedChapters];
        const exists = progress.completedChapters.includes(ch.id);
        progress.completedChapters = exists
            ? progress.completedChapters.filter((id) => id !== ch.id)
            : [...progress.completedChapters, ch.id];
        if (!persistProgress()) {
            progress.completedChapters = prevList;
            return;
        }
        notify(exists ? 'Đã bỏ đánh dấu hoàn thành unit.' : 'Đã đánh dấu hoàn thành unit!', exists ? 'info' : 'success');
        renderDetail();
    }

    function bindEvents() {
        const searchInput = document.getElementById('grammarSearchInput');
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                currentQuery = searchInput.value || '';
                renderList();
            });
        }

        const groupSelect = document.getElementById('grammarGroupFilter');
        if (groupSelect) {
            groupSelect.addEventListener('change', () => {
                currentGroup = groupSelect.value || 'all';
                renderList();
            });
        }

        document.querySelectorAll('[data-grammar-filter]').forEach((btn) => {
            btn.addEventListener('click', () => {
                currentFilter = btn.dataset.grammarFilter || 'all';
                renderList();
            });
        });

        document.querySelectorAll('[data-grammar-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
                currentSubTab = btn.dataset.grammarTab || 'theory';
                renderDetail();
            });
        });

        const backBtn = document.getElementById('grammarBackBtn');
        if (backBtn) backBtn.addEventListener('click', () => {
            currentChapterId = null;
            renderList();
        });

        const completeBtn = document.getElementById('grammarToggleCompleteBtn');
        if (completeBtn) completeBtn.addEventListener('click', toggleCompleteCurrent);

        document.querySelectorAll('[data-mode-switch]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.modeSwitch;
                const navBtn = document.querySelector(`.sidebar-nav [data-view="${target}"], .bottom-nav [data-view="${target}"]`);
                if (navBtn) navBtn.click();
            });
        });
    }

    function onEnterView() {
        if (currentChapterId) renderDetail();
        else renderList();
    }

    function init() {
        try {
            loadProgress();
            loadDataFromGlobal();
            populateGroupFilter();
            bindEvents();
            renderList();
        } catch (err) {
            console.error('[grammar] Lỗi khởi tạo module Ngữ pháp:', err);
        }
    }

    window.GrammarModule = {
        setData,
        onEnterView,
        getChapters: () => chapters,
        getProgress: () => progress
    };

    document.addEventListener('DOMContentLoaded', init);
})();
