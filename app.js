// ========================================================
// FILE: app.js - FLASHCARDS PRO (COMBO 2 + 3 + 4 TOÀN DIỆN)
// ========================================================

let allDecks = [];
let customDecks = [];
let currentDeck = null;
let currentDeckItems = []; // Danh sách từ vựng đang được lọc để học
let currentStudyFilter = 'all'; // 'all' | 'unmastered' | 'mastered'
let currentCardIndex = 0;
let isFlipped = false;
let masteredCards = [];
let starredCards = []; 
let cardNotes = {}; // Ghi chú mẹo nhớ theo cardId
let studyHistory = {}; // Nhật ký học tập theo ngày YYYY-MM-DD
let currentStreak = 0;
let DOM = {};
let englishVoice = null;
let speechRate = 0.9;
let voiceAccent = 'US';
let sfxEnabled = true;
let currentSearchFilter = 'all';
let currentDashboardFilter = 'all'; // 'all' | 'unstarted' | 'in_progress' | 'completed' | 'custom'
let editingCustomDeckId = null;
let speechRecognition = null;
let isListeningMic = false;
let micTimeoutId = null;
let lastGlobalErrorToastAt = 0;
let emptyDecksWarned = false;
let invalidDecksWarned = false;
let missingVoicesWarned = false;
const warnedStorageKeys = new Set();

function esc(s) {
    return String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function isPlainObject(v) {
    return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function isStringArray(v) {
    return Array.isArray(v) && v.every(x => typeof x === 'string');
}

function readRaw(key) {
    try {
        return localStorage.getItem(key);
    } catch (err) {
        if (!warnedStorageKeys.has(key)) {
            warnedStorageKeys.add(key);
            console.warn(`[storage] Không thể đọc key "${key}":`, err);
        }
        return null;
    }
}

function readJSON(key, fallback, validate) {
    try {
        const raw = localStorage.getItem(key);
        if (raw === null) return fallback;
        const parsed = JSON.parse(raw);
        if (parsed === null || (typeof validate === 'function' && !validate(parsed))) {
            if (!warnedStorageKeys.has(key)) {
                warnedStorageKeys.add(key);
                console.warn(`[storage] Dữ liệu không hợp lệ ở key "${key}", dùng mặc định.`);
            }
            return fallback;
        }
        return parsed;
    } catch (err) {
        if (!warnedStorageKeys.has(key)) {
            warnedStorageKeys.add(key);
            console.warn(`[storage] Lỗi đọc key "${key}":`, err);
        }
        return fallback;
    }
}

function save(key, value, silent = false) {
    try {
        const serialized = typeof value === 'string' ? value : JSON.stringify(value);
        localStorage.setItem(key, serialized);
        return true;
    } catch (err) {
        console.error(`[storage] Lỗi lưu key "${key}":`, err);
        if (!silent) showToast('Không lưu được dữ liệu (bộ nhớ trình duyệt đầy hoặc bị chặn).', 'error');
        return false;
    }
}

function restoreRaw(key, prevRaw) {
    if (prevRaw === null) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (err) {
            console.error(`[storage] Lỗi hoàn tác xóa key "${key}":`, err);
            return false;
        }
    }
    return save(key, prevRaw, true);
}

function removeKey(key) {
    try {
        localStorage.removeItem(key);
        return true;
    } catch (err) {
        console.error(`[storage] Lỗi xoá key "${key}":`, err);
        return false;
    }
}

function pruneOrphanCustomIds(notify = false) {
    let raw;
    try {
        raw = localStorage.getItem('customDecks');
    } catch (err) {
        console.warn('[prune] Không đọc được customDecks, bỏ qua:', err);
        return;
    }
    if (raw === null) return;
    let parsed;
    try {
        parsed = JSON.parse(raw);
    } catch (err) {
        console.warn('[prune] customDecks không phải JSON hợp lệ, bỏ qua:', err);
        return;
    }
    if (!Array.isArray(parsed)) {
        console.warn('[prune] customDecks không phải mảng, bỏ qua.');
        return;
    }

    const ids = new Set();
    parsed.forEach((deck) => {
        if (!deck || !Array.isArray(deck.items)) return;
        deck.items.forEach((it) => { if (it && it.id) ids.add(it.id); });
    });
    const isOrphan = (id) => typeof id === 'string' && id.startsWith('custom_') && !ids.has(id);
    const nextMastered = masteredCards.filter((id) => !isOrphan(id));
    const nextStarred = starredCards.filter((id) => !isOrphan(id));
    const nextNotes = {};
    Object.keys(cardNotes).forEach((id) => { if (!isOrphan(id)) nextNotes[id] = cardNotes[id]; });
    if (nextMastered.length === masteredCards.length && nextStarred.length === starredCards.length && Object.keys(nextNotes).length === Object.keys(cardNotes).length) return;

    const updates = [
        ['masteredCards', nextMastered],
        ['starredCards', nextStarred],
        ['cardNotes', nextNotes]
    ];
    const prevRawMap = new Map();
    updates.forEach(([k]) => prevRawMap.set(k, readRaw(k)));

    const writtenKeys = [];
    for (const [k, v] of updates) {
        if (!save(k, v, true)) {
            const restored = writtenKeys.map((wk) => restoreRaw(wk, prevRawMap.get(wk)));
            console.error('[prune] Không lưu được dữ liệu sau khi dọn id mồ côi.');
            if (notify) {
                showToast('Không lưu được dữ liệu (bộ nhớ trình duyệt đầy hoặc bị chặn).', 'error');
                if (restored.some((ok) => !ok)) {
                    showToast('Không thể hoàn tác dữ liệu cũ. Hãy kiểm tra dung lượng lưu trữ trình duyệt!', 'warning');
                }
            }
            return;
        }
        writtenKeys.push(k);
    }

    masteredCards = nextMastered;
    starredCards = nextStarred;
    cardNotes = nextNotes;
    updateDashboardStats();
    checkBadges();
}

// ========================================================
// THÔNG BÁO TOAST MƯỢT MÀ (THAY THẾ ALERT MẶC ĐỊNH)
// ========================================================
function showToast(message, type = 'info', duration = 3200) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const icons = {
        success: 'fa-circle-check',
        error: 'fa-circle-xmark',
        warning: 'fa-triangle-exclamation',
        info: 'fa-circle-info'
    };

    const toast = document.createElement('div');
    toast.className = `toast-item toast-${type}`;
    const icon = document.createElement('i');
    icon.className = `fa-solid ${icons[type] || icons.info}`;
    const span = document.createElement('span');
    span.textContent = String(message ?? '');
    toast.append(icon, span);
    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('toast-hide');
        setTimeout(() => toast.remove(), 300);
    }, duration);
}

function notifyGlobalError(tag, err) {
    console.error(`[app] ${tag}:`, err);
    const now = Date.now();
    if (now - lastGlobalErrorToastAt >= 5000) {
        lastGlobalErrorToastAt = now;
        showToast('Đã xảy ra lỗi, vui lòng tải lại trang', 'error');
    }
}

window.addEventListener('error', (e) => {
    notifyGlobalError('error', e.error || e.message || e);
});

window.addEventListener('unhandledrejection', (e) => {
    notifyGlobalError('unhandledrejection', e.reason || e);
});

// QUIZ STATE
let quizQuestions = [];
let currentQuizIndex = 0;
let quizScore = 0;
let quizAnswering = false;

// AUTOPLAY STATE
let autoPlayTimer = null;
let isAutoPlaying = false;

// 3D CAROUSEL STATE
let currentCarouselIndex = 0;

// ========================================================
// 2. ÂM THANH HIỆU ỨNG (WEB AUDIO API TỰ ĐỘNG - KHÔNG CẦN FILE NGOÀI)
// ========================================================
const AudioFX = {
    ctx: null,
    init() {
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) this.ctx = new AudioContext();
        } catch (e) {}
    },
    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    },
    playFlip() {
        if (!sfxEnabled || !this.ctx) return;
        this.resume();
        try {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(180, this.ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.08);
            gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.08);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start();
            osc.stop(this.ctx.currentTime + 0.08);
        } catch (e) {}
    },
    playCorrect() {
        if (!sfxEnabled || !this.ctx) return;
        this.resume();
        try {
            const now = this.ctx.currentTime;
            // Chord C-E-G vui tươi
            [523.25, 659.25, 783.99].forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + i * 0.06);
                gain.gain.setValueAtTime(0.15, now + i * 0.06);
                gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.3);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now + i * 0.06);
                osc.stop(now + i * 0.06 + 0.3);
            });
        } catch (e) {}
    },
    playWrong() {
        if (!sfxEnabled || !this.ctx) return;
        this.resume();
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(140, now);
            osc.frequency.setValueAtTime(110, now + 0.1);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.25);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.25);
        } catch (e) {}
    }
};

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch((err) => {
            console.warn('[sw] Đăng ký Service Worker thất bại:', err);
        });
    });
}

let voicesListenerAttached = false;
function selectEnglishVoice() {
    if (!('speechSynthesis' in window)) return false;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) {
        englishVoice = null;
        return false;
    }
    const langCode = voiceAccent === 'UK' ? 'en-GB' : 'en-US';
    englishVoice = voices.find(v => v.lang.includes(langCode) && (v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('Samantha') || v.name.includes('George'))) || 
                   voices.find(v => v.lang.startsWith(langCode)) || 
                   voices.find(v => v.lang.startsWith('en')) ||
                   null;
    return true;
}

function initVoices() {
    if (!('speechSynthesis' in window)) return;
    if (!voicesListenerAttached && typeof window.speechSynthesis.addEventListener === 'function') {
        window.speechSynthesis.addEventListener('voiceschanged', selectEnglishVoice);
        voicesListenerAttached = true;
    }
    let retries = 0;
    const tryLoad = () => {
        if (selectEnglishVoice()) return;
        if (retries >= 3) {
            if (!missingVoicesWarned) {
                missingVoicesWarned = true;
                console.warn('[tts] Không tìm thấy giọng đọc sau khi thử lại.');
            }
            return;
        }
        retries++;
        setTimeout(tryLoad, 300);
    };
    tryLoad();
}

function playWordSound(wordText) {
    const text = wordText || (currentDeckItems && currentDeckItems[currentCardIndex] ? currentDeckItems[currentCardIndex].term : (currentDeck && currentDeck.items && currentDeck.items[currentCardIndex] ? currentDeck.items[currentCardIndex].term : ''));
    if (!text) return;

    if ('speechSynthesis' in window) {
        try {
            window.speechSynthesis.cancel();
            let utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = voiceAccent === 'UK' ? 'en-GB' : 'en-US';
            utterance.rate = speechRate;
            if (englishVoice) utterance.voice = englishVoice;
            utterance.onerror = (e) => {
                console.warn('[tts] Lỗi phát âm:', e.error || e);
            };
            setTimeout(() => {
                try {
                    window.speechSynthesis.speak(utterance);
                } catch (err) {
                    console.warn('[tts] Lỗi gọi speak:', err);
                }
            }, 40);
        } catch (err) {
            console.warn('[tts] Không thể phát âm:', err);
        }
    }
}

function getTodayString() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function recordStudyActivity() {
    const today = getTodayString();
    const prev = studyHistory[today];
    studyHistory[today] = (prev || 0) + 1;
    if (!save('studyHistory', studyHistory)) {
        if (prev === undefined) delete studyHistory[today];
        else studyHistory[today] = prev;
        return false;
    }
    renderActivityHeatmap();
    checkBadges();
    return true;
}

function isValidDateString(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [y, m, d] = s.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return !Number.isNaN(dt.getTime()) && dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function checkStreak() {
    const today = getTodayString(); 
    let lastDate = readRaw('lastStudyDate');
    currentStreak = parseInt(readRaw('currentStreak'), 10) || 0;
    
    if (lastDate) {
        if (!isValidDateString(lastDate)) {
            console.warn('[streak] Ngày lastStudyDate không hợp lệ, đặt lại streak về 0:', lastDate);
            currentStreak = 0;
            if (save('currentStreak', 0)) {
                restoreRaw('lastStudyDate', null);
            } else {
                console.error('[streak] Không lưu được streak 0, giữ nguyên lastStudyDate.');
            }
        } else {
            const last = new Date(lastDate);
            const cur = new Date(today);
            const diffDays = Math.floor((cur - last) / (1000 * 60 * 60 * 24));
            if (diffDays > 1) { 
                if (save('currentStreak', 0)) currentStreak = 0; 
            }
        }
    }
    if (DOM.statStreak) DOM.statStreak.innerText = `${currentStreak} ngày`;
}

function noiLua() {
    const today = getTodayString();
    if (!recordStudyActivity()) return;

    if (readRaw('lastStudyDate') !== today) {
        const prevStreakRaw = readRaw('currentStreak');
        const nextStreak = currentStreak + 1;
        if (!save('currentStreak', nextStreak)) return;
        if (!save('lastStudyDate', today)) {
            restoreRaw('currentStreak', prevStreakRaw);
            return;
        }
        currentStreak = nextStreak;
        if (DOM.statStreak) DOM.statStreak.innerText = `${currentStreak} ngày`;
        if (typeof confetti !== 'undefined') {
            confetti({ particleCount: 120, spread: 70, origin: { y: 0.6 } });
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const step = (name, fn) => {
        try {
            fn();
        } catch (err) {
            console.error(`[init:${name}]`, err);
        }
    };

    AudioFX.init();

    masteredCards = readJSON('masteredCards', [], isStringArray);
    starredCards = readJSON('starredCards', [], isStringArray);
    cardNotes = readJSON('cardNotes', {}, isPlainObject);
    studyHistory = readJSON('studyHistory', {}, isPlainObject);
    customDecks = readJSON('customDecks', [], Array.isArray);

    speechRate = parseFloat(readRaw('speechRate')) || 0.9;
    voiceAccent = readRaw('voiceAccent') || 'US';
    sfxEnabled = readRaw('sfxEnabled') !== 'false';

    step('initDOM', initDOM);
    step('initVoices', initVoices);
    step('setupTheme', setupTheme);
    step('checkStreak', checkStreak);
    step('mergeData', mergeData);
    step('pruneOrphanCustomIds', pruneOrphanCustomIds);
    step('populateQuizDecks', populateQuizDecks);
    step('renderDashboardDecks', renderDashboardDecks);
    step('setupNavigation', setupNavigation);
    step('setupEventListeners', setupEventListeners);
    step('updateDashboardStats', updateDashboardStats);
    step('renderActivityHeatmap', renderActivityHeatmap);
    step('checkBadges', checkBadges);
    step('loadFirstDeck', () => {
        if (allDecks.length > 0 && !currentDeck) {
            currentDeck = allDecks[0];
            currentStudyFilter = 'all';
            applyStudyFilter(currentStudyFilter);
        }
    });
});

function initDOM() {
    DOM = {
        views: document.querySelectorAll('.view-section'),
        navItems: document.querySelectorAll('.nav-item, .sidebar-nav .nav-item'),
        deckList: document.getElementById('deckList'),
        deckTotalCount: document.getElementById('deckTotalCount'),
        libraryList: document.getElementById('libraryList'),
        starredList: document.getElementById('starredList'),
        studyStarredBtn: document.getElementById('studyStarredBtn'),
        searchInput: document.getElementById('searchInput'),
        filterPills: document.querySelectorAll('.filter-pill'),
        
        flashcard: document.getElementById('flashcard'),
        cardWord: document.getElementById('cardWord'),
        cardIpa: document.getElementById('cardIpa'),
        cardMeaning: document.getElementById('cardMeaning'),
        cardExampleEn: document.getElementById('cardExampleEn'),
        cardExampleVi: document.getElementById('cardExampleVi'),
        cardPos: document.getElementById('cardPos'),
        cardCounter: document.getElementById('cardCounter'),
        cardCounterBack: document.getElementById('cardCounterBack'),
        cardStatusBadge: document.getElementById('cardStatusBadge'),
        frontSpeakBtn: document.getElementById('frontSpeakBtn'),
        micCheckBtn: document.getElementById('micCheckBtn'),
        micFeedback: document.getElementById('micFeedback'),
        speakExampleBtn: document.getElementById('speakExampleBtn'),
        cardNoteInput: document.getElementById('cardNoteInput'),
        starCardBtn: document.getElementById('starCardBtn'),

        studyDeckName: document.getElementById('studyDeckName'),
        studyProgressPct: document.getElementById('studyProgressPct'),
        studyProgressFill: document.getElementById('studyProgressFill'),
        quickShuffleBtn: document.getElementById('quickShuffleBtn'),
        autoPlayBtn: document.getElementById('autoPlayBtn'),
        fullscreenBtn: document.getElementById('fullscreenBtn'),
        headerThemeBtn: document.getElementById('headerThemeBtn'),
        heroContinueBtn: document.getElementById('heroContinueBtn'),
        heroQuickQuizBtn: document.getElementById('heroQuickQuizBtn'),
        
        prevBtn: document.getElementById('prevBtn'),
        nextBtn: document.getElementById('nextBtn'),
        speakBtn: document.getElementById('speakBtn'),
        masterBtn: document.getElementById('masterBtn'),
        notMasteredBtn: document.getElementById('notMasteredBtn'),
        
        statMastered: document.getElementById('statMastered'),
        statProgress: document.getElementById('statProgress'),
        statStreak: document.getElementById('statStreak'),
        resetStatsBtn: document.getElementById('resetStatsBtn'),
        themeSwitch: document.getElementById('themeSwitch'),
        speechRateSelect: document.getElementById('speechRateSelect'),
        voiceAccentSelect: document.getElementById('voiceAccentSelect'),
        sfxSwitch: document.getElementById('sfxSwitch'),
        viewTitle: document.getElementById('viewTitle'),
        viewSubtitle: document.getElementById('viewSubtitle'),

        // HEATMAP & BADGES
        activityHeatmap: document.getElementById('activityHeatmap'),
        badgesContainer: document.getElementById('badgesContainer'),
        badgeUnlockedCount: document.getElementById('badgeUnlockedCount'),

        // BACKUP & RESTORE
        exportDataBtn: document.getElementById('exportDataBtn'),
        importDataBtn: document.getElementById('importDataBtn'),
        importFileInput: document.getElementById('importFileInput'),

        // CUSTOM DECK MODAL
        openCustomDeckModalBtn: document.getElementById('openCustomDeckModalBtn'),
        customDeckModal: document.getElementById('customDeckModal'),
        customDeckModalTitle: document.getElementById('customDeckModalTitle'),
        closeCustomDeckModalBtn: document.getElementById('closeCustomDeckModalBtn'),
        cancelCustomDeckBtn: document.getElementById('cancelCustomDeckBtn'),
        saveCustomDeckBtn: document.getElementById('saveCustomDeckBtn'),
        customDeckTitle: document.getElementById('customDeckTitle'),
        customDeckWords: document.getElementById('customDeckWords'),

        // CAROUSEL COVER ELEMENTS (THIẾT KẾ B)
        deckCarouselStage: document.getElementById('deckCarouselStage'),
        deckCarouselTrack: document.getElementById('deckCarouselTrack'),
        carouselPrevBtn: document.getElementById('carouselPrevBtn'),
        carouselNextBtn: document.getElementById('carouselNextBtn'),
        carouselPagination: document.getElementById('carouselPagination'),
        carouselPreviewStrip: document.getElementById('carouselPreviewStrip'),
        carouselCounterText: document.getElementById('carouselCounterText'),
        modeCarouselBtn: document.getElementById('modeCarouselBtn'),
        modeGridBtn: document.getElementById('modeGridBtn'),

        // QUIZ
        quizStartPanel: document.getElementById('quizStartPanel'),
        quizPlayPanel: document.getElementById('quizPlayPanel'),
        quizResultPanel: document.getElementById('quizResultPanel'),
        quizDeckSelect: document.getElementById('quizDeckSelect'),
        startQuizBtn: document.getElementById('startQuizBtn'),
        quizScore: document.getElementById('quizScore'),
        quizCurrentStep: document.getElementById('quizCurrentStep'),
        quizTotalStep: document.getElementById('quizTotalStep'),
        quizPosTag: document.getElementById('quizPosTag'),
        quizQuestionWord: document.getElementById('quizQuestionWord'),
        quizSpeakBtn: document.getElementById('quizSpeakBtn'),
        quizOptionsGrid: document.getElementById('quizOptionsGrid'),
        quizFinalScore: document.getElementById('quizFinalScore'),
        quizScoreFeedback: document.getElementById('quizScoreFeedback'),
        retryQuizBtn: document.getElementById('retryQuizBtn'),
        backToDeckQuizBtn: document.getElementById('backToDeckQuizBtn')
    };

    if (DOM.speechRateSelect) DOM.speechRateSelect.value = String(speechRate);
    if (DOM.voiceAccentSelect) DOM.voiceAccentSelect.value = voiceAccent;
    if (DOM.sfxSwitch) DOM.sfxSwitch.checked = sfxEnabled;
}

function setupTheme() {
    const theme = readRaw('theme') || 'light';
    document.documentElement.setAttribute('data-theme', theme);
    if (DOM.themeSwitch) DOM.themeSwitch.checked = (theme === 'dark');
    updateHeaderThemeIcon(theme);
}

function updateHeaderThemeIcon(theme) {
    if (!DOM.headerThemeBtn) return;
    const icon = DOM.headerThemeBtn.querySelector('i');
    if (icon) {
        icon.className = theme === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    }
}

function mergeData() {
    allDecks = [];
    let skippedCount = 0;
    const checkAndAdd = (data) => {
        if (!Array.isArray(data)) return;
        data.forEach((deck) => {
            if (!isPlainObject(deck) || typeof deck.ten !== 'string' || !deck.ten.trim() || !Array.isArray(deck.items)) {
                skippedCount++;
                console.warn('[mergeData] Bỏ qua bộ thẻ không hợp lệ:', deck);
                return;
            }
            if (deck.items.length === 0) {
                console.warn('[mergeData] Bộ thẻ rỗng:', deck.ten);
            }
            allDecks.push(deck);
        });
    };

    for (let i = 1; i <= 20; i++) {
        const varName = `group_${i}_decks`;
        if (Array.isArray(window[varName])) {
            checkAndAdd(window[varName]);
        }
    }

    if (Array.isArray(customDecks) && customDecks.length > 0) {
        checkAndAdd(customDecks);
    }

    if (DOM.deckTotalCount) DOM.deckTotalCount.innerText = `${allDecks.length} bài`;

    if (skippedCount > 0 && !invalidDecksWarned) {
        invalidDecksWarned = true;
        showToast(`Bỏ qua ${skippedCount} bộ thẻ lỗi dữ liệu`, 'warning');
    }

    if (allDecks.length === 0 && !emptyDecksWarned) {
        emptyDecksWarned = true;
        showToast('Không tải được dữ liệu từ vựng. Kiểm tra kết nối rồi tải lại trang.', 'warning');
    }
}

function populateQuizDecks() {
    if (!DOM.quizDeckSelect) return;
    DOM.quizDeckSelect.innerHTML = '';
    allDecks.forEach((deck, idx) => {
        const opt = document.createElement('option');
        opt.value = idx;
        opt.textContent = `${deck.ten} (${deck.items ? deck.items.length : 0} từ)`;
        DOM.quizDeckSelect.appendChild(opt);
    });
}

function isCustomDeck(deck) {
    return Boolean(deck && (deck.isCustom || (deck.id && String(deck.id).startsWith('custom_deck_'))));
}

function getDeckProgressStats(deck) {
    const total = deck && deck.items ? deck.items.length : 0;
    const masteredCount = deck && deck.items ? deck.items.filter(item => masteredCards.includes(item.id)).length : 0;
    return { total, masteredCount };
}

function getFilteredDashboardDecks() {
    return allDecks.filter(deck => {
        const { total, masteredCount } = getDeckProgressStats(deck);
        if (currentDashboardFilter === 'unstarted') return masteredCount === 0;
        if (currentDashboardFilter === 'in_progress') return masteredCount > 0 && masteredCount < total;
        if (currentDashboardFilter === 'completed') return total > 0 && masteredCount === total;
        if (currentDashboardFilter === 'custom') return isCustomDeck(deck);
        return true;
    });
}

function updateDashboardFilterCounts() {
    let unstarted = 0, inProgress = 0, completed = 0, custom = 0;
    allDecks.forEach(deck => {
        const { total, masteredCount } = getDeckProgressStats(deck);
        if (masteredCount === 0) unstarted++;
        else if (total > 0 && masteredCount === total) completed++;
        else inProgress++;
        if (isCustomDeck(deck)) custom++;
    });

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
    setTxt('dashCountAll', allDecks.length);
    setTxt('dashCountUnstarted', unstarted);
    setTxt('dashCountInProgress', inProgress);
    setTxt('dashCountCompleted', completed);
    setTxt('dashCountCustom', custom);

    document.querySelectorAll('.dash-filter-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.dashFilter === currentDashboardFilter);
    });
}

function renderDashboardDecks() {
    updateDashboardFilterCounts();
    const filtered = getFilteredDashboardDecks();
    if (DOM.deckTotalCount) DOM.deckTotalCount.innerText = `${filtered.length} bài`;
    renderDeckList(filtered, DOM.deckList);
}

function renderDeckList(data, target) {
    if (!target) return; 
    target.innerHTML = '';
    
    if (!data || data.length === 0) {
        target.innerHTML = '<li style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 40px;"><i class="fa-solid fa-box-open" style="font-size: 2.5rem; margin-bottom: 12px; display: block; opacity: 0.5;"></i>Không có bài học nào trong mục này</li>';
        if (target === DOM.deckList) renderDeckCarousel(data);
        return;
    }

    data.forEach(deck => {
        const li = document.createElement('li');
        li.className = 'deck-item';
        const { total, masteredCount } = getDeckProgressStats(deck);
        const customFlag = isCustomDeck(deck) && target === DOM.deckList;
        
        li.innerHTML = `
            <div class="deck-info">
                <strong>${esc(deck.ten)}</strong>
                <span class="deck-meta">
                    <i class="fa-regular fa-clone"></i> ${total} từ vựng
                    ${masteredCount > 0 ? ` &bull; <span style="color: var(--success); font-weight:600;"><i class="fa-solid fa-check"></i> ${masteredCount} đã thuộc</span>` : ''}
                </span>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
                ${customFlag ? `
                    <div class="deck-custom-actions">
                        <button class="deck-action-icon-btn edit-btn" data-action="edit" title="Chỉnh sửa bài học"><i class="fa-solid fa-pen"></i></button>
                        <button class="deck-action-icon-btn delete-btn" data-action="delete" title="Xóa bài học"><i class="fa-solid fa-trash"></i></button>
                    </div>
                ` : ''}
                <div class="deck-chevron">
                    <i class="fa-solid fa-arrow-right"></i>
                </div>
            </div>
        `;

        if (customFlag) {
            const editBtn = li.querySelector('[data-action="edit"]');
            const deleteBtn = li.querySelector('[data-action="delete"]');
            if (editBtn) editBtn.addEventListener('click', (e) => { e.stopPropagation(); openEditCustomDeckModal(deck); });
            if (deleteBtn) deleteBtn.addEventListener('click', (e) => { e.stopPropagation(); deleteCustomDeck(deck.id); });
        }

        li.addEventListener('click', () => loadDeck(deck));
        target.appendChild(li);
    });

    // Đồng thời cập nhật 3D Carousel nếu đang render danh sách chính
    if (target === DOM.deckList) {
        renderDeckCarousel(data);
    }
}

// ========================================================
// 2.2 RENDER & ĐIỀU HƯỚNG MẪU B: COVER MÀU (CHUẨN FILE MẪU)
// ========================================================
const THEMES = [
    ["#7c3aed", "#ec4899", "#f59e0b"],
    ["#0284c7", "#38bdf8", "#22d3ee"],
    ["#059669", "#34d399", "#a3e635"],
    ["#dc2626", "#f97316", "#facc15"],
    ["#4f46e5", "#818cf8", "#c084fc"],
    ["#db2777", "#fb7185", "#fda4af"],
    ["#0f766e", "#14b8a6", "#5eead4"],
    ["#b45309", "#f59e0b", "#fde68a"]
];

function getDeckGradient(deckIdx) {
    const c = THEMES[deckIdx % 8];
    return `linear-gradient(135deg,${c[0]},${c[1]} 55%,${c[2]})`;
}

const DECK_ICON_MAP = {
    daily_communication: '💬', time: '⏰', numbers: '🔢', family: '👨‍👩‍👧‍👦', jobs: '💼',
    foods: '🍔', drinks: '☕', fruits: '🍓', vegetables: '🥦', cooking: '🍳',
    animals: '🐾', nature: '🌿', weather: '⛅', clothes: '👕', house: '🏠',
    school_education: '🎓', sports: '⚽', travel: '🧳', transportation: '🚆', shopping: '🛍️',
    health: '🏥', emotions: '😊', personality: '🎭', hobbies: '🎨', technology_internet: '💻',
    work_office: '🏢', business: '📈', finance: '💰', marketing_pro: '📣', startup: '🚀',
    ai_machine_learning_pro: '🤖', space_astronomy_pro: '🚀', psychology_mental_health_pro: '🧠',
    law_legal_pro: '⚖️', environment_climate_pro: '🌍', economics_markets_pro: '📊',
    engineering_mechanics_pro: '⚙️', maritime_ocean_pro: '⚓', military_defense_pro: '🛡️',
    history_philosophy_pro: '📜', music_instruments_pro: '🎵', cinema_film_production: '🎬',
    advanced_medicine_clinical: '🩺', aviation_flight_pro: '✈️', renewable_energy_grid: '⚡',
    cybersecurity_cryptography: '🔐', archaeology_ancient_civilizations: '🏛️',
    genetics_biotechnology: '🧬', luxury_hospitality_fine_dining: '🍽️',
    behavioral_psychology_persuasion: '🧠'
};

function getDeckIcon(deck) {
    if (deck && deck.icon) return deck.icon;
    const id = (deck && deck.id ? deck.id : '').toLowerCase();
    if (DECK_ICON_MAP[id]) return DECK_ICON_MAP[id];
    if (id.includes('space') || id.includes('astro')) return '🚀';
    if (id.includes('geology') || id.includes('disaster')) return '🌋';
    if (id.includes('law') || id.includes('legal')) return '⚖️';
    if (id.includes('press') || id.includes('publish') || id.includes('news')) return '📰';
    if (id.includes('agri') || id.includes('farm')) return '🌾';
    if (id.includes('arch') || id.includes('build')) return '🏗️';
    if (id.includes('diplo')) return '🤝';
    if (id.includes('drive') || id.includes('traffic')) return '🚗';
    if (id.includes('post') || id.includes('ship')) return '📦';
    if (id.includes('craft') || id.includes('hobby')) return '✂️';
    if (id.includes('music')) return '🎵';
    if (id.includes('film') || id.includes('cinema')) return '🎬';
    if (id.includes('med') || id.includes('health')) return '🩺';
    if (id.includes('tech') || id.includes('it') || id.includes('software')) return '💻';
    if (id.includes('money') || id.includes('fin') || id.includes('eco') || id.includes('bank')) return '💰';
    if (id.includes('travel') || id.includes('tour')) return '✈️';
    if (id.includes('food') || id.includes('cook') || id.includes('dining')) return '🍽️';
    if (id.includes('ielts') || id.includes('academic')) return '🎯';
    if (id.includes('idiom') || id.includes('slang') || id.includes('phrasal')) return '💡';
    return '📘';
}

function renderDeckCarousel(decksData) {
    if (!DOM.deckCarouselTrack) return;
    const list = Array.isArray(decksData) ? decksData : getFilteredDashboardDecks();

    if (!list || list.length === 0) {
        DOM.deckCarouselTrack.innerHTML = `
            <div style="text-align:center; color:var(--text-muted); padding:40px 24px; background:var(--bg-card); border:1px dashed var(--border-color); border-radius:var(--radius-lg); max-width:440px; margin:0 auto;">
                <i class="fa-solid fa-box-open" style="font-size:2.4rem; margin-bottom:12px; opacity:0.5; display:block;"></i>
                <strong>Chưa có bài học nào trong mục lọc này</strong>
                <p style="font-size:0.86rem; margin-top:6px;">Thử chọn bộ lọc khác hoặc tạo bài học mới nhé!</p>
            </div>
        `;
        if (DOM.carouselPreviewStrip) DOM.carouselPreviewStrip.innerHTML = '';
        if (DOM.carouselCounterText) DOM.carouselCounterText.innerText = 'Bộ 0 / 0';
        if (DOM.carouselPrevBtn) DOM.carouselPrevBtn.disabled = true;
        if (DOM.carouselNextBtn) DOM.carouselNextBtn.disabled = true;
        return;
    }

    if (currentCarouselIndex < 0) currentCarouselIndex = 0;
    if (currentCarouselIndex >= list.length) currentCarouselIndex = list.length - 1;

    if (DOM.carouselPrevBtn) DOM.carouselPrevBtn.disabled = (list.length <= 1);
    if (DOM.carouselNextBtn) DOM.carouselNextBtn.disabled = (list.length <= 1);

    const deck = list[currentCarouselIndex];
    const { total, masteredCount } = getDeckProgressStats(deck);
    const pct = total > 0 ? Math.round((masteredCount / total) * 100) : 0;
    const customFlag = isCustomDeck(deck);
    const grad = getDeckGradient(currentCarouselIndex);
    const icon = getDeckIcon(deck);
    const statusText = masteredCount > 0 ? `✓ ${pct}% ĐÃ HỌC` : '○ CHƯA HỌC';

    DOM.deckCarouselTrack.innerHTML = `
        <article class="cover-card" id="coverCardActive" data-index="${currentCarouselIndex}">
            <div class="cover-top" style="background: ${grad};">
                <div class="row">
                    <span>CHỦ ĐỀ #${currentCarouselIndex + 1}</span>
                    <div class="cover-top-actions">
                        <span>${statusText}</span>
                        ${customFlag ? `
                            <button class="deck-action-icon-btn edit-btn" data-action="edit" title="Chỉnh sửa"><i class="fa-solid fa-pen"></i></button>
                            <button class="deck-action-icon-btn delete-btn" data-action="delete" title="Xóa bài học"><i class="fa-solid fa-trash"></i></button>
                        ` : ''}
                    </div>
                </div>
                <div>
                    <div class="cover-icon">${esc(icon)}</div>
                    <h3 class="cover-title">${esc(deck.ten)}</h3>
                </div>
            </div>
            <div class="cover-body">
                <p class="cover-desc">Bao gồm các từ vựng thiết yếu, ví dụ phiên âm chuẩn quốc tế.</p>
                <div class="cover-meta">
                    <span>▣ ${total} từ</span>
                    <span>◷ ~${Math.ceil(total * 0.5)} phút</span>
                    <span>${pct}% đã học</span>
                </div>
                <div class="cover-bar">
                    <div class="cover-bar-fill" style="width: ${pct}%; background: ${grad};"></div>
                </div>
                <button class="cover-cta" data-action="study">Học ngay →</button>
            </div>
        </article>
    `;

    const card = DOM.deckCarouselTrack.querySelector('.cover-card');
    if (card) {
        const btn = card.querySelector('[data-action="study"]');
        if (btn) btn.addEventListener('click', (e) => { e.stopPropagation(); loadDeck(deck); });

        if (customFlag) {
            const editBtn = card.querySelector('[data-action="edit"]');
            const deleteBtn = card.querySelector('[data-action="delete"]');
            if (editBtn) editBtn.addEventListener('click', (e) => { e.stopPropagation(); openEditCustomDeckModal(deck); });
            if (deleteBtn) deleteBtn.addEventListener('click', (e) => { e.stopPropagation(); deleteCustomDeck(deck.id); });
        }
    }

    renderCarouselPreviewStrip(list);
}

function renderCarouselPreviewStrip(list) {
    if (DOM.carouselCounterText) {
        DOM.carouselCounterText.innerText = `Bộ ${currentCarouselIndex + 1} / ${list.length}`;
    }

    if (!DOM.carouselPreviewStrip) return;
    DOM.carouselPreviewStrip.innerHTML = '';
    if (list.length <= 1) return;

    // Hiển thị tối đa 4 ô màu nhỏ của các bộ khác lân cận (trừ bộ đang xem)
    const maxPeeks = Math.min(4, list.length - 1);
    const peekIndices = [];
    // Lấy các bộ lân cận phía sau/trước theo cửa sổ trượt
    let start = Math.max(0, currentCarouselIndex - 2);
    if (start + maxPeeks + 1 > list.length) {
        start = Math.max(0, list.length - (maxPeeks + 1));
    }
    for (let k = start; k < list.length && peekIndices.length < maxPeeks; k++) {
        if (k !== currentCarouselIndex) peekIndices.push(k);
    }

    peekIndices.forEach((k) => {
        const x = list[k];
        const btn = document.createElement('button');
        btn.style.background = getDeckGradient(k);
        btn.title = `Bộ ${k + 1}: ${x.ten}`;
        btn.innerHTML = `#${k + 1} ${esc(getDeckIcon(x))}<span class="peek-title">${esc(x.ten)}</span>`;
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            navigateCarouselTo(k);
        });
        DOM.carouselPreviewStrip.appendChild(btn);
    });
}

function renderCarouselPagination(list) {
    renderCarouselPreviewStrip(list);
}

let carouselTransitionTimer = null;
function navigateCarouselTo(newIndex) {
    const list = getFilteredDashboardDecks();
    if (!list || list.length === 0) return;

    const len = list.length;
    const prevIndex = currentCarouselIndex;
    const targetIndex = ((newIndex % len) + len) % len;
    const stepDir = (newIndex > prevIndex || (prevIndex === len - 1 && targetIndex === 0)) ? 1 : -1;

    currentCarouselIndex = targetIndex;
    AudioFX.playFlip();

    const activeCard = document.getElementById('coverCardActive');
    if (activeCard) {
        activeCard.style.opacity = '0.5';
        activeCard.style.transform = `rotateY(${stepDir > 0 ? -6 : 6}deg)`;
        if (carouselTransitionTimer) clearTimeout(carouselTransitionTimer);
        carouselTransitionTimer = setTimeout(() => {
            renderDeckCarousel(list);
        }, 150);
    } else {
        renderDeckCarousel(list);
    }
}

// ========================================================
// 3. HEATMAP HOẠT ĐỘNG (30 NGÀY QUA) & HUY HIỆU
// ========================================================
function renderActivityHeatmap() {
    if (!DOM.activityHeatmap) return;
    DOM.activityHeatmap.innerHTML = '';

    const days = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        days.push({ date: dateStr, dayNum: d.getDate() });
    }

    days.forEach(({ date, dayNum }) => {
        const count = studyHistory[date] || 0;
        let levelClass = 'l-0';
        if (count >= 15) levelClass = 'active-3';
        else if (count >= 6) levelClass = 'active-2';
        else if (count >= 1) levelClass = 'active-1';

        const dayEl = document.createElement('div');
        dayEl.className = `heatmap-day ${levelClass}`;
        dayEl.innerText = dayNum;
        dayEl.title = `${date}: Đã học ${count} lượt từ vựng`;
        DOM.activityHeatmap.appendChild(dayEl);
    });
}

const BADGES = [
    { id: 'first_step', title: 'Khởi Đầu Mới', desc: 'Đã thuộc từ vựng đầu tiên', icon: 'fa-seedling', check: () => masteredCards.length >= 1 },
    { id: 'vocab_20', title: 'Vốn Từ Khá', desc: 'Đã thuộc 20 từ vựng', icon: 'fa-book-bookmark', check: () => masteredCards.length >= 20 },
    { id: 'vocab_100', title: 'Bậc Thầy Từ Vựng', desc: 'Đã thuộc 100 từ vựng', icon: 'fa-crown', check: () => masteredCards.length >= 100 },
    { id: 'streak_3', title: 'Chăm Chỉ', desc: 'Đạt chuỗi học 3 ngày liên tục', icon: 'fa-fire-flame-curved', check: () => currentStreak >= 3 },
    { id: 'starred_5', title: 'Tập Trung', desc: 'Đã đánh dấu sao 5 từ cần ôn', icon: 'fa-star', check: () => starredCards.length >= 5 }
];

function checkBadges() {
    if (!DOM.badgesContainer) return;
    DOM.badgesContainer.innerHTML = '';

    let unlockedCount = 0;
    BADGES.forEach(badge => {
        const isUnlocked = badge.check();
        if (isUnlocked) unlockedCount++;

        const badgeEl = document.createElement('div');
        badgeEl.className = `badge-item ${isUnlocked ? 'unlocked' : ''}`;
        badgeEl.innerHTML = `
            <div class="badge-icon-box">
                <i class="fa-solid ${badge.icon}"></i>
            </div>
            <div class="badge-details">
                <h5>${badge.title}</h5>
                <p>${badge.desc}</p>
            </div>
        `;
        DOM.badgesContainer.appendChild(badgeEl);
    });

    if (DOM.badgeUnlockedCount) {
        DOM.badgeUnlockedCount.innerText = `${unlockedCount}/${BADGES.length}`;
    }
}

// ========================================================
// 4. SAO LƯU & XUẤT / NHẬP JSON & TỰ TẠO BÀI HỌC
// ========================================================
function exportBackupData() {
    const backup = {
        version: '1.1',
        exportedAt: new Date().toISOString(),
        masteredCards,
        starredCards,
        cardNotes,
        studyHistory,
        currentStreak,
        lastStudyDate: readRaw('lastStudyDate'),
        customDecks
    };

    let url = null;
    let dlAnchor = null;
    try {
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
        url = URL.createObjectURL(blob);
        dlAnchor = document.createElement('a');
        dlAnchor.setAttribute('href', url);
        dlAnchor.setAttribute('download', `flashcards_backup_${getTodayString()}.json`);
        document.body.appendChild(dlAnchor);
        dlAnchor.click();
        showToast("Đã tạo bản sao lưu. Hãy kiểm tra thư mục tải xuống của trình duyệt!", "success");
    } catch (err) {
        console.error('[export] Lỗi xuất file sao lưu:', err);
        showToast("Không thể xuất file sao lưu. Vui lòng thử lại!", "error");
    } finally {
        if (dlAnchor) dlAnchor.remove();
        if (url) {
            const revokeUrl = url;
            setTimeout(() => {
                try { URL.revokeObjectURL(revokeUrl); } catch (err) { console.warn('[export] Lỗi giải phóng URL:', err); }
            }, 3000);
        }
    }
}

function importBackupData(file) {
    if (!file) return;
    if (file.size === 0) {
        showToast("File sao lưu đang rỗng!", "error");
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        showToast("File sao lưu quá lớn (tối đa 5MB).", "error");
        return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
        console.error('[import] Lỗi đọc file:', reader.error);
        showToast("Không đọc được file, thử lại.", "error");
    };
    reader.onabort = () => {
        console.warn('[import] Đọc file bị hủy.');
        showToast("Không đọc được file, thử lại.", "error");
    };
    reader.onload = (e) => {
        const rawText = typeof e.target.result === 'string' ? e.target.result.trim() : '';
        if (!rawText) {
            showToast("File sao lưu đang rỗng!", "error");
            return;
        }

        let data;
        try {
            data = JSON.parse(rawText);
        } catch (err) {
            console.error('[import] JSON không hợp lệ:', err);
            showToast("File sao lưu không đúng định dạng JSON!", "error");
            return;
        }

        if (!isPlainObject(data)) {
            console.warn('[import] Dữ liệu JSON không phải object.');
            showToast("File sao lưu không đúng định dạng JSON!", "error");
            return;
        }

        const toSave = [];
        const checkField = (key, validator) => {
            if (data[key] === undefined || data[key] === null) return;
            if (validator(data[key])) {
                toSave.push([key, data[key]]);
            } else {
                console.warn(`[import] Bỏ qua trường "${key}" sai kiểu dữ liệu.`);
            }
        };

        checkField('masteredCards', isStringArray);
        checkField('starredCards', isStringArray);
        checkField('cardNotes', isPlainObject);
        checkField('studyHistory', isPlainObject);
        checkField('customDecks', Array.isArray);
        if (data.currentStreak !== undefined && data.currentStreak !== null) {
            if (typeof data.currentStreak === 'number' && Number.isFinite(data.currentStreak) && data.currentStreak >= 0) {
                toSave.push(['currentStreak', data.currentStreak]);
            } else {
                console.warn('[import] Bỏ qua trường "currentStreak" sai kiểu dữ liệu.');
            }
        }
        if (data.lastStudyDate === null) {
            toSave.push(['lastStudyDate', null, true]);
        } else {
            checkField('lastStudyDate', isValidDateString);
        }

        if (toSave.length === 0) {
            showToast("File sao lưu không có dữ liệu hợp lệ để khôi phục!", "warning");
            return;
        }

        if (!confirm("Khôi phục sẽ ghi đè dữ liệu hiện tại. Tiếp tục?")) return;

        const prevRawMap = new Map();
        toSave.forEach(([key]) => prevRawMap.set(key, readRaw(key)));

        const writtenKeys = [];
        let allSaved = true;
        for (const [key, val, remove] of toSave) {
            const ok = remove ? removeKey(key) : save(key, val, true);
            if (!ok) {
                allSaved = false;
                break;
            }
            writtenKeys.push(key);
        }

        if (!allSaved) {
            const restored = writtenKeys.map((k) => restoreRaw(k, prevRawMap.get(k)));
            showToast("Khôi phục thất bại do không thể lưu dữ liệu.", "error");
            if (restored.some((ok) => !ok)) {
                showToast("Không thể hoàn tác dữ liệu cũ. Hãy kiểm tra dung lượng lưu trữ trình duyệt!", "warning");
            }
            return;
        }

        showToast("Khôi phục dữ liệu thành công! Đang làm mới...", "success", 1800);
        setTimeout(() => location.reload(), 1200);
    };

    try {
        reader.readAsText(file);
    } catch (err) {
        console.error('[import] Không thể bắt đầu đọc file:', err);
        showToast("Không đọc được file, thử lại.", "error");
    }
}

function openCreateCustomDeckModal() {
    editingCustomDeckId = null;
    if (DOM.customDeckModalTitle) {
        DOM.customDeckModalTitle.innerHTML = '<i class="fa-solid fa-plus-circle" style="color:var(--primary); margin-right:8px;"></i>Tạo Bài Học Mới';
    }
    if (DOM.customDeckTitle) DOM.customDeckTitle.value = '';
    if (DOM.customDeckWords) DOM.customDeckWords.value = '';
    if (DOM.saveCustomDeckBtn) DOM.saveCustomDeckBtn.innerHTML = '<i class="fa-solid fa-check"></i> Lưu bài học';
    if (DOM.customDeckModal) DOM.customDeckModal.style.display = 'flex';
}

function openEditCustomDeckModal(deck) {
    if (!deck) return;
    editingCustomDeckId = deck.id;
    if (DOM.customDeckModalTitle) {
        DOM.customDeckModalTitle.innerHTML = '<i class="fa-solid fa-pen-to-square" style="color:var(--primary); margin-right:8px;"></i>Chỉnh Sửa Bài Học';
    }
    if (DOM.customDeckTitle) {
        DOM.customDeckTitle.value = (deck.ten || '').replace(/^⭐\s*/, '');
    }
    if (DOM.customDeckWords) {
        DOM.customDeckWords.value = (deck.items || [])
            .map(item => `${item.term} | ${item.meaning_vi || ''}${item.ipa ? ' | ' + item.ipa : ''}`)
            .join('\n');
    }
    if (DOM.saveCustomDeckBtn) DOM.saveCustomDeckBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Cập nhật bài học';
    if (DOM.customDeckModal) DOM.customDeckModal.style.display = 'flex';
}

function deleteCustomDeck(deckId) {
    const targetDeck = customDecks.find(d => d.id === deckId);
    if (!targetDeck) return;
    if (!confirm(`Bạn có chắc muốn xóa bộ thẻ "${targetDeck.ten}" không?`)) return;

    const removedIds = new Set((targetDeck.items || []).map(it => it && it.id).filter(Boolean));
    const nextCustomDecks = customDecks.filter(d => d.id !== deckId);
    const nextMastered = masteredCards.filter(id => !removedIds.has(id));
    const nextStarred = starredCards.filter(id => !removedIds.has(id));
    const nextNotes = { ...cardNotes };
    removedIds.forEach(id => { delete nextNotes[id]; });

    const updates = [
        ['customDecks', nextCustomDecks],
        ['masteredCards', nextMastered],
        ['starredCards', nextStarred],
        ['cardNotes', nextNotes]
    ];
    const prevRawMap = new Map();
    updates.forEach(([k]) => prevRawMap.set(k, readRaw(k)));

    const writtenKeys = [];
    for (const [k, v] of updates) {
        if (!save(k, v, true)) {
            const restored = writtenKeys.map((wk) => restoreRaw(wk, prevRawMap.get(wk)));
            showToast('Không lưu được dữ liệu (bộ nhớ trình duyệt đầy hoặc bị chặn).', 'error');
            if (restored.some((ok) => !ok)) {
                showToast('Không thể hoàn tác dữ liệu cũ. Hãy kiểm tra dung lượng lưu trữ trình duyệt!', 'warning');
            }
            return;
        }
        writtenKeys.push(k);
    }

    customDecks = nextCustomDecks;
    masteredCards = nextMastered;
    starredCards = nextStarred;
    cardNotes = nextNotes;

    if (currentDeck && currentDeck.id === deckId) {
        currentDeck = null;
    }

    mergeData();
    populateQuizDecks();
    renderDashboardDecks();
    updateDashboardStats();
    checkBadges();
    try {
        pruneOrphanCustomIds(true);
    } catch (err) {
        console.error('[prune] Lỗi khi dọn id mồ côi sau khi xoá deck:', err);
    }
    showToast(`Đã xóa bài học "${targetDeck.ten}"`, "info");
}

function saveCustomDeck() {
    if (!DOM.customDeckTitle || !DOM.customDeckWords || !DOM.customDeckModal) return;
    const title = (DOM.customDeckTitle.value || '').trim();
    const rawWords = (DOM.customDeckWords.value || '').trim();

    if (!title) {
        showToast("Vui lòng nhập tên chủ đề bài học!", "warning");
        return;
    }

    if (!rawWords) {
        showToast("Vui lòng nhập danh sách từ vựng!", "warning");
        return;
    }

    const existingDeck = editingCustomDeckId ? customDecks.find(d => d.id === editingCustomDeckId) : null;
    const existingByTerm = new Map();
    if (existingDeck && existingDeck.items) {
        existingDeck.items.forEach(it => existingByTerm.set((it.term || '').toLowerCase(), it.id));
    }

    const lines = rawWords.split('\n');
    const items = [];

    lines.forEach((line, idx) => {
        const parts = line.split('|').map(p => p.trim());
        if (parts[0]) {
            const preservedId = existingByTerm.get(parts[0].toLowerCase());
            items.push({
                id: preservedId || `custom_${Date.now()}_${idx}`,
                term: parts[0],
                meaning_vi: parts[1] || 'Chưa có nghĩa',
                ipa: parts[2] || '',
                pos: 'vocab',
                example: `Example with ${parts[0]}`,
                example_vi: ''
            });
        }
    });

    if (items.length === 0) {
        showToast("Không tìm thấy từ vựng hợp lệ nào!", "error");
        return;
    }

    let savedDeck;
    let nextCustomDecks;
    if (existingDeck) {
        savedDeck = {
            ...existingDeck,
            ten: `⭐ ${title}`,
            items: items,
            isCustom: true
        };
        nextCustomDecks = customDecks.map(d => d.id === existingDeck.id ? savedDeck : d);
    } else {
        savedDeck = {
            id: `custom_deck_${Date.now()}`,
            ten: `⭐ ${title}`,
            isCustom: true,
            items: items
        };
        nextCustomDecks = [...customDecks, savedDeck];
    }

    if (!save('customDecks', nextCustomDecks)) return;
    customDecks = nextCustomDecks;

    const wasEditing = Boolean(editingCustomDeckId);
    editingCustomDeckId = null;
    DOM.customDeckTitle.value = '';
    DOM.customDeckWords.value = '';
    DOM.customDeckModal.style.display = 'none';

    mergeData();
    populateQuizDecks();
    renderDashboardDecks();
    updateDashboardStats();
    try {
        pruneOrphanCustomIds(true);
    } catch (err) {
        console.error('[prune] Lỗi khi dọn id mồ côi sau khi lưu deck:', err);
    }

    if (wasEditing) {
        if (currentDeck && currentDeck.id === savedDeck.id) {
            loadDeck(savedDeck);
        }
        showToast(`Đã cập nhật bài học "${title}" (${items.length} từ)!`, "success");
    } else {
        loadDeck(savedDeck);
        showToast(`Đã tạo bài học "${title}" (${items.length} từ)!`, "success");
        if (typeof confetti !== 'undefined') confetti({ particleCount: 150, spread: 80 });
    }
}

function renderWordSearchList(results, target) {
    if (!target) return;
    target.innerHTML = '';
    if (!results || results.length === 0) {
        target.innerHTML = '<li style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 40px;"><i class="fa-solid fa-magnifying-glass" style="font-size: 2.5rem; margin-bottom: 12px; display: block; opacity: 0.5;"></i>Không tìm thấy từ vựng nào</li>';
        return;
    }

    results.forEach(({ word, deck }) => {
        const li = document.createElement('li');
        li.className = 'deck-item';
        const isM = masteredCards.includes(word.id);
        const isS = starredCards.includes(word.id);
        li.innerHTML = `
            <div class="deck-info" style="width: 100%;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <strong style="color: var(--primary); font-size:1.25rem;">${esc(word.term)}</strong>
                        ${isS ? '<i class="fa-solid fa-star" style="color:var(--warning); font-size:0.9rem;"></i>' : ''}
                    </div>
                    <span style="font-size:0.75rem; background: var(--primary-light); color: var(--primary); padding:3px 10px; border-radius:12px; font-weight:700;">${esc(word.pos || 'VOCAB')}</span>
                </div>
                <div style="font-size:0.95rem; font-weight:600; color: var(--text-main); margin-bottom: 4px;">${esc(word.meaning_vi)}</div>
                <div style="font-size:0.85rem; color: var(--text-muted); display:flex; justify-content:space-between;">
                    <span>Bài: ${esc(deck.ten)}</span>
                    <span>${isM ? '<i class="fa-solid fa-check" style="color:var(--success)"></i> Đã thuộc' : ''}</span>
                </div>
            </div>
        `;
        li.addEventListener('click', () => {
            currentDeck = deck;
            const idx = deck.items.findIndex(it => it.id === word.id);
            currentCardIndex = idx >= 0 ? idx : 0;
            const studyBtn = document.querySelector('[data-view="study"]');
            if (studyBtn) studyBtn.click();
            showCard();
        });
        target.appendChild(li);
    });
}

function renderStarredList() {
    if (!DOM.starredList) return;
    const starredItems = [];
    allDecks.forEach(d => {
        if (d.items) {
            d.items.forEach(w => {
                if (starredCards.includes(w.id)) {
                    starredItems.push({ word: w, deck: d });
                }
            });
        }
    });

    if (DOM.studyStarredBtn) {
        DOM.studyStarredBtn.style.display = starredItems.length > 0 ? 'inline-flex' : 'none';
    }

    if (starredItems.length === 0) {
        DOM.starredList.innerHTML = `
            <li style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 50px 20px;">
                <i class="fa-regular fa-star" style="font-size: 3rem; margin-bottom: 15px; opacity: 0.4; display: block;"></i>
                <h4 style="color: var(--text-main); margin-bottom: 8px;">Chưa có từ vựng nào được đánh dấu sao</h4>
                <p>Trong khi lật flashcard, hãy bấm vào biểu tượng ngôi sao để thêm từ cần ôn lại vào đây.</p>
            </li>
        `;
        return;
    }

    renderWordSearchList(starredItems, DOM.starredList);
}

function studyStarredOnly() {
    const starredItems = [];
    allDecks.forEach(d => {
        if (d.items) {
            d.items.forEach(w => {
                if (starredCards.includes(w.id)) {
                    starredItems.push(w);
                }
            });
        }
    });

    if (starredItems.length === 0) return;
    currentDeck = {
        ten: "⭐ Từ Vựng Cần Ôn Tập",
        items: starredItems
    };
    currentCardIndex = 0;
    const studyBtn = document.querySelector('[data-view="study"]');
    if (studyBtn) studyBtn.click();
    showCard();
}

function setupNavigation() {
    DOM.navItems.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const v = e.currentTarget.getAttribute('data-view');
            DOM.navItems.forEach(b => b.classList.remove('active'));
            DOM.views.forEach(view => view.classList.remove('active'));
            document.querySelectorAll(`[data-view="${v}"]`).forEach(b => b.classList.add('active'));
            const viewEl = document.getElementById(v + 'View');
            if (viewEl) viewEl.classList.add('active');
            
            if (DOM.viewTitle) {
                const titles = { 
                    'dashboard': 'Trang chủ', 
                    'study': currentDeck ? currentDeck.ten : 'Không gian học', 
                    'grammar': 'Ngữ pháp',
                    'irregular': 'Động từ bất quy tắc',
                    'idioms': 'Thành ngữ (Idiom)',
                    'quiz': 'Trắc nghiệm phản xạ',
                    'starred': 'Từ vựng yêu thích',
                    'library': 'Kho thư viện', 
                    'settings': 'Cài đặt' 
                };
                DOM.viewTitle.innerText = titles[v] || 'Flashcards';
            }

            if (DOM.viewSubtitle) {
                const subtitles = {
                    'dashboard': 'Học từ vựng thông minh mỗi ngày',
                    'study': 'Chạm thẻ để lật, phím mũi tên để chuyển thẻ',
                    'grammar': 'Học ngữ pháp theo từng chương và làm bài tập thực hành',
                    'irregular': 'Tra cứu V1, V2, V3, nghĩa tiếng Việt và IPA',
                    'idioms': 'Tra cứu và học 1.000 idiom theo 26 chủ đề',
                    'quiz': 'Chọn đáp án chính xác để nhận điểm thưởng',
                    'starred': 'Tập trung ôn tập những từ bạn đã đánh dấu',
                    'library': 'Tra cứu bài học và danh sách từ vựng',
                    'settings': 'Cá nhân hóa trải nghiệm học tập'
                };
                DOM.viewSubtitle.innerText = subtitles[v] || '';
            }

            const modeTabs = document.getElementById('studyModeTabs');
            if (modeTabs) {
                const showModeTabs = (v === 'dashboard' || v === 'grammar' || v === 'irregular' || v === 'idioms');
                modeTabs.style.display = showModeTabs ? 'inline-flex' : 'none';
                modeTabs.querySelectorAll('[data-mode-switch]').forEach((tBtn) => {
                    const active = tBtn.dataset.modeSwitch === v;
                    tBtn.classList.toggle('active', active);
                    tBtn.setAttribute('aria-selected', active ? 'true' : 'false');
                });
            }

            const isStudy = (v === 'study' && currentDeck);
            if (DOM.quickShuffleBtn) DOM.quickShuffleBtn.style.display = isStudy ? 'inline-flex' : 'none';
            if (DOM.autoPlayBtn) DOM.autoPlayBtn.style.display = isStudy ? 'inline-flex' : 'none';
            if (DOM.fullscreenBtn) DOM.fullscreenBtn.style.display = isStudy ? 'inline-flex' : 'none';

            if (v !== 'study') {
                if (isAutoPlaying) stopAutoPlay();
                stopPronunciationCheck();
            }

            if (v === 'dashboard') {
                renderDashboardDecks();
            }

            if (v === 'grammar' && window.GrammarModule && typeof window.GrammarModule.onEnterView === 'function') {
                window.GrammarModule.onEnterView();
            }

            if (v === 'irregular' && window.IrregularVerbsModule && typeof window.IrregularVerbsModule.onEnterView === 'function') {
                window.IrregularVerbsModule.onEnterView();
            }

            if (v === 'idioms' && window.IdiomsModule && typeof window.IdiomsModule.onEnterView === 'function') {
                window.IdiomsModule.onEnterView();
            }

            if (v === 'starred') {
                renderStarredList();
            }

            if (v === 'library') {
                performSearch();
            }
        });
    });
}

function loadDeck(deck) {
    if (!deck || !Array.isArray(deck.items) || deck.items.length === 0) {
        showToast("Bộ thẻ này chưa có từ vựng để học!", "warning");
        return;
    }
    currentDeck = deck; 
    currentStudyFilter = 'all';
    applyStudyFilter(currentStudyFilter);
    const studyBtn = document.querySelector('[data-view="study"]');
    if (studyBtn) studyBtn.click();
}

function updateFilterCounters() {
    if (!currentDeck || !currentDeck.items) return;
    const allCount = currentDeck.items.length;
    const masteredCount = currentDeck.items.filter(item => masteredCards.includes(item.id)).length;
    const unmasteredCount = allCount - masteredCount;

    const elAll = document.getElementById('countFilterAll');
    const elUnm = document.getElementById('countFilterUnmastered');
    const elMas = document.getElementById('countFilterMastered');
    if (elAll) elAll.innerText = allCount;
    if (elUnm) elUnm.innerText = unmasteredCount;
    if (elMas) elMas.innerText = masteredCount;

    // Highlight button active
    document.querySelectorAll('.study-filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === currentStudyFilter);
    });
}

function applyStudyFilter(filter) {
    if (!currentDeck || !currentDeck.items) return;
    currentStudyFilter = filter;
    
    if (filter === 'mastered') {
        currentDeckItems = currentDeck.items.filter(item => masteredCards.includes(item.id));
    } else if (filter === 'unmastered') {
        currentDeckItems = currentDeck.items.filter(item => !masteredCards.includes(item.id));
    } else {
        currentDeckItems = [...currentDeck.items];
    }

    currentCardIndex = 0;
    updateFilterCounters();
    showCard();
}

function showCard() {
    if (!currentDeck) return;
    updateFilterCounters();

    if (!currentDeckItems || currentDeckItems.length === 0) {
        if (DOM.cardWord) DOM.cardWord.innerText = 'Không có từ';
        if (DOM.cardIpa) DOM.cardIpa.innerText = '';
        if (DOM.cardCounter) DOM.cardCounter.innerText = '0 / 0';
        if (DOM.cardCounterBack) DOM.cardCounterBack.innerText = '0 / 0';
        if (DOM.cardMeaning) DOM.cardMeaning.innerText = `Chưa có từ nào thuộc nhóm "${currentStudyFilter === 'mastered' ? 'Đã thuộc' : 'Chưa nhớ'}".`;
        if (DOM.cardExampleEn) DOM.cardExampleEn.innerText = '';
        if (DOM.cardExampleVi) DOM.cardExampleVi.innerText = '';
        if (DOM.studyProgressPct) DOM.studyProgressPct.innerText = '0%';
        if (DOM.studyProgressFill) DOM.studyProgressFill.style.width = '0%';
        return;
    }

    if (currentCardIndex >= currentDeckItems.length) currentCardIndex = currentDeckItems.length - 1;
    if (currentCardIndex < 0) currentCardIndex = 0;

    const item = currentDeckItems[currentCardIndex];
    isFlipped = false; 
    if (DOM.flashcard) DOM.flashcard.classList.remove('is-flipped');
    
    const total = currentDeckItems.length;
    const currentNum = currentCardIndex + 1;
    const progressPercent = Math.round((currentNum / total) * 100);

    if (DOM.studyDeckName) DOM.studyDeckName.innerText = currentDeck.ten;
    if (DOM.studyProgressPct) DOM.studyProgressPct.innerText = `${progressPercent}%`;
    if (DOM.studyProgressFill) DOM.studyProgressFill.style.width = `${progressPercent}%`;

    stopPronunciationCheck();
    if (DOM.micFeedback) {
        DOM.micFeedback.style.display = 'none';
        DOM.micFeedback.className = 'mic-feedback';
        DOM.micFeedback.innerHTML = '';
    }

    setTimeout(() => {
        if (DOM.cardWord) DOM.cardWord.innerText = item.term || ''; 
        if (DOM.cardIpa) DOM.cardIpa.innerText = item.ipa || '';
        if (DOM.cardCounter) DOM.cardCounter.innerText = `${currentNum} / ${total}`;
        if (DOM.cardCounterBack) DOM.cardCounterBack.innerText = `${currentNum} / ${total}`;
        if (DOM.cardPos) DOM.cardPos.innerText = item.pos || 'TỪ VỰNG'; 
        if (DOM.cardMeaning) DOM.cardMeaning.innerText = item.meaning_vi || '';
        if (DOM.cardExampleEn) DOM.cardExampleEn.innerText = item.example || 'No example available'; 
        if (DOM.cardExampleVi) DOM.cardExampleVi.innerText = item.example_vi || '';
        if (DOM.speakExampleBtn) {
            DOM.speakExampleBtn.style.display = (item.example && item.example !== 'No example available') ? 'inline-flex' : 'none';
        }
        if (DOM.cardNoteInput) {
            DOM.cardNoteInput.value = cardNotes[item.id] || '';
        }
        
        updateCardStatusUI();
    }, 150);
}

// ========================================================
// KIỂM TRA PHÁT ÂM QUA MICRO (WEB SPEECH RECOGNITION)
// ========================================================
function normalizeSpeechText(str) {
    return (str || '')
        .toLowerCase()
        .replace(/[^a-z0-9'\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function stopPronunciationCheck() {
    if (micTimeoutId) {
        clearTimeout(micTimeoutId);
        micTimeoutId = null;
    }
    isListeningMic = false;
    if (DOM.micCheckBtn) DOM.micCheckBtn.classList.remove('listening');
    if (speechRecognition) {
        try {
            speechRecognition.abort();
        } catch (err) {
            console.warn('[mic] Lỗi dừng nhận diện:', err);
        }
        speechRecognition = null;
    }
}

function togglePronunciationCheck() {
    if (isListeningMic) {
        stopPronunciationCheck();
        return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        showToast("Trình duyệt chưa hỗ trợ nhận diện giọng nói. Hãy dùng Chrome hoặc Edge!", "warning");
        return;
    }

    if (!currentDeckItems || !currentDeckItems[currentCardIndex]) return;
    const targetItem = currentDeckItems[currentCardIndex];
    const startedCardId = targetItem.id;
    const expectedNorm = normalizeSpeechText(targetItem.term);
    if (!expectedNorm) return;

    const isSameCard = () => {
        const cur = currentDeckItems && currentDeckItems[currentCardIndex];
        return Boolean(cur && cur.id === startedCardId);
    };

    const showMicFeedback = (cls, html) => {
        if (!isSameCard() || !DOM.micFeedback) return;
        DOM.micFeedback.style.display = 'inline-flex';
        DOM.micFeedback.className = `mic-feedback ${cls}`;
        DOM.micFeedback.innerHTML = html;
    };

    const expectedWords = expectedNorm.split(' ').filter(Boolean);
    const matchesTranscript = (t) => {
        const norm = normalizeSpeechText(t);
        if (!expectedNorm || !norm) return false;
        if (norm === expectedNorm) return true;
        const spokenWords = norm.split(' ').filter(Boolean);
        if (spokenWords.length < expectedWords.length) return false;
        for (let i = 0; i <= spokenWords.length - expectedWords.length; i++) {
            if (expectedWords.every((w, j) => spokenWords[i + j] === w)) return true;
        }
        return false;
    };

    stopPronunciationCheck();
    isListeningMic = true;
    if (DOM.micCheckBtn) DOM.micCheckBtn.classList.add('listening');
    showMicFeedback('listening', '<i class="fa-solid fa-wave-square"></i> Đang nghe bạn đọc...');

    const recognition = new SpeechRecognition();
    speechRecognition = recognition;
    recognition.lang = voiceAccent === 'UK' ? 'en-GB' : 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    const sessionTimeoutId = setTimeout(() => {
        if (speechRecognition !== recognition || !isListeningMic) return;
        stopPronunciationCheck();
        showMicFeedback('error', '<i class="fa-solid fa-microphone-slash"></i> Không nghe thấy gì, bấm micro thử lại.');
    }, 8000);
    micTimeoutId = sessionTimeoutId;

    recognition.onresult = (event) => {
        if (speechRecognition !== recognition) return;
        if (micTimeoutId === sessionTimeoutId && micTimeoutId) { clearTimeout(micTimeoutId); micTimeoutId = null; }
        if (!isSameCard()) return;
        const results = event.results[0];
        const transcripts = [];
        for (let i = 0; i < results.length; i++) {
            transcripts.push(results[i].transcript);
        }
        const bestText = transcripts[0] || '';
        const matched = transcripts.some(matchesTranscript);

        if (matched) {
            showMicFeedback('success', `<i class="fa-solid fa-circle-check"></i> Chuẩn xác! ("${esc(bestText)}")`);
            AudioFX.playCorrect();
        } else {
            showMicFeedback('error', `<i class="fa-solid fa-circle-xmark"></i> Nghe thành: "${esc(bestText)}". Thử lại nhé!`);
            AudioFX.playWrong();
        }
    };

    recognition.onerror = (event) => {
        if (speechRecognition !== recognition) return;
        if (micTimeoutId === sessionTimeoutId && micTimeoutId) { clearTimeout(micTimeoutId); micTimeoutId = null; }
        isListeningMic = false;
        if (DOM.micCheckBtn) DOM.micCheckBtn.classList.remove('listening');
        speechRecognition = null;

        if (event.error === 'aborted') return;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            showToast("Bạn cần cấp quyền Micro cho trình duyệt để luyện phát âm!", "warning");
            showMicFeedback('error', '<i class="fa-solid fa-microphone-slash"></i> Chưa được cấp quyền Micro.');
        } else if (event.error === 'no-speech') {
            showMicFeedback('error', '<i class="fa-solid fa-microphone-slash"></i> Không nghe thấy gì, bấm micro thử lại.');
        } else if (event.error === 'network') {
            showMicFeedback('error', '<i class="fa-solid fa-microphone-slash"></i> Lỗi mạng khi nhận diện giọng nói. Thử lại sau!');
        } else if (event.error === 'audio-capture') {
            showMicFeedback('error', '<i class="fa-solid fa-microphone-slash"></i> Không tìm thấy micro. Kiểm tra thiết bị ghi âm.');
        } else {
            console.warn('[mic] Lỗi nhận diện:', event.error);
            showMicFeedback('error', '<i class="fa-solid fa-microphone-slash"></i> Chưa nghe rõ, bấm micro thử lại!');
        }
    };

    recognition.onend = () => {
        if (speechRecognition !== recognition) return;
        if (micTimeoutId === sessionTimeoutId && micTimeoutId) { clearTimeout(micTimeoutId); micTimeoutId = null; }
        isListeningMic = false;
        if (DOM.micCheckBtn) DOM.micCheckBtn.classList.remove('listening');
        speechRecognition = null;
    };

    try {
        recognition.start();
    } catch (err) {
        console.warn('[mic] Không thể khởi động Micro:', err);
        if (speechRecognition === recognition) stopPronunciationCheck();
        showToast("Không thể khởi động Micro. Hãy thử lại!", "error");
    }
}

function updateCardStatusUI() {
    if (!currentDeckItems || !currentDeckItems[currentCardIndex]) return;
    const item = currentDeckItems[currentCardIndex];
    const isM = masteredCards.includes(item.id);
    const isS = starredCards.includes(item.id);
    
    if (DOM.cardStatusBadge) {
        DOM.cardStatusBadge.innerText = isM ? 'ĐÃ THUỘC' : 'ĐANG HỌC';
        DOM.cardStatusBadge.style.background = isM ? 'var(--success-light)' : 'var(--bg-card-subtle)';
        DOM.cardStatusBadge.style.color = isM ? 'var(--success)' : 'var(--text-muted)';
    }

    if (DOM.starCardBtn) {
        const starIcon = DOM.starCardBtn.querySelector('i');
        if (isS) {
            DOM.starCardBtn.classList.add('active');
            if (starIcon) starIcon.className = 'fa-solid fa-star';
        } else {
            DOM.starCardBtn.classList.remove('active');
            if (starIcon) starIcon.className = 'fa-regular fa-star';
        }
    }

    if (DOM.masterBtn && DOM.notMasteredBtn) {
        if (isM) {
            DOM.masterBtn.style.background = 'var(--success)';
            DOM.masterBtn.style.color = 'white';
            DOM.masterBtn.style.borderColor = 'var(--success)';
            DOM.notMasteredBtn.style.background = '';
            DOM.notMasteredBtn.style.color = '';
            DOM.notMasteredBtn.style.borderColor = '';
        } else {
            DOM.masterBtn.style.background = '';
            DOM.masterBtn.style.color = '';
            DOM.masterBtn.style.borderColor = '';
            DOM.notMasteredBtn.style.background = 'var(--danger-light)';
            DOM.notMasteredBtn.style.color = 'var(--danger)';
            DOM.notMasteredBtn.style.borderColor = 'var(--danger)';
        }
    }
}

function toggleStarCurrentCard() {
    if (!currentDeckItems || !currentDeckItems[currentCardIndex]) return;
    const id = currentDeckItems[currentCardIndex].id;
    const idx = starredCards.indexOf(id);
    const nextStarred = idx > -1
        ? starredCards.filter((_, i) => i !== idx)
        : [...starredCards, id];
    if (!save('starredCards', nextStarred)) return;
    starredCards = nextStarred;
    updateCardStatusUI();
    checkBadges();
}

function shuffleCurrentDeck() {
    if (!currentDeckItems || currentDeckItems.length <= 1) return;
    for (let i = currentDeckItems.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [currentDeckItems[i], currentDeckItems[j]] = [currentDeckItems[j], currentDeckItems[i]];
    }
    currentCardIndex = 0;
    AudioFX.playFlip();
    showCard();
    if (typeof confetti !== 'undefined') {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
    }
}

// ========================================================
// AUTOPLAY MODE (TỰ ĐỘNG PHÁT THẺ & ĐỌC TỪ)
// ========================================================
function toggleAutoPlay() {
    if (isAutoPlaying) {
        stopAutoPlay();
    } else {
        startAutoPlay();
    }
}

function startAutoPlay() {
    if (!currentDeck || !currentDeck.items || currentDeck.items.length === 0) return;
    isAutoPlaying = true;
    if (DOM.autoPlayBtn) {
        DOM.autoPlayBtn.classList.add('active-autoplay');
        DOM.autoPlayBtn.innerHTML = '<i class="fa-solid fa-pause"></i> <span>Dừng tự động</span>';
    }

    runAutoPlayCycle();
}

function stopAutoPlay() {
    isAutoPlaying = false;
    if (autoPlayTimer) clearTimeout(autoPlayTimer);
    if (DOM.autoPlayBtn) {
        DOM.autoPlayBtn.classList.remove('active-autoplay');
        DOM.autoPlayBtn.innerHTML = '<i class="fa-solid fa-play"></i> <span>Tự động học</span>';
    }
}

function runAutoPlayCycle() {
    if (!isAutoPlaying) return;

    playWordSound();

    autoPlayTimer = setTimeout(() => {
        if (!isAutoPlaying) return;
        if (DOM.flashcard && !DOM.flashcard.classList.contains('is-flipped')) {
            DOM.flashcard.classList.add('is-flipped');
            AudioFX.playFlip();
        }

        autoPlayTimer = setTimeout(() => {
            if (!isAutoPlaying) return;
            const items = currentDeckItems || (currentDeck ? currentDeck.items : []);
            if (currentCardIndex < items.length - 1) {
                currentCardIndex++;
                showCard();
                autoPlayTimer = setTimeout(runAutoPlayCycle, 800);
            } else {
                stopAutoPlay();
                if (typeof confetti !== 'undefined') confetti({ particleCount: 150, spread: 90 });
            }
        }, 2500);
    }, 2200);
}

// ========================================================
// QUIZ GAME ENGINE
// ========================================================
function startQuiz() {
    const selectedIndex = parseInt(DOM.quizDeckSelect ? DOM.quizDeckSelect.value : 0);
    const deck = allDecks[selectedIndex];
    if (!deck || !deck.items || deck.items.length < 4) {
        showToast("Bộ từ này cần ít nhất 4 từ để chơi trắc nghiệm!", "warning");
        return;
    }

    let shuffledItems = [...deck.items].sort(() => 0.5 - Math.random());
    quizQuestions = shuffledItems.slice(0, Math.min(10, shuffledItems.length)).map(item => {
        const wrongOpts = deck.items
            .filter(i => i.id !== item.id)
            .sort(() => 0.5 - Math.random())
            .slice(0, 3)
            .map(i => i.meaning_vi);
        
        const allOpts = [...wrongOpts, item.meaning_vi].sort(() => 0.5 - Math.random());
        return {
            word: item.term,
            pos: item.pos || 'VOCAB',
            correctAnswer: item.meaning_vi,
            options: allOpts
        };
    });

    currentQuizIndex = 0;
    quizScore = 0;
    DOM.quizStartPanel.style.display = 'none';
    DOM.quizResultPanel.style.display = 'none';
    DOM.quizPlayPanel.style.display = 'block';

    renderQuizStep();
}

function renderQuizStep() {
    if (currentQuizIndex >= quizQuestions.length) {
        finishQuiz();
        return;
    }

    quizAnswering = false;
    const q = quizQuestions[currentQuizIndex];
    if (DOM.quizCurrentStep) DOM.quizCurrentStep.innerText = currentQuizIndex + 1;
    if (DOM.quizTotalStep) DOM.quizTotalStep.innerText = quizQuestions.length;
    if (DOM.quizScore) DOM.quizScore.innerText = quizScore;
    if (DOM.quizPosTag) DOM.quizPosTag.innerText = q.pos;
    if (DOM.quizQuestionWord) DOM.quizQuestionWord.innerText = q.word;

    playWordSound(q.word);

    if (DOM.quizOptionsGrid) {
        DOM.quizOptionsGrid.innerHTML = '';
        q.options.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = 'quiz-opt-btn';
            btn.innerText = opt;
            btn.addEventListener('click', () => handleQuizAnswer(opt, btn, q.correctAnswer));
            DOM.quizOptionsGrid.appendChild(btn);
        });
    }
}

function handleQuizAnswer(selectedOpt, btnEl, correctOpt) {
    if (quizAnswering) return;
    quizAnswering = true;

    const allButtons = DOM.quizOptionsGrid.querySelectorAll('.quiz-opt-btn');
    if (selectedOpt === correctOpt) {
        btnEl.classList.add('correct');
        AudioFX.playCorrect();
        quizScore += 10;
        if (DOM.quizScore) DOM.quizScore.innerText = quizScore;
        noiLua();
    } else {
        btnEl.classList.add('wrong');
        AudioFX.playWrong();
        allButtons.forEach(b => {
            if (b.innerText === correctOpt) b.classList.add('correct');
        });
    }

    setTimeout(() => {
        currentQuizIndex++;
        renderQuizStep();
    }, 1100);
}

function finishQuiz() {
    DOM.quizPlayPanel.style.display = 'none';
    DOM.quizResultPanel.style.display = 'block';

    const totalPossible = quizQuestions.length * 10;
    if (DOM.quizFinalScore) DOM.quizFinalScore.innerText = `${quizScore} / ${totalPossible}`;

    let feedback = "Hãy tiếp tục cố gắng hơn nhé!";
    if (quizScore === totalPossible) {
        feedback = "Xuất sắc tuyệt đối! Bạn nhớ hết 100% từ vựng!";
        if (typeof confetti !== 'undefined') confetti({ particleCount: 200, spread: 100 });
    } else if (quizScore >= totalPossible * 0.7) {
        feedback = "Làm rất tốt! Bạn đã nắm vững hầu hết các từ.";
        if (typeof confetti !== 'undefined') confetti({ particleCount: 100, spread: 70 });
    }
    if (DOM.quizScoreFeedback) DOM.quizScoreFeedback.innerText = feedback;
}

function performSearch() {
    const kw = (DOM.searchInput ? DOM.searchInput.value : '').toLowerCase().trim();
    
    if (currentSearchFilter === 'decks') {
        const filteredDecks = allDecks.filter(d => d.ten.toLowerCase().includes(kw));
        renderDeckList(filteredDecks, DOM.libraryList);
    } else if (currentSearchFilter === 'words') {
        const wordResults = [];
        allDecks.forEach(d => {
            if (d.items) {
                d.items.forEach(w => {
                    if (w.term.toLowerCase().includes(kw) || (w.meaning_vi && w.meaning_vi.toLowerCase().includes(kw))) {
                        wordResults.push({ word: w, deck: d });
                    }
                });
            }
        });
        renderWordSearchList(wordResults, DOM.libraryList);
    } else {
        if (!kw) {
            renderDeckList(allDecks, DOM.libraryList);
            return;
        }
        const filteredDecks = allDecks.filter(d => d.ten.toLowerCase().includes(kw));
        const wordResults = [];
        allDecks.forEach(d => {
            if (d.items) {
                d.items.forEach(w => {
                    if (w.term.toLowerCase().includes(kw) || (w.meaning_vi && w.meaning_vi.toLowerCase().includes(kw))) {
                        wordResults.push({ word: w, deck: d });
                    }
                });
            }
        });

        if (wordResults.length > 0) {
            renderWordSearchList(wordResults, DOM.libraryList);
        } else {
            renderDeckList(filteredDecks, DOM.libraryList);
        }
    }
}

function setupEventListeners() {
    if (DOM.flashcard) {
        DOM.flashcard.addEventListener('click', (e) => {
            if (
                e.target.closest('.card-quick-speak') ||
                e.target.closest('.card-mic-btn') ||
                e.target.closest('.example-speak-btn') ||
                e.target.closest('.card-note-box') ||
                e.target.closest('.card-star-btn') ||
                e.target.closest('.control-btn') ||
                window.getSelection().toString().length > 0
            ) return;
            DOM.flashcard.classList.toggle('is-flipped');
            isFlipped = !isFlipped;
            AudioFX.playFlip();
        });
    }

    if (DOM.frontSpeakBtn) {
        DOM.frontSpeakBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            playWordSound();
        });
    }

    if (DOM.micCheckBtn) {
        DOM.micCheckBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            togglePronunciationCheck();
        });
    }

    if (DOM.speakExampleBtn) {
        DOM.speakExampleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (currentDeckItems && currentDeckItems[currentCardIndex] && currentDeckItems[currentCardIndex].example) {
                playWordSound(currentDeckItems[currentCardIndex].example);
            }
        });
    }

    if (DOM.cardNoteInput) {
        DOM.cardNoteInput.addEventListener('click', (e) => e.stopPropagation());
        DOM.cardNoteInput.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
                DOM.cardNoteInput.blur();
                showToast("Đã lưu ghi chú mẹo nhớ!", "success", 1800);
            }
        });
        DOM.cardNoteInput.addEventListener('input', () => {
            if (!currentDeckItems || !currentDeckItems[currentCardIndex]) return;
            const id = currentDeckItems[currentCardIndex].id;
            const val = DOM.cardNoteInput.value.trim();
            const prev = cardNotes[id];
            if (val) {
                cardNotes[id] = val;
            } else {
                delete cardNotes[id];
            }
            if (!save('cardNotes', cardNotes)) {
                if (prev === undefined) delete cardNotes[id];
                else cardNotes[id] = prev;
            }
        });
    }

    // Lọc bài học ngay ngoài Trang chủ
    document.querySelectorAll('.dash-filter-pill').forEach(btn => {
        btn.addEventListener('click', (e) => {
            currentDashboardFilter = e.currentTarget.dataset.dashFilter || 'all';
            currentCarouselIndex = 0;
            renderDashboardDecks();
        });
    });

    if (DOM.starCardBtn) {
        DOM.starCardBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleStarCurrentCard();
        });
    }

    if (DOM.quickShuffleBtn) {
        DOM.quickShuffleBtn.addEventListener('click', () => {
            shuffleCurrentDeck();
        });
    }

    if (DOM.autoPlayBtn) {
        DOM.autoPlayBtn.addEventListener('click', () => {
            toggleAutoPlay();
        });
    }

    if (DOM.studyStarredBtn) {
        DOM.studyStarredBtn.addEventListener('click', () => {
            studyStarredOnly();
        });
    }

    // Chuyển đổi chế độ xem: Lướt 3D vs Xem tất cả (Grid)
    if (DOM.modeCarouselBtn && DOM.modeGridBtn) {
        DOM.modeCarouselBtn.addEventListener('click', () => {
            DOM.modeCarouselBtn.classList.add('active');
            DOM.modeGridBtn.classList.remove('active');
            if (DOM.deckCarouselStage) DOM.deckCarouselStage.style.display = 'flex';
            if (DOM.deckList) DOM.deckList.style.display = 'none';
        });

        DOM.modeGridBtn.addEventListener('click', () => {
            DOM.modeGridBtn.classList.add('active');
            DOM.modeCarouselBtn.classList.remove('active');
            if (DOM.deckCarouselStage) DOM.deckCarouselStage.style.display = 'none';
            if (DOM.deckList) DOM.deckList.style.display = 'grid';
        });
    }

    // Modal tạo bài học
    // Carousel Events (Lướt dọc & Bấm nút)
    if (DOM.carouselPrevBtn) {
        DOM.carouselPrevBtn.addEventListener('click', () => {
            navigateCarouselTo(currentCarouselIndex - 1);
        });
    }
    if (DOM.carouselNextBtn) {
        DOM.carouselNextBtn.addEventListener('click', () => {
            navigateCarouselTo(currentCarouselIndex + 1);
        });
    }

    // Hỗ trợ cuộn chuột & vuốt cảm ứng trên điện thoại cho Carousel
    const carouselStage = DOM.deckCarouselStage || DOM.deckCarouselTrack;
    if (carouselStage) {
        let isWheelThrottled = false;
        carouselStage.addEventListener('wheel', (e) => {
            if (isWheelThrottled) return;
            const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
            if (Math.abs(delta) < 20) return;
            e.preventDefault();
            isWheelThrottled = true;
            if (delta > 0) {
                navigateCarouselTo(currentCarouselIndex + 1);
            } else {
                navigateCarouselTo(currentCarouselIndex - 1);
            }
            setTimeout(() => { isWheelThrottled = false; }, 260);
        }, { passive: false });

        // Vuốt cảm ứng ngang trên điện thoại (Touch Swipe)
        let touchStartX = 0;
        let touchEndX = 0;
        let touchStartY = 0;
        let touchEndY = 0;
        carouselStage.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
            touchStartY = e.changedTouches[0].screenY;
        }, { passive: true });

        carouselStage.addEventListener('touchend', (e) => {
            touchEndX = e.changedTouches[0].screenX;
            touchEndY = e.changedTouches[0].screenY;
            const diffX = touchStartX - touchEndX;
            const diffY = touchStartY - touchEndY;
            // Nhận diện vuốt ngang dứt khoát
            if (Math.abs(diffX) > 35 && Math.abs(diffX) > Math.abs(diffY)) {
                if (diffX > 0) {
                    navigateCarouselTo(currentCarouselIndex + 1); // Vuốt sang trái -> Thẻ tiếp theo
                } else {
                    navigateCarouselTo(currentCarouselIndex - 1); // Vuốt sang phải -> Thẻ trước
                }
            }
        }, { passive: true });
    }

    if (DOM.openCustomDeckModalBtn) {
        DOM.openCustomDeckModalBtn.addEventListener('click', openCreateCustomDeckModal);
    }
    if (DOM.closeCustomDeckModalBtn) {
        DOM.closeCustomDeckModalBtn.addEventListener('click', () => {
            DOM.customDeckModal.style.display = 'none';
        });
    }
    if (DOM.cancelCustomDeckBtn) {
        DOM.cancelCustomDeckBtn.addEventListener('click', () => {
            DOM.customDeckModal.style.display = 'none';
        });
    }
    if (DOM.saveCustomDeckBtn) {
        DOM.saveCustomDeckBtn.addEventListener('click', saveCustomDeck);
    }

    // Backup & Restore
    if (DOM.exportDataBtn) DOM.exportDataBtn.addEventListener('click', exportBackupData);
    if (DOM.importDataBtn) {
        DOM.importDataBtn.addEventListener('click', () => {
            if (DOM.importFileInput) DOM.importFileInput.click();
        });
    }
    if (DOM.importFileInput) {
        DOM.importFileInput.addEventListener('change', (e) => {
            if (e.target.files && e.target.files[0]) {
                importBackupData(e.target.files[0]);
                e.target.value = '';
            }
        });
    }

    // Quiz events
    if (DOM.startQuizBtn) DOM.startQuizBtn.addEventListener('click', startQuiz);
    if (DOM.retryQuizBtn) DOM.retryQuizBtn.addEventListener('click', startQuiz);
    if (DOM.backToDeckQuizBtn) {
        DOM.backToDeckQuizBtn.addEventListener('click', () => {
            DOM.quizResultPanel.style.display = 'none';
            DOM.quizStartPanel.style.display = 'block';
        });
    }
    if (DOM.quizSpeakBtn) {
        DOM.quizSpeakBtn.addEventListener('click', () => {
            const q = quizQuestions[currentQuizIndex];
            if (q) playWordSound(q.word);
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        const studyView = document.getElementById('studyView');
        if (studyView && studyView.classList.contains('active')) {
            if (e.code === 'Space') { 
                e.preventDefault(); 
                if (DOM.flashcard) DOM.flashcard.classList.toggle('is-flipped');
                isFlipped = !isFlipped;
                AudioFX.playFlip();
            } 
            else if (e.key === 'ArrowRight') { if (DOM.nextBtn) DOM.nextBtn.click(); }
            else if (e.key === 'ArrowLeft') { if (DOM.prevBtn) DOM.prevBtn.click(); }
            else if (e.key === 'Enter') { if (DOM.masterBtn) DOM.masterBtn.click(); }
            return;
        }

        // Khi ở Dashboard trang chủ và đang xem dạng Carousel
        const dashboardView = document.getElementById('dashboardView');
        const isCarouselVisible = DOM.deckCarouselStage && DOM.deckCarouselStage.style.display !== 'none';
        if (dashboardView && dashboardView.classList.contains('active') && isCarouselVisible) {
            if (e.key === 'ArrowRight') {
                e.preventDefault();
                navigateCarouselTo(currentCarouselIndex + 1);
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                navigateCarouselTo(currentCarouselIndex - 1);
            }
        }
    });

    // Bộ lọc thẻ học (Tất cả / Chưa nhớ / Đã thuộc)
    document.querySelectorAll('.study-filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const filter = e.currentTarget.dataset.filter;
            applyStudyFilter(filter);
        });
    });

    if (DOM.nextBtn) {
        DOM.nextBtn.addEventListener('click', (e) => {
            e.stopPropagation(); 
            noiLua();
            if (currentDeckItems && currentCardIndex < currentDeckItems.length - 1) { 
                currentCardIndex++; 
                showCard(); 
            } else {
                if (typeof confetti !== 'undefined') confetti({ particleCount: 160, spread: 80 });
            }
        });
    }

    if (DOM.prevBtn) {
        DOM.prevBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (currentDeckItems && currentCardIndex > 0) { 
                currentCardIndex--; 
                showCard(); 
            }
        });
    }

    if (DOM.speakBtn) {
        DOM.speakBtn.addEventListener('click', (e) => { 
            e.stopPropagation(); 
            playWordSound(); 
        });
    }

    if (DOM.masterBtn) {
        DOM.masterBtn.addEventListener('click', (e) => {
            e.stopPropagation(); 
            noiLua();
            if (!currentDeckItems || !currentDeckItems[currentCardIndex]) return;
            const id = currentDeckItems[currentCardIndex].id;
            if (!masteredCards.includes(id)) { 
                const nextMastered = [...masteredCards, id];
                if (!save('masteredCards', nextMastered)) return;
                masteredCards = nextMastered;
                updateDashboardStats(); 
                checkBadges();
            }
            updateCardStatusUI();
            updateFilterCounters();
        });
    }

    if (DOM.notMasteredBtn) {
        DOM.notMasteredBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!currentDeckItems || !currentDeckItems[currentCardIndex]) return;
            const id = currentDeckItems[currentCardIndex].id;
            const idx = masteredCards.indexOf(id);
            if (idx > -1) { 
                const nextMastered = masteredCards.filter((_, i) => i !== idx);
                if (!save('masteredCards', nextMastered)) return;
                masteredCards = nextMastered;
                updateDashboardStats(); 
                checkBadges();
            }
            updateCardStatusUI();
            updateFilterCounters();
        });
    }

    if (DOM.themeSwitch) {
        DOM.themeSwitch.addEventListener('change', (e) => {
            const theme = e.target.checked ? 'dark' : 'light';
            if (!save('theme', theme)) {
                e.target.checked = (document.documentElement.getAttribute('data-theme') === 'dark');
                return;
            }
            document.documentElement.setAttribute('data-theme', theme);
            updateHeaderThemeIcon(theme);
        });
    }

    if (DOM.headerThemeBtn) {
        DOM.headerThemeBtn.addEventListener('click', () => {
            const current = document.documentElement.getAttribute('data-theme') || 'light';
            const nextTheme = current === 'dark' ? 'light' : 'dark';
            if (!save('theme', nextTheme)) return;
            document.documentElement.setAttribute('data-theme', nextTheme);
            if (DOM.themeSwitch) DOM.themeSwitch.checked = (nextTheme === 'dark');
            updateHeaderThemeIcon(nextTheme);
        });
    }

    if (DOM.fullscreenBtn) {
        DOM.fullscreenBtn.addEventListener('click', () => {
            if (!document.fullscreenElement) {
                if (!document.documentElement.requestFullscreen) {
                    showToast('Trình duyệt không hỗ trợ chế độ toàn màn hình.', 'warning');
                    return;
                }
                document.documentElement.requestFullscreen()
                    .then(() => {
                        DOM.fullscreenBtn.innerHTML = '<i class="fa-solid fa-compress"></i> <span>Thu nhỏ</span>';
                    })
                    .catch((err) => {
                        console.warn('[fullscreen] Không thể vào toàn màn hình:', err);
                        showToast('Không thể bật chế độ toàn màn hình.', 'warning');
                    });
            } else if (document.exitFullscreen) {
                document.exitFullscreen()
                    .then(() => {
                        DOM.fullscreenBtn.innerHTML = '<i class="fa-solid fa-expand"></i> <span>Toàn màn hình</span>';
                    })
                    .catch((err) => {
                        console.warn('[fullscreen] Không thể thoát toàn màn hình:', err);
                        showToast('Không thể thoát chế độ toàn màn hình.', 'warning');
                    });
            }
        });
    }

    if (DOM.heroContinueBtn) {
        DOM.heroContinueBtn.addEventListener('click', () => {
            if (allDecks.length > 0) {
                loadDeck(allDecks[0]);
            }
        });
    }

    if (DOM.heroQuickQuizBtn) {
        DOM.heroQuickQuizBtn.addEventListener('click', () => {
            const quizNav = document.querySelector('[data-view="quiz"]');
            if (quizNav) quizNav.click();
        });
    }

    if (DOM.voiceAccentSelect) {
        DOM.voiceAccentSelect.addEventListener('change', (e) => {
            const nextAccent = e.target.value || 'US';
            if (!save('voiceAccent', nextAccent)) {
                DOM.voiceAccentSelect.value = voiceAccent;
                return;
            }
            voiceAccent = nextAccent;
            initVoices();
        });
    }

    if (DOM.sfxSwitch) {
        DOM.sfxSwitch.addEventListener('change', (e) => {
            const nextSfx = e.target.checked;
            if (!save('sfxEnabled', nextSfx)) {
                e.target.checked = sfxEnabled;
                return;
            }
            sfxEnabled = nextSfx;
        });
    }

    if (DOM.speechRateSelect) {
        DOM.speechRateSelect.addEventListener('change', (e) => {
            const nextRate = parseFloat(e.target.value) || 0.9;
            if (!save('speechRate', nextRate)) {
                DOM.speechRateSelect.value = String(speechRate);
                return;
            }
            speechRate = nextRate;
        });
    }

    if (DOM.resetStatsBtn) {
        DOM.resetStatsBtn.addEventListener('click', () => {
            if (confirm("Bạn có chắc muốn xóa toàn bộ tiến độ học tập, ghi chú và chuỗi ngày không?")) {
                try {
                    localStorage.removeItem('masteredCards');
                    localStorage.removeItem('starredCards');
                    localStorage.removeItem('cardNotes');
                    localStorage.removeItem('studyHistory');
                    localStorage.removeItem('currentStreak');
                    localStorage.removeItem('lastStudyDate');
                } catch (err) {
                    console.error('[storage] Lỗi xóa tiến độ:', err);
                    showToast('Không xóa được dữ liệu (bộ nhớ trình duyệt bị chặn).', 'error');
                    return;
                }
                masteredCards = [];
                starredCards = [];
                cardNotes = {};
                studyHistory = {};
                currentStreak = 0;
                if (DOM.cardNoteInput) DOM.cardNoteInput.value = '';
                updateDashboardStats();
                checkStreak();
                renderActivityHeatmap();
                checkBadges();
                renderDashboardDecks();
                showToast("Đã thiết lập lại tiến độ học!", "success");
            }
        });
    }

    if (DOM.searchInput) {
        DOM.searchInput.addEventListener('input', () => {
            performSearch();
        });
    }

    if (DOM.filterPills) {
        DOM.filterPills.forEach(pill => {
            pill.addEventListener('click', (e) => {
                DOM.filterPills.forEach(p => p.classList.remove('active'));
                e.currentTarget.classList.add('active');
                currentSearchFilter = e.currentTarget.getAttribute('data-filter');
                performSearch();
            });
        });
    }
}

function updateDashboardStats() {
    const validIds = new Set();
    let total = 0;
    allDecks.forEach((d) => {
        if (!d || !Array.isArray(d.items)) return;
        total += d.items.length;
        d.items.forEach((it) => { if (it && it.id) validIds.add(it.id); });
    });
    const masteredCount = masteredCards.filter((id) => validIds.has(id)).length;
    if (DOM.statMastered) DOM.statMastered.innerText = masteredCount;
    if (total > 0 && DOM.statProgress) {
        DOM.statProgress.innerText = `${Math.min(100, Math.round((masteredCount / total) * 100))}%`;
    }
}
