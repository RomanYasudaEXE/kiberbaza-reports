(function () {
  'use strict';

  const STORAGE_KEYS = {
    theme: 'kiberbaza_reports_theme',
    lesson: 'kiberbaza_reports_lesson',
    history: 'kiberbaza_reports_history',
    roster: 'kiberbaza_reports_roster',
    aiMode: 'kiberbaza_reports_ai_mode',
    guideDismissed: 'kiberbaza_reports_guide_dismissed'
  };

  const MODE_TIPS = {
    lesson: 'Персональный рассказ родителю об одном занятии - модуль и тема сохраняются для всей группы.',
    module: 'Теплый итог по завершении модуля - подчеркнет пройденный путь и результат ребенка.',
    student: 'Общий теплый отзыв без привязки к модулю - только про сильные стороны, динамику и характер в работе.',
    group: 'Живой пост в родительский чат всей группы - имя и пол скрыты, а теги - про командную работу.'
  };

  const MODE_LABELS = {
    lesson: 'По уроку',
    module: 'Итог модуля',
    student: 'О ребенке',
    group: 'Общий чат'
  };

  const DETAIL_PLACEHOLDERS = {
    default: 'Напишите живую деталь или пару черновых фраз - ИИ аккуратно раскроет и улучшит их',
    student: 'Напишите пару строк о ребенке своими словами - ИИ бережно дополнит и оформит отзыв',
    manual: 'Напишите текст отзыва полностью самостоятельно - он перенесется в предпросмотр без изменений от ИИ'
  };

  const MALE_A_YA_NAMES = new Set([
    'никита', 'илья', 'сава', 'савва', 'даня', 'ваня', 'дима', 'рома',
    'тема', 'тёма', 'сева', 'сережа', 'серёжа', 'леша', 'лёша', 'костя',
    'миша', 'паша', 'вася', 'коля', 'петя', 'федя', 'степа', 'стёпа',
    'гоша', 'гриша', 'вова', 'слава', 'тима', 'витя', 'сеня', 'боря',
    'толя', 'юра', 'данила', 'лука', 'кузьма', 'фома', 'елисей'
  ]);

  const state = {
    mode: 'lesson',
    gender: 'male',
    aiMode: 'ai',
    length: 'standard',
    emojiMode: 'none',
    positiveTags: new Set(),
    nuanceTags: new Set(),
    studentPositiveTags: new Set(),
    studentNuanceTags: new Set(),
    groupTags: new Set(),
    roster: [],
    editingHistoryId: null,
    isGenerating: false,
    clearArmed: false,
    clearTimer: null,
    copyTimer: null,
    saveTimer: null,
    batchCopyTimer: null
  };

  const els = {
    html: document.documentElement,
    form: document.getElementById('reportForm'),
    modeButtons: document.querySelectorAll('[data-mode]'),
    genderButtons: document.querySelectorAll('[data-gender]'),
    aiModeButtons: document.querySelectorAll('[data-ai-mode]'),
    lengthButtons: document.querySelectorAll('[data-length]'),
    emojiButtons: document.querySelectorAll('[data-emoji]'),
    lengthField: document.getElementById('lengthField'),
    emojiField: document.getElementById('emojiField'),
    detailLabel: document.getElementById('detailLabel'),
    chipButtons: document.querySelectorAll('.chip[data-chip-group]'),
    studentSection: document.getElementById('studentSection'),
    lessonSection: document.getElementById('lessonSection'),
    personalChipsSection: document.getElementById('personalChipsSection'),
    studentGeneralChipsSection: document.getElementById('studentGeneralChipsSection'),
    groupChipsSection: document.getElementById('groupChipsSection'),
    kiberonsField: document.getElementById('kiberonsField'),
    studentName: document.getElementById('studentName'),
    moduleInput: document.getElementById('moduleInput'),
    topicInput: document.getElementById('topicInput'),
    kiberonsInput: document.getElementById('kiberonsInput'),
    projectLinkInput: document.getElementById('projectLinkInput'),
    detailInput: document.getElementById('detailInput'),
    toggleRosterBtn: document.getElementById('toggleRosterBtn'),
    rosterPanel: document.getElementById('rosterPanel'),
    rosterInput: document.getElementById('rosterInput'),
    rosterAddBtn: document.getElementById('rosterAddBtn'),
    rosterListWrap: document.getElementById('rosterListWrap'),
    rosterChips: document.getElementById('rosterChips'),
    rosterClearBtn: document.getElementById('rosterClearBtn'),
    resetStudentBtn: document.getElementById('resetStudentBtn'),
    resetTopicBtn: document.getElementById('resetTopicBtn'),
    formError: document.getElementById('formError'),
    generateBtn: document.getElementById('generateBtn'),
    previewSection: document.getElementById('previewSection'),
    chatAvatar: document.getElementById('chatAvatar'),
    chatTitle: document.getElementById('chatTitle'),
    charCounter: document.getElementById('charCounter'),
    messageBubble: document.getElementById('messageBubble'),
    loadingState: document.getElementById('loadingState'),
    reportOutput: document.getElementById('reportOutput'),
    chatTime: document.getElementById('chatTime'),
    previewNotice: document.getElementById('previewNotice'),
    batchSavedBar: document.getElementById('batchSavedBar'),
    batchSavedText: document.getElementById('batchSavedText'),
    quickNextStudentBtn: document.getElementById('quickNextStudentBtn'),
    quickOpenBatchBtn: document.getElementById('quickOpenBatchBtn'),
    copyBtn: document.getElementById('copyBtn'),
    copyBtnLabel: document.getElementById('copyBtnLabel'),
    improveBtn: document.getElementById('improveBtn'),
    regenerateBtn: document.getElementById('regenerateBtn'),
    saveHistoryBtn: document.getElementById('saveHistoryBtn'),
    saveHistoryBtnLabel: document.getElementById('saveHistoryBtnLabel'),
    previewHint: document.getElementById('previewHint'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    guideOpenBtn: document.getElementById('guideOpenBtn'),
    guideCloseBtn: document.getElementById('guideCloseBtn'),
    guideDoneBtn: document.getElementById('guideDoneBtn'),
    guideBackdrop: document.getElementById('guideBackdrop'),
    guideModal: document.getElementById('guideModal'),
    quickStartBanner: document.getElementById('quickStartBanner'),
    qsOpenGuideBtn: document.getElementById('qsOpenGuideBtn'),
    qsDismissBtn: document.getElementById('qsDismissBtn'),
    modeTipText: document.getElementById('modeTipText'),
    tipTriggers: document.querySelectorAll('.tip-trigger'),
    historyOpenBtn: document.getElementById('historyOpenBtn'),
    historyCloseBtn: document.getElementById('historyCloseBtn'),
    historyCountBadge: document.getElementById('historyCountBadge'),
    drawerBackdrop: document.getElementById('drawerBackdrop'),
    historyDrawer: document.getElementById('historyDrawer'),
    historyDateLabel: document.getElementById('historyDateLabel'),
    batchToolbar: document.getElementById('batchToolbar'),
    batchSelectedInfo: document.getElementById('batchSelectedInfo'),
    batchToggleAllBtn: document.getElementById('batchToggleAllBtn'),
    historyList: document.getElementById('historyList'),
    copyBatchBtn: document.getElementById('copyBatchBtn'),
    copyBatchBtnLabel: document.getElementById('copyBatchBtnLabel'),
    downloadBatchBtn: document.getElementById('downloadBatchBtn'),
    clearShiftBtn: document.getElementById('clearShiftBtn')
  };

  function sanitizeReportText(text, emojiMode) {
    if (typeof text !== 'string') {
      return '';
    }

    let cleaned = text.replace(/\r\n?/g, '\n');
    cleaned = cleaned.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

    if (
      (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
      (cleaned.startsWith('«') && cleaned.endsWith('»')) ||
      (cleaned.startsWith("'") && cleaned.endsWith("'"))
    ) {
      cleaned = cleaned.slice(1, -1).trim();
    }

    cleaned = cleaned.replace(/[\u2014\u2013\u2015]/g, '-');
    cleaned = cleaned.replace(/^#{1,6}\s+/gm, '');
    cleaned = cleaned.replace(/\*\*/g, '');
    cleaned = cleaned.replace(/__/g, '');
    cleaned = cleaned.replace(/`/g, '');

    if (emojiMode === 'none') {
      cleaned = cleaned
        .replace(/\p{Extended_Pictographic}/gu, '')
        .replace(/[\uFE0F\u200D]/g, '');
    }

    cleaned = cleaned
      .split('\n')
      .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
      .join('\n');

    cleaned = cleaned.replace(/\n{3,}/g, '\n\n').trim();
    return cleaned;
  }

  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDisplayDate(isoDate) {
    const parts = String(isoDate || '').split('-');
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }

  function getCurrentTime() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function normalizeNameKey(name) {
    return String(name || '').trim().toLowerCase();
  }

  function guessGenderFromName(name) {
    const firstWord = normalizeNameKey(name).split(/\s+/)[0] || '';
    if (!firstWord) return 'male';
    if (MALE_A_YA_NAMES.has(firstWord)) return 'male';
    if (firstWord.endsWith('а') || firstWord.endsWith('я')) return 'female';
    return 'male';
  }

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function initTheme() {
    let saved = 'light';
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.theme);
      if (raw === 'dark' || raw === 'light') {
        saved = raw;
      }
    } catch (_) {
      saved = 'light';
    }
    applyTheme(saved);
  }

  function applyTheme(theme) {
    els.html.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch (_) {
      // Ignore storage errors
    }
  }

  function initLessonStorage() {
    const saved = readStorage(STORAGE_KEYS.lesson, null);
    if (saved && typeof saved === 'object') {
      if (typeof saved.module === 'string') {
        els.moduleInput.value = saved.module;
      }
      if (typeof saved.topic === 'string') {
        els.topicInput.value = saved.topic;
      }
    }
  }

  function persistLessonStorage() {
    writeStorage(STORAGE_KEYS.lesson, {
      module: els.moduleInput.value,
      topic: els.topicInput.value
    });
  }

  function initRosterStorage() {
    const today = getTodayKey();
    const saved = readStorage(STORAGE_KEYS.roster, null);
    if (saved && saved.date === today && Array.isArray(saved.names) && saved.names.length > 0) {
      state.roster = saved.names.filter((n) => typeof n === 'string' && n.trim());
      if (state.roster.length > 0) {
        setRosterPanelOpen(true);
      }
    } else {
      state.roster = [];
    }
    renderRoster();
  }

  function persistRosterStorage() {
    writeStorage(STORAGE_KEYS.roster, {
      date: getTodayKey(),
      names: state.roster
    });
  }

  function setRosterPanelOpen(open) {
    els.rosterPanel.hidden = !open;
    els.toggleRosterBtn.setAttribute('aria-expanded', String(open));
  }

  function getDoneStudentSet(items) {
    const list = Array.isArray(items) ? items : loadTodayHistory();
    const done = new Set();
    list.forEach((item) => {
      if (item && item.mode !== 'group' && item.studentName) {
        done.add(normalizeNameKey(item.studentName));
      }
    });
    return done;
  }

  function addNamesToRoster(rawInput) {
    const parts = String(rawInput || '')
      .split(/[,;\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);

    if (parts.length === 0) return;

    const existing = new Set(state.roster.map(normalizeNameKey));
    let firstAdded = '';

    parts.forEach((name) => {
      const key = normalizeNameKey(name);
      if (!existing.has(key)) {
        existing.add(key);
        state.roster.push(name.slice(0, 60));
        if (!firstAdded) firstAdded = name.slice(0, 60);
      }
    });

    els.rosterInput.value = '';
    persistRosterStorage();
    renderRoster();

    if (!els.studentName.value.trim() && firstAdded) {
      selectStudentFromRoster(firstAdded, false);
    }
  }

  function selectStudentFromRoster(name, clearDraft) {
    if (clearDraft) {
      resetStudentControlsOnly();
      els.reportOutput.value = '';
      hideBatchSavedBar();
      showPreviewNotice('', false);
      updateOutputState();
    }
    state.editingHistoryId = null;
    els.studentName.value = name;
    setGender(guessGenderFromName(name));
    hideFormError();
    updateChatHeader();
    renderRoster();
  }

  function renderRoster(items) {
    const hasNames = state.roster.length > 0;
    els.rosterListWrap.hidden = !hasNames;
    els.rosterChips.innerHTML = '';

    if (!hasNames) return;

    const doneSet = getDoneStudentSet(items);
    const currentKey = normalizeNameKey(els.studentName.value);
    const fragment = document.createDocumentFragment();

    state.roster.forEach((name) => {
      const key = normalizeNameKey(name);
      const isDone = doneSet.has(key);
      const isCurrent = key && key === currentKey;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'roster-pill';
      if (isDone) btn.classList.add('is-done');
      if (isCurrent) btn.classList.add('is-current');
      btn.setAttribute('role', 'listitem');
      btn.title = isDone ? 'Отчет уже в пачке' : 'Выбрать ученика';

      if (isDone) {
        btn.innerHTML =
          '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7"></path></svg>';
      }

      const label = document.createElement('span');
      label.textContent = name;
      btn.appendChild(label);

      btn.addEventListener('click', () => {
        const isSwitching = normalizeNameKey(els.studentName.value) !== key;
        selectStudentFromRoster(name, isSwitching);
      });

      fragment.appendChild(btn);
    });

    els.rosterChips.appendChild(fragment);
  }

  function updateChatHeader() {
    if (state.mode === 'group') {
      els.chatAvatar.textContent = 'Г';
      els.chatTitle.textContent = 'Чат группы';
      return;
    }

    const name = els.studentName.value.trim();
    const firstChar = name ? name.charAt(0).toUpperCase() : 'У';
    els.chatAvatar.textContent = firstChar;
    els.chatTitle.textContent = name ? `Родитель · ${name}` : 'Родитель · Ученик';
  }

  function initAiMode() {
    let saved = 'ai';
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.aiMode);
      if (raw === 'manual' || raw === 'ai') {
        saved = raw;
      }
    } catch (_) {
      saved = 'ai';
    }
    setAiMode(saved, false);
  }

  function updateDetailPlaceholder() {
    if (state.aiMode === 'manual') {
      els.detailLabel.textContent = 'Текст отзыва (вручную)';
      els.detailInput.placeholder = DETAIL_PLACEHOLDERS.manual;
      return;
    }
    els.detailLabel.textContent = 'Свои строчки или живая деталь';
    els.detailInput.placeholder =
      state.mode === 'student' ? DETAIL_PLACEHOLDERS.student : DETAIL_PLACEHOLDERS.default;
  }

  function setAiMode(nextAiMode, persist) {
    state.aiMode = nextAiMode === 'manual' ? 'manual' : 'ai';
    const isManual = state.aiMode === 'manual';

    els.aiModeButtons.forEach((btn) => {
      const active = btn.dataset.aiMode === state.aiMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    els.lengthField.hidden = isManual;
    els.emojiField.hidden = isManual;
    els.improveBtn.hidden = isManual;
    els.regenerateBtn.hidden = isManual;

    if (!state.isGenerating) {
      els.generateBtn.querySelector('.btn-label').textContent = isManual
        ? 'Перенести в предпросмотр'
        : 'Собрать отчет';
    }

    els.reportOutput.placeholder = isManual
      ? 'Помощь ИИ отключена. Пишите свой текст прямо в этом пузыре или соберите его из поля слева - и сразу добавляйте в пачку.'
      : 'Здесь появится готовый отчет. Можно собрать его через ИИ слева или написать свои строчки прямо здесь - затем улучшить их через ИИ или сразу добавить в пачку.';

    els.previewHint.textContent = isManual
      ? 'Помощь ИИ отключена - текст остается полностью вашим. Пишите прямо в пузыре и добавляйте в пачку.'
      : 'Пишите или правьте текст прямо в пузыре. Кнопка «Улучшить с ИИ» дополнит ваши строчки, а режим «Вручную» отключит ИИ полностью.';

    updateDetailPlaceholder();
    hideFormError();

    if (persist !== false) {
      try {
        localStorage.setItem(STORAGE_KEYS.aiMode, state.aiMode);
      } catch (_) {
        // Ignore storage errors
      }
    }
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    els.modeButtons.forEach((btn) => {
      const active = btn.dataset.mode === nextMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const isGroup = nextMode === 'group';
    const isStudentGeneral = nextMode === 'student';

    els.studentSection.hidden = isGroup;
    els.lessonSection.hidden = isStudentGeneral;
    els.personalChipsSection.hidden = isGroup || isStudentGeneral;
    els.studentGeneralChipsSection.hidden = !isStudentGeneral;
    els.groupChipsSection.hidden = !isGroup;
    els.kiberonsField.hidden = isStudentGeneral;
    if (els.modeTipText && MODE_TIPS[nextMode]) {
      els.modeTipText.textContent = MODE_TIPS[nextMode];
    }
    updateDetailPlaceholder();

    hideFormError();
    updateChatHeader();
  }

  function setGender(nextGender) {
    state.gender = nextGender;
    els.genderButtons.forEach((btn) => {
      const active = btn.dataset.gender === nextGender;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function setLength(nextLength) {
    state.length = nextLength;
    els.lengthButtons.forEach((btn) => {
      const active = btn.dataset.length === nextLength;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function setEmojiMode(nextEmojiMode) {
    state.emojiMode = nextEmojiMode;
    els.emojiButtons.forEach((btn) => {
      const active = btn.dataset.emoji === nextEmojiMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function toggleChip(btn) {
    const group = btn.dataset.chipGroup;
    const value = btn.dataset.value;
    const targetSet =
      group === 'positive'
        ? state.positiveTags
        : group === 'nuance'
        ? state.nuanceTags
        : group === 'studentPositive'
        ? state.studentPositiveTags
        : group === 'studentNuance'
        ? state.studentNuanceTags
        : state.groupTags;

    if (targetSet.has(value)) {
      targetSet.delete(value);
      btn.classList.remove('is-selected');
      btn.setAttribute('aria-pressed', 'false');
    } else {
      targetSet.add(value);
      btn.classList.add('is-selected');
      btn.setAttribute('aria-pressed', 'true');
    }
  }

  function resetStudentControlsOnly() {
    els.studentName.value = '';
    els.kiberonsInput.value = '';
    els.projectLinkInput.value = '';
    els.detailInput.value = '';
    state.positiveTags.clear();
    state.nuanceTags.clear();
    state.studentPositiveTags.clear();
    state.studentNuanceTags.clear();

    els.chipButtons.forEach((btn) => {
      if (btn.dataset.chipGroup !== 'group') {
        btn.classList.remove('is-selected');
        btn.setAttribute('aria-pressed', 'false');
      }
    });
  }

  function moveToNextStudent() {
    const prevKey = normalizeNameKey(els.studentName.value);
    state.editingHistoryId = null;
    resetStudentControlsOnly();
    els.reportOutput.value = '';
    hideBatchSavedBar();
    showPreviewNotice('', false);
    hideFormError();
    updateOutputState();

    if (state.roster.length > 0 && state.mode !== 'group') {
      const doneSet = getDoneStudentSet();
      const nextUnfinished = state.roster.find((name) => {
        const key = normalizeNameKey(name);
        return !doneSet.has(key) && key !== prevKey;
      });
      if (nextUnfinished) {
        selectStudentFromRoster(nextUnfinished, false);
        return;
      }
    }

    updateChatHeader();
    renderRoster();
    els.studentName.focus();
  }

  function clearTopicFields() {
    els.moduleInput.value = '';
    els.topicInput.value = '';
    persistLessonStorage();
    els.moduleInput.focus();
  }

  function showFormError(message) {
    els.formError.textContent = message;
    els.formError.hidden = false;
  }

  function hideFormError() {
    els.formError.hidden = true;
    els.formError.textContent = '';
    els.studentName.classList.remove('is-invalid');
    els.moduleInput.classList.remove('is-invalid');
    els.topicInput.classList.remove('is-invalid');
  }

  function showPreviewNotice(message, isError) {
    if (!message) {
      els.previewNotice.hidden = true;
      els.previewNotice.textContent = '';
      els.previewNotice.classList.remove('is-error');
      return;
    }
    els.previewNotice.textContent = message;
    els.previewNotice.classList.toggle('is-error', Boolean(isError));
    els.previewNotice.hidden = false;
  }

  function showBatchSavedBar(labelName, totalCount, isUpdated) {
    const status = isUpdated ? 'обновлено в пачке' : 'в пачке';
    els.batchSavedText.textContent = `${labelName} - ${status} (${totalCount})`;
    els.quickNextStudentBtn.hidden = state.mode === 'group';
    els.batchSavedBar.hidden = false;
  }

  function hideBatchSavedBar() {
    els.batchSavedBar.hidden = true;
    els.batchSavedText.textContent = '';
  }

  function resizeOutput() {
    const el = els.reportOutput;
    el.style.height = 'auto';
    el.style.height = `${Math.max(124, el.scrollHeight)}px`;
  }

  function updateOutputState() {
    const value = els.reportOutput.value;
    const trimmed = value.trim();
    const len = trimmed.length;
    els.charCounter.textContent = `${len} симв.`;
    els.messageBubble.classList.toggle('is-empty', len === 0);
    els.copyBtn.disabled = len === 0 || state.isGenerating;
    els.saveHistoryBtn.disabled = len === 0 || state.isGenerating;
    els.improveBtn.disabled = len === 0 || state.isGenerating;
    els.regenerateBtn.disabled = len === 0 || state.isGenerating;
    resizeOutput();
  }

  function setLoading(loading, captionText) {
    state.isGenerating = loading;
    els.generateBtn.disabled = loading;
    els.generateBtn.querySelector('.btn-label').textContent = loading
      ? captionText || 'Собираем отчет...'
      : state.aiMode === 'manual'
      ? 'Перенести в предпросмотр'
      : 'Собрать отчет';
    const captionEl = els.loadingState.querySelector('.loading-caption');
    if (captionEl) {
      captionEl.textContent = captionText || 'Собираем живой текст...';
    }
    els.loadingState.hidden = !loading;
    els.reportOutput.hidden = loading;
    updateOutputState();
  }

  function buildPayload(actionType) {
    const isStudentGeneral = state.mode === 'student';
    const currentBubbleText = els.reportOutput.value.trim();
    const payload = {
      action: actionType === 'improve' ? 'improve' : 'generate',
      mode: state.mode,
      studentName: els.studentName.value.trim(),
      gender: state.gender,
      module: isStudentGeneral ? '' : els.moduleInput.value.trim(),
      topic: isStudentGeneral ? '' : els.topicInput.value.trim(),
      positiveTags: isStudentGeneral
        ? Array.from(state.studentPositiveTags)
        : Array.from(state.positiveTags),
      nuanceTags: isStudentGeneral
        ? Array.from(state.studentNuanceTags)
        : Array.from(state.nuanceTags),
      groupTags: Array.from(state.groupTags),
      kiberons: isStudentGeneral ? '' : els.kiberonsInput.value.trim(),
      projectLink: els.projectLinkInput.value.trim(),
      detail: els.detailInput.value.trim(),
      draftText: actionType === 'improve' ? currentBubbleText : els.detailInput.value.trim(),
      length: state.length,
      emojiMode: state.emojiMode,
      variationSeed: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    };

    if (actionType === 'regenerate' && currentBubbleText) {
      payload.previousText = currentBubbleText;
    }

    return payload;
  }

  function validatePayload(payload, actionType) {
    hideFormError();

    if (actionType === 'improve') {
      if (!payload.draftText) {
        showPreviewNotice('Напишите пару черновых строчек в пузыре, чтобы ИИ улучшил и дополнил их.', true);
        els.reportOutput.focus();
        return false;
      }
      return true;
    }

    if (payload.mode !== 'group' && !payload.studentName) {
      els.studentName.classList.add('is-invalid');
      showFormError('Укажите имя ученика, чтобы отчет получился персональным.');
      els.studentName.focus();
      return false;
    }

    if (payload.mode === 'student') {
      if (
        payload.positiveTags.length === 0 &&
        payload.nuanceTags.length === 0 &&
        !payload.detail
      ) {
        showFormError('Выберите пару наблюдений или напишите свои строчки о ребенке.');
        return false;
      }
      return true;
    }

    if (!payload.module && !payload.topic && !payload.detail) {
      els.moduleInput.classList.add('is-invalid');
      els.topicInput.classList.add('is-invalid');
      showFormError('Добавьте модуль, тему занятия или свои черновые строчки.');
      els.moduleInput.focus();
      return false;
    }

    return true;
  }

  function adaptTagGender(tag, isFemale) {
    if (!isFemale) return tag;
    return tag
      .replace(/быстро схватил/g, 'быстро схватила')
      .replace(/сделал сам/g, 'сделала сама')
      .replace(/придумал/g, 'придумала')
      .replace(/аккуратно оформил/g, 'аккуратно оформила')
      .replace(/помогал/g, 'помогала')
      .replace(/сам нашел и исправил/g, 'сама нашла и исправила')
      .replace(/горел/g, 'горела')
      .replace(/отвлекался, но все доделал/g, 'отвлекалась, но все доделала')
      .replace(/стеснялся, потом втянулся/g, 'стеснялась, потом втянулась')
      .replace(/открытый и дружелюбный/g, 'открытая и дружелюбная')
      .replace(/раскрылся в группе, стал увереннее/g, 'раскрылась в группе, стала увереннее');
  }

  function buildClientOfflineDraft(payload) {
    const isFemale = payload.gender === 'female';
    const topicPart = payload.topic
      ? payload.topic
      : payload.module
      ? `задачами по модулю «${payload.module}»`
      : 'новыми задачами на занятии';
    const modulePart = payload.module ? ` по модулю «${payload.module}»` : '';
    const emojiEnd = payload.emojiMode === 'few' ? ' 👏' : '';

    if (payload.mode === 'group') {
      const lines = [
        `Добрый день, родители! Сегодня отлично поработали с ребятами${modulePart} - занимались темой «${topicPart}».`,
        payload.groupTags.length
          ? `В классе была классная атмосфера: ${payload.groupTags.slice(0, 2).join(', ')}.`
          : 'Все ребята включились в работу и довели свои идеи до результата.',
        payload.detail ? `Из живых моментов сегодня: ${payload.detail}.` : '',
        payload.projectLink ? `Посмотреть результаты можно по ссылке: ${payload.projectLink}` : '',
        `Спасибо за поддержку ребят - двигаемся дальше в отличном темпе!${emojiEnd}`
      ];
      return sanitizeReportText(lines.filter(Boolean).join(' '), payload.emojiMode);
    }

    const name = payload.studentName;
    const worked = isFemale ? 'поработала' : 'поработал';
    const passed = isFemale ? 'прошла' : 'прошел';
    const got = isFemale ? 'получила' : 'получил';
    const positives = payload.positiveTags.map((t) => adaptTagGender(t, isFemale));
    const nuances = payload.nuanceTags.map((t) => adaptTagGender(t, isFemale));

    if (payload.mode === 'student') {
      const pron = isFemale ? 'она' : 'он';
      const intro = `Добрый день! Хочу поделиться теплыми впечатлениями о том, как занимается ${name}.`;
      const main =
        positives.length > 0
          ? `Очень радует, как ${pron} проявляет себя на занятиях - ${positives.slice(0, 2).join(', ')}.`
          : `Видно, что ${name} с живым интересом приходит на занятия и чувствует себя в группе комфортно.`;
      const nuance = nuances.length
        ? `По рабочему ритму отдельно хочется отметить: ${nuances[0]}.`
        : '';
      const detail = payload.detail ? `Из особенно приятных моментов: ${payload.detail}.` : '';
      const link = payload.projectLink ? `Посмотреть работы можно здесь: ${payload.projectLink}` : '';
      const closing = `С большим удовольствием занимаемся вместе - спасибо за поддержку!${emojiEnd}`;
      return sanitizeReportText(
        [intro, main, nuance, detail, link, closing].filter(Boolean).join(' '),
        payload.emojiMode
      );
    }

    const intro =
      payload.mode === 'module'
        ? `Добрый день! Мы завершили модуль${modulePart}, и хочу тепло отметить, как здорово ${passed} этот путь ${name}.`
        : `Добрый день! Хочу поделиться, как классно сегодня ${worked} ${name}${modulePart}.`;
    const body = `Мы разбирали тему «${topicPart}»${
      positives.length
        ? `, и особенно порадовало: ${positives.slice(0, 2).join(', ')}`
        : ''
    }.`;
    const nuance = nuances.length
      ? `По темпу был живой рабочий ритм - ${nuances[0]}, и в итоге все сложилось отлично.`
      : '';
    const detail = payload.detail ? `Отдельная классная деталь: ${payload.detail}.` : '';
    const kiberons = payload.kiberons
      ? `За старание на занятии ${name} ${got} ${payload.kiberons} киберонов.`
      : '';
    const link = payload.projectLink ? `Посмотреть проект можно здесь: ${payload.projectLink}` : '';
    const closing = `Очень приятно видеть такой настрой - так держать!${emojiEnd}`;

    return sanitizeReportText(
      [intro, body, nuance, detail, kiberons, link, closing].filter(Boolean).join(' '),
      payload.emojiMode
    );
  }

  function buildManualText(payload) {
    const parts = [];
    const rawOwn = payload.detail.trim();
    if (rawOwn) {
      parts.push(rawOwn);
    } else {
      const isFemale = payload.gender === 'female';
      const tags =
        payload.mode === 'group'
          ? payload.groupTags
          : payload.positiveTags.concat(payload.nuanceTags).map((t) => adaptTagGender(t, isFemale));
      if (tags.length > 0) {
        parts.push(tags.join(', ') + '.');
      }
    }

    if (payload.kiberons && payload.mode !== 'student') {
      parts.push(`Кибероны: ${payload.kiberons}.`);
    }
    if (payload.projectLink) {
      parts.push(`Ссылка на проект: ${payload.projectLink}`);
    }

    return sanitizeReportText(parts.join('\n\n'), 'few');
  }

  function composeManualReport() {
    hideFormError();
    const payload = buildPayload('generate');

    if (payload.mode !== 'group' && !payload.studentName) {
      els.studentName.classList.add('is-invalid');
      showFormError('Укажите имя ученика, чтобы потом удобно собрать пачку для менеджера.');
      els.studentName.focus();
      return;
    }

    const manualText = buildManualText(payload);
    if (!manualText) {
      showPreviewNotice('Помощь ИИ отключена - введите текст в поле «Текст отзыва (вручную)» или прямо в пузыре.', false);
      els.reportOutput.focus();
      return;
    }

    persistLessonStorage();
    els.reportOutput.value = manualText;
    els.chatTime.textContent = getCurrentTime();
    showPreviewNotice('', false);
    hideBatchSavedBar();
    updateOutputState();
    els.reportOutput.focus();
    if (window.innerWidth < 960) {
      els.previewSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  async function generateReport(actionType) {
    if (state.isGenerating) return;

    if (state.aiMode === 'manual') {
      if (actionType === 'generate') {
        composeManualReport();
      }
      return;
    }

    const payload = buildPayload(actionType);
    if (!validatePayload(payload, actionType)) return;

    persistLessonStorage();
    showPreviewNotice('', false);
    hideBatchSavedBar();
    setLoading(
      true,
      actionType === 'improve' ? 'Улучшаем и дополняем ваш текст...' : 'Собираем живой текст...'
    );

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      if (!data || typeof data.text !== 'string' || !data.text.trim()) {
        throw new Error('Empty response');
      }

      const sanitized = sanitizeReportText(data.text, payload.emojiMode);
      els.reportOutput.value = sanitized;
      els.chatTime.textContent = getCurrentTime();

      if (data.isFallback) {
        const noticeText =
          data.fallbackReason === 'no_keys'
            ? 'Локальный демо-ответ - добавьте API-ключи провайдеров в переменные окружения Vercel.'
            : 'Провайдеры ИИ временно не ответили - собран локальный черновик, его можно сразу подправить и отправить.';
        showPreviewNotice(noticeText, false);
      } else {
        showPreviewNotice('', false);
      }
    } catch (_) {
      els.reportOutput.value = buildClientOfflineDraft(payload);
      els.chatTime.textContent = getCurrentTime();
      showPreviewNotice(
        'Сервер генерации недоступен - собран локальный черновик. На Vercel добавьте API-ключи в Environment Variables.',
        false
      );
    } finally {
      setLoading(false);
      if (window.innerWidth < 960) {
        els.previewSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }

    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.top = '-9999px';
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    document.body.removeChild(helper);
  }

  function loadTodayHistory() {
    const today = getTodayKey();
    const all = readStorage(STORAGE_KEYS.history, []);
    if (!Array.isArray(all)) return [];
    const todayItems = all
      .filter((item) => item && item.date === today)
      .map((item) => ({
        ...item,
        selectedForBatch:
          typeof item.selectedForBatch === 'boolean'
            ? item.selectedForBatch
            : item.mode !== 'group'
      }));
    if (todayItems.length !== all.length) {
      writeStorage(STORAGE_KEYS.history, todayItems);
    }
    return todayItems;
  }

  function saveTodayHistory(items) {
    writeStorage(STORAGE_KEYS.history, items);
    renderHistory(items);
    renderRoster(items);
  }

  function addCurrentToHistory() {
    const sanitizeEmoji = state.aiMode === 'manual' ? 'few' : state.emojiMode;
    const cleaned = sanitizeReportText(els.reportOutput.value, sanitizeEmoji);
    if (!cleaned) return null;

    if (els.reportOutput.value !== cleaned) {
      els.reportOutput.value = cleaned;
      updateOutputState();
    }

    const today = getTodayKey();
    const items = loadTodayHistory();
    const labelName = state.mode === 'group' ? 'Общий чат' : els.studentName.value.trim() || 'Ученик';
    const moduleVal = state.mode === 'student' ? '' : els.moduleInput.value.trim();

    if (state.editingHistoryId) {
      const idx = items.findIndex((item) => item.id === state.editingHistoryId);
      if (idx !== -1) {
        items[idx] = {
          ...items[idx],
          time: getCurrentTime(),
          mode: state.mode,
          studentName: labelName,
          gender: state.gender,
          module: moduleVal || items[idx].module || '',
          emojiMode: state.emojiMode,
          text: cleaned
        };
        saveTodayHistory(items);
        return { labelName, count: items.length, isUpdated: true };
      }
    }

    if (items.length > 0 && items[0].text === cleaned && items[0].studentName === labelName) {
      return { labelName, count: items.length, isUpdated: true };
    }

    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: today,
      time: getCurrentTime(),
      mode: state.mode,
      studentName: labelName,
      gender: state.gender,
      module: moduleVal,
      emojiMode: state.emojiMode,
      selectedForBatch: state.mode !== 'group',
      text: cleaned
    };

    state.editingHistoryId = entry.id;
    items.unshift(entry);
    saveTodayHistory(items);
    return { labelName, count: items.length, isUpdated: false };
  }

  function formatBatchForManager(items) {
    const selected = items.filter((item) => item.selectedForBatch).slice().reverse();
    if (selected.length === 0) return '';

    const modules = Array.from(
      new Set(selected.map((item) => (item.module || '').trim()).filter(Boolean))
    );
    const dateStr = formatDisplayDate(getTodayKey());
    const headerParts = [`Отчеты за ${dateStr}`];
    if (modules.length > 0) {
      headerParts.push(modules.join(', '));
    }
    const header = `${headerParts.join(' - ')} (${selected.length} шт.)`;

    const blocks = selected.map((item, idx) => {
      const modeLabel = MODE_LABELS[item.mode] || 'По уроку';
      const title = `${idx + 1}. ${item.studentName || 'Ученик'} (${modeLabel})`;
      const safeBody = String(item.text || '').replace(/[\u2014\u2013\u2015]/g, '-').trim();
      return `${title}\n${safeBody}`;
    });

    return `${header}\n\n${blocks.join('\n\n---\n\n')}`;
  }

  function updateBatchControls(list) {
    const total = list.length;
    const selectedCount = list.filter((item) => item.selectedForBatch).length;

    els.batchToolbar.hidden = total === 0;
    els.batchSelectedInfo.textContent = `Выбрано: ${selectedCount} из ${total}`;
    els.batchToggleAllBtn.textContent = selectedCount === total ? 'Снять все' : 'Выбрать все';

    els.copyBatchBtn.disabled = selectedCount === 0;
    els.downloadBatchBtn.disabled = selectedCount === 0;
    els.copyBatchBtnLabel.textContent =
      selectedCount > 0
        ? `Скопировать пачку (${selectedCount})`
        : 'Скопировать пачку для менеджера';
  }

  function renderHistory(items) {
    const list = Array.isArray(items) ? items : loadTodayHistory();
    els.historyCountBadge.textContent = String(list.length);
    els.historyDateLabel.textContent = getTodayKey();
    els.clearShiftBtn.disabled = list.length === 0;
    if (list.length === 0) {
      resetClearShiftState();
    }

    updateBatchControls(list);
    els.historyList.innerHTML = '';

    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'drawer-empty';
      empty.textContent = 'Пачка за сегодня пока пуста. Нажимайте «В пачку» после каждого ученика, а затем скопируйте все отчеты разом для менеджера.';
      els.historyList.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();

    list.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'history-item';
      if (!item.selectedForBatch) {
        card.classList.add('is-unchecked');
      }

      const head = document.createElement('div');
      head.className = 'history-item-head';

      const meta = document.createElement('div');
      meta.className = 'history-item-meta';

      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = 'batch-checkbox';
      if (item.selectedForBatch) {
        checkBtn.classList.add('is-checked');
        checkBtn.innerHTML =
          '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7"></path></svg>';
      }
      checkBtn.setAttribute('role', 'checkbox');
      checkBtn.setAttribute('aria-checked', String(Boolean(item.selectedForBatch)));
      checkBtn.setAttribute('aria-label', `Включить ${item.studentName || 'отчет'} в пачку`);
      checkBtn.addEventListener('click', () => {
        const next = loadTodayHistory().map((entry) =>
          entry.id === item.id
            ? { ...entry, selectedForBatch: !entry.selectedForBatch }
            : entry
        );
        saveTodayHistory(next);
      });

      const nameEl = document.createElement('span');
      nameEl.className = 'history-item-name';
      nameEl.textContent = item.studentName || 'Общий чат';

      const modeEl = document.createElement('span');
      modeEl.className = 'history-mode-tag';
      modeEl.textContent = MODE_LABELS[item.mode] || 'По уроку';

      meta.appendChild(checkBtn);
      meta.appendChild(nameEl);
      meta.appendChild(modeEl);

      const timeEl = document.createElement('time');
      timeEl.className = 'history-item-time';
      timeEl.textContent = item.time || '';

      head.appendChild(meta);
      head.appendChild(timeEl);

      const preview = document.createElement('p');
      preview.className = 'history-item-preview';
      preview.textContent = item.text;

      const actions = document.createElement('div');
      actions.className = 'history-item-actions';

      const copyAction = document.createElement('button');
      copyAction.type = 'button';
      copyAction.className = 'history-btn';
      copyAction.textContent = 'Скопировать';
      copyAction.addEventListener('click', async () => {
        try {
          await copyTextToClipboard(item.text);
          copyAction.textContent = 'Скопировано';
          setTimeout(() => {
            copyAction.textContent = 'Скопировать';
          }, 1800);
        } catch (_) {
          // Ignore clipboard error
        }
      });

      const openAction = document.createElement('button');
      openAction.type = 'button';
      openAction.className = 'history-btn';
      openAction.textContent = 'Открыть';
      openAction.addEventListener('click', () => {
        state.editingHistoryId = item.id;
        if (item.mode && MODE_LABELS[item.mode]) {
          setMode(item.mode);
        }
        if (item.mode !== 'group' && item.studentName && item.studentName !== 'Ученик') {
          els.studentName.value = item.studentName;
        }
        if (item.gender === 'male' || item.gender === 'female') {
          setGender(item.gender);
        }
        if (item.emojiMode === 'none' || item.emojiMode === 'few') {
          setEmojiMode(item.emojiMode);
        }
        updateChatHeader();
        renderRoster();
        els.reportOutput.value = item.text;
        els.chatTime.textContent = item.time || getCurrentTime();
        showPreviewNotice('', false);
        hideBatchSavedBar();
        updateOutputState();
        closeDrawer();
      });

      const deleteAction = document.createElement('button');
      deleteAction.type = 'button';
      deleteAction.className = 'history-btn history-btn-delete';
      deleteAction.setAttribute('aria-label', 'Удалить запись');
      deleteAction.title = 'Удалить';
      deleteAction.innerHTML =
        '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M19 6l-1 14H6L5 6"></path></svg>';
      deleteAction.addEventListener('click', () => {
        if (state.editingHistoryId === item.id) {
          state.editingHistoryId = null;
        }
        const next = loadTodayHistory().filter((entry) => entry.id !== item.id);
        saveTodayHistory(next);
      });

      actions.appendChild(copyAction);
      actions.appendChild(openAction);
      actions.appendChild(deleteAction);

      card.appendChild(head);
      card.appendChild(preview);
      card.appendChild(actions);
      fragment.appendChild(card);
    });

    els.historyList.appendChild(fragment);
  }

  function initQuickStartBanner() {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(STORAGE_KEYS.guideDismissed) === '1';
    } catch (_) {
      dismissed = false;
    }
    if (els.quickStartBanner) {
      els.quickStartBanner.hidden = dismissed;
    }
  }

  function dismissQuickStartBanner() {
    if (els.quickStartBanner) {
      els.quickStartBanner.hidden = true;
    }
    try {
      localStorage.setItem(STORAGE_KEYS.guideDismissed, '1');
    } catch (_) {
      // Ignore storage errors
    }
  }

  function closeAllTooltips() {
    els.tipTriggers.forEach((btn) => {
      btn.setAttribute('aria-expanded', 'false');
      const popover = btn.nextElementSibling;
      if (popover) popover.hidden = true;
    });
  }

  function openGuide() {
    closeAllTooltips();
    if (!els.historyDrawer.hidden) {
      closeDrawer();
    }
    els.guideBackdrop.hidden = false;
    els.guideModal.hidden = false;
    els.guideOpenBtn.setAttribute('aria-expanded', 'true');
    els.guideCloseBtn.focus();
  }

  function closeGuide() {
    els.guideBackdrop.hidden = true;
    els.guideModal.hidden = true;
    els.guideOpenBtn.setAttribute('aria-expanded', 'false');
  }

  function openDrawer() {
    closeAllTooltips();
    if (!els.guideModal.hidden) {
      closeGuide();
    }
    renderHistory();
    els.drawerBackdrop.hidden = false;
    els.historyDrawer.hidden = false;
    els.historyOpenBtn.setAttribute('aria-expanded', 'true');
    els.historyCloseBtn.focus();
  }

  function closeDrawer() {
    els.drawerBackdrop.hidden = true;
    els.historyDrawer.hidden = true;
    els.historyOpenBtn.setAttribute('aria-expanded', 'false');
    resetClearShiftState();
  }

  function resetClearShiftState() {
    state.clearArmed = false;
    if (state.clearTimer) {
      clearTimeout(state.clearTimer);
      state.clearTimer = null;
    }
    els.clearShiftBtn.classList.remove('is-armed');
    els.clearShiftBtn.textContent = 'Очистить смену';
  }

  function handleClearShiftClick() {
    if (els.clearShiftBtn.disabled) return;

    if (!state.clearArmed) {
      state.clearArmed = true;
      els.clearShiftBtn.classList.add('is-armed');
      els.clearShiftBtn.textContent = 'Точно очистить?';
      state.clearTimer = setTimeout(resetClearShiftState, 4000);
      return;
    }

    state.editingHistoryId = null;
    resetClearShiftState();
    saveTodayHistory([]);
  }

  async function handleCopyBatchClick() {
    const list = loadTodayHistory();
    const formatted = formatBatchForManager(list);
    if (!formatted) return;

    try {
      await copyTextToClipboard(formatted);
      els.copyBatchBtnLabel.textContent = 'Пачка скопирована';
      if (state.batchCopyTimer) clearTimeout(state.batchCopyTimer);
      state.batchCopyTimer = setTimeout(() => {
        updateBatchControls(loadTodayHistory());
      }, 2000);
    } catch (_) {
      els.copyBatchBtnLabel.textContent = 'Ошибка копирования';
      setTimeout(() => {
        updateBatchControls(loadTodayHistory());
      }, 2000);
    }
  }

  function handleDownloadBatchClick() {
    const list = loadTodayHistory();
    const formatted = formatBatchForManager(list);
    if (!formatted) return;

    const blob = new Blob(['\uFEFF' + formatted], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `otchety-${getTodayKey()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handleToggleAllBatch() {
    const list = loadTodayHistory();
    if (list.length === 0) return;
    const allSelected = list.every((item) => item.selectedForBatch);
    const next = list.map((item) => ({ ...item, selectedForBatch: !allSelected }));
    saveTodayHistory(next);
  }

  async function handleCopyClick() {
    const sanitizeEmoji = state.aiMode === 'manual' ? 'few' : state.emojiMode;
    const cleaned = sanitizeReportText(els.reportOutput.value, sanitizeEmoji);
    if (!cleaned) return;

    if (els.reportOutput.value !== cleaned) {
      els.reportOutput.value = cleaned;
      updateOutputState();
    }

    try {
      await copyTextToClipboard(cleaned);
      addCurrentToHistory();
      els.copyBtnLabel.textContent = 'Скопировано';
      if (state.copyTimer) clearTimeout(state.copyTimer);
      state.copyTimer = setTimeout(() => {
        els.copyBtnLabel.textContent = 'Скопировать';
      }, 2000);
    } catch (_) {
      showPreviewNotice('Не удалось скопировать автоматически - выделите текст в пузыре вручную.', true);
    }
  }

  function handleManualSaveHistory() {
    const saved = addCurrentToHistory();
    if (!saved) return;

    showBatchSavedBar(saved.labelName, saved.count, saved.isUpdated);
    els.saveHistoryBtnLabel.textContent = 'В пачке';
    if (state.saveTimer) clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(() => {
      els.saveHistoryBtnLabel.textContent = 'В пачку';
    }, 1600);
  }

  function bindEvents() {
    els.modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => setMode(btn.dataset.mode));
    });

    els.genderButtons.forEach((btn) => {
      btn.addEventListener('click', () => setGender(btn.dataset.gender));
    });

    els.aiModeButtons.forEach((btn) => {
      btn.addEventListener('click', () => setAiMode(btn.dataset.aiMode, true));
    });

    els.lengthButtons.forEach((btn) => {
      btn.addEventListener('click', () => setLength(btn.dataset.length));
    });

    els.emojiButtons.forEach((btn) => {
      btn.addEventListener('click', () => setEmojiMode(btn.dataset.emoji));
    });

    els.chipButtons.forEach((btn) => {
      btn.addEventListener('click', () => toggleChip(btn));
    });

    els.studentName.addEventListener('input', () => {
      els.studentName.classList.remove('is-invalid');
      state.editingHistoryId = null;
      updateChatHeader();
      renderRoster();
    });

    els.moduleInput.addEventListener('input', () => {
      els.moduleInput.classList.remove('is-invalid');
      persistLessonStorage();
    });

    els.topicInput.addEventListener('input', () => {
      els.topicInput.classList.remove('is-invalid');
      persistLessonStorage();
    });

    els.toggleRosterBtn.addEventListener('click', () => {
      const nextOpen = els.rosterPanel.hidden;
      setRosterPanelOpen(nextOpen);
      if (nextOpen) {
        els.rosterInput.focus();
      }
    });

    els.rosterAddBtn.addEventListener('click', () => {
      addNamesToRoster(els.rosterInput.value);
    });

    els.rosterInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        addNamesToRoster(els.rosterInput.value);
      }
    });

    els.rosterClearBtn.addEventListener('click', () => {
      state.roster = [];
      persistRosterStorage();
      renderRoster();
    });

    els.resetStudentBtn.addEventListener('click', moveToNextStudent);
    els.quickNextStudentBtn.addEventListener('click', moveToNextStudent);
    els.quickOpenBatchBtn.addEventListener('click', openDrawer);
    els.resetTopicBtn.addEventListener('click', clearTopicFields);

    els.form.addEventListener('submit', (event) => {
      event.preventDefault();
      generateReport('generate');
    });

    els.improveBtn.addEventListener('click', () => generateReport('improve'));
    els.regenerateBtn.addEventListener('click', () => generateReport('regenerate'));
    els.copyBtn.addEventListener('click', handleCopyClick);
    els.saveHistoryBtn.addEventListener('click', handleManualSaveHistory);

    els.reportOutput.addEventListener('input', updateOutputState);

    els.themeToggleBtn.addEventListener('click', () => {
      const current = els.html.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    els.guideOpenBtn.addEventListener('click', openGuide);
    els.qsOpenGuideBtn.addEventListener('click', openGuide);
    els.guideCloseBtn.addEventListener('click', closeGuide);
    els.guideDoneBtn.addEventListener('click', closeGuide);
    els.guideBackdrop.addEventListener('click', closeGuide);
    els.qsDismissBtn.addEventListener('click', dismissQuickStartBanner);

    els.tipTriggers.forEach((btn) => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        const isOpen = btn.getAttribute('aria-expanded') === 'true';
        closeAllTooltips();
        if (!isOpen) {
          btn.setAttribute('aria-expanded', 'true');
          const popover = btn.nextElementSibling;
          if (popover) popover.hidden = false;
        }
      });
    });

    document.addEventListener('click', (event) => {
      if (!event.target.closest('.tip-anchor')) {
        closeAllTooltips();
      }
    });

    els.historyOpenBtn.addEventListener('click', openDrawer);
    els.historyCloseBtn.addEventListener('click', closeDrawer);
    els.drawerBackdrop.addEventListener('click', closeDrawer);
    els.batchToggleAllBtn.addEventListener('click', handleToggleAllBatch);
    els.copyBatchBtn.addEventListener('click', handleCopyBatchClick);
    els.downloadBatchBtn.addEventListener('click', handleDownloadBatchClick);
    els.clearShiftBtn.addEventListener('click', handleClearShiftClick);

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (!els.guideModal.hidden) {
          closeGuide();
          return;
        }
        if (!els.historyDrawer.hidden) {
          closeDrawer();
          return;
        }
        closeAllTooltips();
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        if (!els.historyDrawer.hidden || !els.guideModal.hidden) return;
        event.preventDefault();
        generateReport('generate');
      }
    });

    window.addEventListener('resize', resizeOutput);
  }

  function init() {
    initTheme();
    initAiMode();
    initQuickStartBanner();
    initLessonStorage();
    els.chatTime.textContent = getCurrentTime();
    updateChatHeader();
    updateOutputState();
    renderHistory();
    initRosterStorage();
    bindEvents();
  }

  init();
})();
