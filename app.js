(function () {
  'use strict';

  const D = window.KiberData;
  const METRIKA_ID = 115580233;
  const API_ENDPOINT =
    (window.KIBERBAZA_CONFIG && typeof window.KIBERBAZA_CONFIG.apiUrl === 'string' && window.KIBERBAZA_CONFIG.apiUrl.trim()) ||
    '/api/generate';

  function trackMetric(goal, params) {
    try {
      if (typeof window.ym === 'function') {
        if (params && typeof params === 'object') {
          window.ym(METRIKA_ID, 'reachGoal', goal, params);
        } else {
          window.ym(METRIKA_ID, 'reachGoal', goal);
        }
      }
    } catch (_) {
      // ignore adblock or offline errors
    }
  }

  const STORAGE_KEYS = {
    theme: 'kiberbaza_reports_theme',
    settings: 'kiberbaza_reports_settings',
    styleProfile: 'kiberbaza_reports_style_profile',
    guideDismissed: 'kiberbaza_reports_guide_dismissed',
    sharedPc: 'kiberbaza_reports_shared_pc',
    lesson: 'kiberbaza_reports_lesson',
    history: 'kiberbaza_reports_history',
    roster: 'kiberbaza_reports_roster',
    draft: 'kiberbaza_reports_draft'
  };

  const SENSITIVE_KEYS = ['lesson', 'history', 'roster', 'draft'];

  const sessionMemory = {
    lesson: null,
    history: [],
    roster: null,
    draft: null
  };

  const state = {
    mode: 'lesson',
    gender: 'male',
    aiMode: 'ai',
    length: 'standard',
    tone: 'natural',
    emojiMode: 'none',
    tutorGender: 'neutral',
    greeting: 'auto',
    customGreeting: '',
    groupOccasion: 'custom',
    sharedPc: false,

    lessonPositiveTags: new Set(),
    lessonNuanceTags: new Set(),
    studentPositiveTags: new Set(),
    studentNuanceTags: new Set(),
    customStudentTags: [],
    groupTags: new Set(),
    openCategories: new Set(D.STUDENT_CATEGORIES.filter((c) => c.defaultOpen).map((c) => c.id)),
    allCategoriesShown: false,

    roster: [],
    batchSearch: '',
    editingHistoryId: null,
    lastDeletedEntry: null,
    lastClearedSnapshot: null,

    versions: [],
    versionIndex: -1,
    hasManualEdits: false,
    manualCheckpointTimer: null,
    activeSelection: null,

    styleProfile: null,
    styleEnabled: false,
    styleShowAllFields: false,

    isGenerating: false,
    abortController: null,
    clearArmed: false,
    clearTimer: null,
    wipeArmed: false,
    wipeTimer: null,
    styleDeleteArmed: false,
    styleDeleteTimer: null,
    copyTimer: null,
    saveTimer: null,
    batchCopyTimer: null,
    toastTimer: null,
    toastAction: null
  };

  const els = {
    html: document.documentElement,
    form: document.getElementById('reportForm'),
    modeButtons: document.querySelectorAll('[data-mode]'),
    genderButtons: document.querySelectorAll('[data-gender]'),
    aiModeButtons: document.querySelectorAll('[data-ai-mode]'),
    lengthButtons: document.querySelectorAll('[data-length]'),
    toneButtons: document.querySelectorAll('[data-tone]'),
    emojiButtons: document.querySelectorAll('[data-emoji]'),
    tutorGenderButtons: document.querySelectorAll('[data-tutor-gender]'),

    sharedPcBanner: document.getElementById('sharedPcBanner'),
    disableSharedPcBtn: document.getElementById('disableSharedPcBtn'),
    quickStartBanner: document.getElementById('quickStartBanner'),
    qsOpenGuideBtn: document.getElementById('qsOpenGuideBtn'),
    qsDismissBtn: document.getElementById('qsDismissBtn'),
    modeTipText: document.getElementById('modeTipText'),

    studentSection: document.getElementById('studentSection'),
    lessonSection: document.getElementById('lessonSection'),
    lessonSectionTitle: document.getElementById('lessonSectionTitle'),
    topicLabel: document.getElementById('topicLabel'),
    projectNameField: document.getElementById('projectNameField'),
    groupOccasionSection: document.getElementById('groupOccasionSection'),
    groupOccasionSelect: document.getElementById('groupOccasionSelect'),
    groupModuleMirror: document.getElementById('groupModuleMirror'),

    studentName: document.getElementById('studentName'),
    moduleInput: document.getElementById('moduleInput'),
    topicInput: document.getElementById('topicInput'),
    toolsInput: document.getElementById('toolsInput'),
    projectNameInput: document.getElementById('projectNameInput'),
    kiberonsField: document.getElementById('kiberonsField'),
    kiberonsInput: document.getElementById('kiberonsInput'),
    projectLinkInput: document.getElementById('projectLinkInput'),
    detailLabel: document.getElementById('detailLabel'),
    detailInput: document.getElementById('detailInput'),
    toggleExamplesBtn: document.getElementById('toggleExamplesBtn'),
    obsExamplesWrap: document.getElementById('obsExamplesWrap'),
    obsExamplesList: document.getElementById('obsExamplesList'),

    toggleRosterBtn: document.getElementById('toggleRosterBtn'),
    rosterPanel: document.getElementById('rosterPanel'),
    rosterInput: document.getElementById('rosterInput'),
    rosterAddBtn: document.getElementById('rosterAddBtn'),
    rosterListWrap: document.getElementById('rosterListWrap'),
    rosterChips: document.getElementById('rosterChips'),
    rosterClearBtn: document.getElementById('rosterClearBtn'),
    resetStudentBtn: document.getElementById('resetStudentBtn'),
    clearFormBtn: document.getElementById('clearFormBtn'),
    resetTopicBtn: document.getElementById('resetTopicBtn'),

    studentCategoriesSection: document.getElementById('studentCategoriesSection'),
    toggleAllCategoriesBtn: document.getElementById('toggleAllCategoriesBtn'),
    clearStudentTagsBtn: document.getElementById('clearStudentTagsBtn'),
    selectedStudentTagsBar: document.getElementById('selectedStudentTagsBar'),
    contradictionWarning: document.getElementById('contradictionWarning'),
    studentCategoriesList: document.getElementById('studentCategoriesList'),
    customStudentTagInput: document.getElementById('customStudentTagInput'),
    addCustomStudentTagBtn: document.getElementById('addCustomStudentTagBtn'),

    lessonChipsSection: document.getElementById('lessonChipsSection'),
    clearLessonTagsBtn: document.getElementById('clearLessonTagsBtn'),
    lessonPositiveChips: document.getElementById('lessonPositiveChips'),
    lessonNuanceChips: document.getElementById('lessonNuanceChips'),

    groupChipsSection: document.getElementById('groupChipsSection'),
    groupChips: document.getElementById('groupChips'),

    lengthField: document.getElementById('lengthField'),
    toneRow: document.getElementById('toneRow'),
    emojiField: document.getElementById('emojiField'),
    advancedSettingsBtn: document.getElementById('advancedSettingsBtn'),
    advancedSettingsPanel: document.getElementById('advancedSettingsPanel'),
    greetingSelect: document.getElementById('greetingSelect'),
    customGreetingField: document.getElementById('customGreetingField'),
    customGreetingInput: document.getElementById('customGreetingInput'),
    sharedPcToggle: document.getElementById('sharedPcToggle'),
    wipeAllDataBtn: document.getElementById('wipeAllDataBtn'),

    formError: document.getElementById('formError'),
    generateBtn: document.getElementById('generateBtn'),
    stopGenerateBtn: document.getElementById('stopGenerateBtn'),

    previewSection: document.getElementById('previewSection'),
    chatAvatar: document.getElementById('chatAvatar'),
    chatTitle: document.getElementById('chatTitle'),
    charCounter: document.getElementById('charCounter'),
    undoBtn: document.getElementById('undoBtn'),
    redoBtn: document.getElementById('redoBtn'),
    versionsBtn: document.getElementById('versionsBtn'),
    versionsPopover: document.getElementById('versionsPopover'),
    draftRestoredBar: document.getElementById('draftRestoredBar'),
    dismissDraftBarBtn: document.getElementById('dismissDraftBarBtn'),

    messageBubble: document.getElementById('messageBubble'),
    loadingState: document.getElementById('loadingState'),
    reportOutput: document.getElementById('reportOutput'),
    manualEditBadge: document.getElementById('manualEditBadge'),
    chatTime: document.getElementById('chatTime'),
    selectionEditBar: document.getElementById('selectionEditBar'),
    selectionInfo: document.getElementById('selectionInfo'),
    selectionActions: document.getElementById('selectionActions'),
    clearSelectionBarBtn: document.getElementById('clearSelectionBarBtn'),

    similarityNotice: document.getElementById('similarityNotice'),
    previewNotice: document.getElementById('previewNotice'),
    batchSavedBar: document.getElementById('batchSavedBar'),
    batchSavedText: document.getElementById('batchSavedText'),
    quickNextStudentBtn: document.getElementById('quickNextStudentBtn'),
    quickOpenBatchBtn: document.getElementById('quickOpenBatchBtn'),

    copyBtn: document.getElementById('copyBtn'),
    copyBtnLabel: document.getElementById('copyBtnLabel'),
    saveHistoryBtn: document.getElementById('saveHistoryBtn'),
    saveHistoryBtnLabel: document.getElementById('saveHistoryBtnLabel'),
    editMenuAnchor: document.getElementById('editMenuAnchor'),
    editMenuBtn: document.getElementById('editMenuBtn'),
    editMenuPopover: document.getElementById('editMenuPopover'),
    regenerateBtn: document.getElementById('regenerateBtn'),
    previewHint: document.getElementById('previewHint'),

    themeToggleBtn: document.getElementById('themeToggleBtn'),
    tipTriggers: document.querySelectorAll('.tip-trigger'),

    historyOpenBtn: document.getElementById('historyOpenBtn'),
    historyCloseBtn: document.getElementById('historyCloseBtn'),
    historyCountBadge: document.getElementById('historyCountBadge'),
    drawerBackdrop: document.getElementById('drawerBackdrop'),
    historyDrawer: document.getElementById('historyDrawer'),
    historyDateLabel: document.getElementById('historyDateLabel'),
    batchSearchBar: document.getElementById('batchSearchBar'),
    batchSearchInput: document.getElementById('batchSearchInput'),
    batchToolbar: document.getElementById('batchToolbar'),
    batchSelectedInfo: document.getElementById('batchSelectedInfo'),
    batchToggleAllBtn: document.getElementById('batchToggleAllBtn'),
    historyList: document.getElementById('historyList'),
    copyBatchBtn: document.getElementById('copyBatchBtn'),
    copyBatchBtnLabel: document.getElementById('copyBatchBtnLabel'),
    downloadBatchBtn: document.getElementById('downloadBatchBtn'),
    clearShiftBtn: document.getElementById('clearShiftBtn'),

    styleOpenBtn: document.getElementById('styleOpenBtn'),
    styleActiveDot: document.getElementById('styleActiveDot'),
    styleBackdrop: document.getElementById('styleBackdrop'),
    styleModal: document.getElementById('styleModal'),
    styleCloseBtn: document.getElementById('styleCloseBtn'),
    styleEnabledToggle: document.getElementById('styleEnabledToggle'),
    styleSamplesInput: document.getElementById('styleSamplesInput'),
    analyzeStyleBtn: document.getElementById('analyzeStyleBtn'),
    styleAnalyzeStatus: document.getElementById('styleAnalyzeStatus'),
    styleProfileSection: document.getElementById('styleProfileSection'),
    toggleStyleDetailsBtn: document.getElementById('toggleStyleDetailsBtn'),
    styleProfileForm: document.getElementById('styleProfileForm'),
    previewStyleBtn: document.getElementById('previewStyleBtn'),
    stylePreviewOutput: document.getElementById('stylePreviewOutput'),
    saveStyleProfileBtn: document.getElementById('saveStyleProfileBtn'),
    exportStyleBtn: document.getElementById('exportStyleBtn'),
    importStyleBtn: document.getElementById('importStyleBtn'),
    importStyleFile: document.getElementById('importStyleFile'),
    resetStyleBtn: document.getElementById('resetStyleBtn'),

    guideOpenBtn: document.getElementById('guideOpenBtn'),
    guideCloseBtn: document.getElementById('guideCloseBtn'),
    guideDoneBtn: document.getElementById('guideDoneBtn'),
    guideBackdrop: document.getElementById('guideBackdrop'),
    guideModal: document.getElementById('guideModal'),

    appToast: document.getElementById('appToast'),
    appToastText: document.getElementById('appToastText'),
    appToastActionBtn: document.getElementById('appToastActionBtn')
  };

  /* -------------------- Utilities & Storage -------------------- */

  function getTodayKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  function formatDisplayDate(isoDate) {
    const parts = String(isoDate || '').split('-');
    return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : isoDate;
  }

  function getCurrentTime() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }

  function normalizeNameKey(name) {
    return D.extractFirstNameOnly(name).toLowerCase();
  }

  function readPref(key, fallback) {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS[key]);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function writePref(key, value) {
    try {
      localStorage.setItem(STORAGE_KEYS[key], JSON.stringify(value));
    } catch (_) {
      // ignore storage errors
    }
  }

  function readSensitive(key, fallback) {
    if (state.sharedPc) {
      return sessionMemory[key] !== null && sessionMemory[key] !== undefined
        ? sessionMemory[key]
        : fallback;
    }
    return readPref(key, fallback);
  }

  function writeSensitive(key, value) {
    sessionMemory[key] = value;
    if (state.sharedPc) return;
    writePref(key, value);
  }

  function removeSensitiveFromDisk() {
    SENSITIVE_KEYS.forEach((k) => {
      try {
        localStorage.removeItem(STORAGE_KEYS[k]);
      } catch (_) {
        // ignore
      }
    });
  }

  function showToast(text, actionLabel, actionFn) {
    els.appToastText.textContent = text;
    if (actionLabel && typeof actionFn === 'function') {
      els.appToastActionBtn.textContent = actionLabel;
      els.appToastActionBtn.hidden = false;
      state.toastAction = actionFn;
    } else {
      els.appToastActionBtn.hidden = true;
      state.toastAction = null;
    }
    els.appToast.hidden = false;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      els.appToast.hidden = true;
      state.toastAction = null;
    }, actionLabel ? 5500 : 2800);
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

  /* -------------------- Theme & Preferences -------------------- */

  function initTheme() {
    let saved = 'dark';
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.theme);
      if (raw === 'light' || raw === 'dark') saved = raw;
    } catch (_) {
      saved = 'dark';
    }
    applyTheme(saved);
  }

  function applyTheme(theme) {
    els.html.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch (_) {
      // ignore
    }
  }

  function initSettings() {
    state.sharedPc = Boolean(readPref('sharedPc', false));
    els.sharedPcToggle.checked = state.sharedPc;
    els.sharedPcBanner.hidden = !state.sharedPc;

    const saved = readPref('settings', null);
    if (saved && typeof saved === 'object') {
      if (saved.aiMode === 'manual' || saved.aiMode === 'ai') state.aiMode = saved.aiMode;
      if (['short', 'standard', 'detailed'].includes(saved.length)) state.length = saved.length;
      if (['restrained', 'natural', 'warm', 'my_style'].includes(saved.tone)) state.tone = saved.tone;
      if (['none', 'moderate', 'my_style'].includes(saved.emojiMode)) state.emojiMode = saved.emojiMode;
      if (['male', 'female', 'neutral'].includes(saved.tutorGender)) state.tutorGender = saved.tutorGender;
      if (['auto', 'zdravstvuyte', 'dobry_den', 'dobry_vecher', 'none', 'custom'].includes(saved.greeting)) {
        state.greeting = saved.greeting;
      }
      if (typeof saved.customGreeting === 'string') {
        state.customGreeting = saved.customGreeting;
      }
    }

    setAiMode(state.aiMode, false);
    setLength(state.length, false);
    setTone(state.tone, false);
    setEmojiMode(state.emojiMode, false);
    setTutorGender(state.tutorGender, false);
    els.greetingSelect.value = state.greeting;
    els.customGreetingInput.value = state.customGreeting;
    els.customGreetingField.hidden = state.greeting !== 'custom';
  }

  function persistSettings() {
    writePref('settings', {
      aiMode: state.aiMode,
      length: state.length,
      tone: state.tone,
      emojiMode: state.emojiMode,
      tutorGender: state.tutorGender,
      greeting: state.greeting,
      customGreeting: state.customGreeting
    });
  }

  function setSharedPcMode(enabled) {
    state.sharedPc = Boolean(enabled);
    els.sharedPcToggle.checked = state.sharedPc;
    els.sharedPcBanner.hidden = !state.sharedPc;
    writePref('sharedPc', state.sharedPc);

    if (state.sharedPc) {
      removeSensitiveFromDisk();
      showToast('Режим общего компьютера включён - личные данные детей удалены из памяти браузера.');
    } else {
      persistLessonStorage();
      persistRosterStorage();
      saveTodayHistory(loadTodayHistory());
      showToast('Обычный режим включён - черновики и пачка снова сохраняются в браузере.');
    }
  }

  /* -------------------- Static UI Builders -------------------- */

  function buildStaticLists() {
    // Group occasions
    els.groupOccasionSelect.innerHTML = '';
    D.GROUP_OCCASIONS.forEach((occ) => {
      const opt = document.createElement('option');
      opt.value = occ.id;
      opt.textContent = occ.label;
      els.groupOccasionSelect.appendChild(opt);
    });

    // Observation examples
    els.obsExamplesList.innerHTML = '';
    D.OBSERVATION_EXAMPLES.forEach((example) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'obs-example-btn';
      btn.textContent = example;
      btn.addEventListener('click', () => {
        const current = els.detailInput.value.trim();
        els.detailInput.value = current ? `${current}. ${example}` : example;
        els.detailInput.focus();
        saveDraftDebounced();
      });
      els.obsExamplesList.appendChild(btn);
    });

    // Lesson positive & nuance chips
    renderSimpleChips(els.lessonPositiveChips, D.LESSON_POSITIVE_TAGS, state.lessonPositiveTags, false, updateLessonTagsUI);
    renderSimpleChips(els.lessonNuanceChips, D.LESSON_NUANCE_TAGS, state.lessonNuanceTags, true, updateLessonTagsUI);
    renderSimpleChips(els.groupChips, D.GROUP_TAGS, state.groupTags, false, () => {});

    // 11 Smart Edit Actions menu
    els.editMenuPopover.innerHTML = '';
    D.EDIT_ACTIONS.forEach((act) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'menu-item-btn';
      btn.setAttribute('role', 'menuitem');
      btn.textContent = act.label;
      btn.addEventListener('click', () => {
        closeEditMenu();
        runEditAction(act.id);
      });
      els.editMenuPopover.appendChild(btn);
    });

    // Selection contextual actions (7 most relevant for fragments)
    const selectionActionIds = ['improve', 'more_natural', 'shorten', 'simplify', 'fix_errors', 'rephrase', 'less_praise'];
    els.selectionActions.innerHTML = '';
    selectionActionIds.forEach((id) => {
      const act = D.EDIT_ACTIONS.find((a) => a.id === id);
      if (!act) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'selection-act-btn';
      btn.textContent = act.short;
      btn.addEventListener('click', () => runSelectionEdit(act.id));
      els.selectionActions.appendChild(btn);
    });

    // Student 6 categories accordion
    renderStudentCategories();
  }

  function renderSimpleChips(container, tags, targetSet, isSoft, onChange) {
    container.innerHTML = '';
    tags.forEach((tag) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = isSoft ? 'chip chip-soft' : 'chip';
      btn.dataset.value = tag;
      btn.setAttribute('aria-pressed', String(targetSet.has(tag)));
      if (targetSet.has(tag)) btn.classList.add('is-selected');
      btn.textContent = tag;
      btn.addEventListener('click', () => {
        if (targetSet.has(tag)) {
          targetSet.delete(tag);
          btn.classList.remove('is-selected');
          btn.setAttribute('aria-pressed', 'false');
        } else {
          targetSet.add(tag);
          btn.classList.add('is-selected');
          btn.setAttribute('aria-pressed', 'true');
        }
        onChange();
      });
      container.appendChild(btn);
    });
  }

  function updateLessonTagsUI() {
    const count = state.lessonPositiveTags.size + state.lessonNuanceTags.size;
    els.clearLessonTagsBtn.hidden = count === 0;
  }

  function renderStudentCategories() {
    els.studentCategoriesList.innerHTML = '';

    D.STUDENT_CATEGORIES.forEach((cat) => {
      const targetSet = cat.kind === 'nuance' ? state.studentNuanceTags : state.studentPositiveTags;
      const selectedInCat = cat.tags.filter((t) => targetSet.has(t)).length;
      const isOpen = state.allCategoriesShown || state.openCategories.has(cat.id);

      const box = document.createElement('div');
      box.className = isOpen ? 'cat-box is-open' : 'cat-box';

      const header = document.createElement('button');
      header.type = 'button';
      header.className = 'cat-header';
      header.setAttribute('aria-expanded', String(isOpen));

      const left = document.createElement('span');
      left.className = 'cat-header-left';
      const titleSpan = document.createElement('span');
      titleSpan.textContent = cat.title;
      left.appendChild(titleSpan);
      if (selectedInCat > 0) {
        const badge = document.createElement('span');
        badge.className = 'cat-count';
        badge.textContent = String(selectedInCat);
        left.appendChild(badge);
      }

      header.appendChild(left);
      header.insertAdjacentHTML(
        'beforeend',
        '<svg class="icon icon-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>'
      );

      header.addEventListener('click', () => {
        if (state.openCategories.has(cat.id)) {
          state.openCategories.delete(cat.id);
          state.allCategoriesShown = false;
        } else {
          state.openCategories.add(cat.id);
        }
        renderStudentCategories();
      });

      const body = document.createElement('div');
      body.className = 'cat-body';
      body.hidden = !isOpen;

      const wrap = document.createElement('div');
      wrap.className = 'chips-wrap';
      cat.tags.forEach((tag) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = cat.kind === 'nuance' ? 'chip chip-soft' : 'chip';
        const isSel = targetSet.has(tag);
        if (isSel) btn.classList.add('is-selected');
        btn.setAttribute('aria-pressed', String(isSel));
        btn.textContent = tag;
        btn.addEventListener('click', () => {
          if (targetSet.has(tag)) {
            targetSet.delete(tag);
          } else {
            targetSet.add(tag);
          }
          renderStudentCategories();
          renderSelectedStudentTags();
        });
        wrap.appendChild(btn);
      });

      body.appendChild(wrap);
      box.appendChild(header);
      box.appendChild(body);
      els.studentCategoriesList.appendChild(box);
    });

    els.toggleAllCategoriesBtn.textContent = state.allCategoriesShown
      ? 'Свернуть редкие'
      : 'Показать все категории';
    renderSelectedStudentTags();
  }

  function renderSelectedStudentTags() {
    const positives = Array.from(state.studentPositiveTags);
    const nuances = Array.from(state.studentNuanceTags);
    const all = positives.concat(nuances);

    els.clearStudentTagsBtn.hidden = all.length === 0;
    els.selectedStudentTagsBar.hidden = all.length === 0;
    els.selectedStudentTagsBar.innerHTML = '';

    all.forEach((tag) => {
      const isNuance = state.studentNuanceTags.has(tag);
      const pill = document.createElement('span');
      pill.className = isNuance ? 'selected-pill is-nuance' : 'selected-pill';
      const txt = document.createElement('span');
      txt.textContent = tag;
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'selected-pill-x';
      removeBtn.setAttribute('aria-label', `Убрать ${tag}`);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => {
        state.studentPositiveTags.delete(tag);
        state.studentNuanceTags.delete(tag);
        renderStudentCategories();
      });
      pill.appendChild(txt);
      pill.appendChild(removeBtn);
      els.selectedStudentTagsBar.appendChild(pill);
    });

    const warnings = D.findContradictions(all);
    if (warnings.length > 0) {
      els.contradictionWarning.textContent = `Обратите внимание - выбраны противоречивые характеристики: ${warnings.join('; ')}. Проверьте перед генерацией.`;
      els.contradictionWarning.hidden = false;
    } else {
      els.contradictionWarning.hidden = true;
      els.contradictionWarning.textContent = '';
    }
  }

  function addCustomStudentTag() {
    const val = els.customStudentTagInput.value.trim().slice(0, 100);
    if (!val) return;
    state.studentPositiveTags.add(val);
    if (!state.customStudentTags.includes(val)) {
      state.customStudentTags.push(val);
    }
    els.customStudentTagInput.value = '';
    renderSelectedStudentTags();
  }

  /* -------------------- Mode & Control State -------------------- */

  function updateDetailPlaceholder() {
    if (state.aiMode === 'manual') {
      els.detailLabel.textContent = 'Текст отзыва (вручную)';
      els.detailInput.placeholder = 'Напишите текст сообщения самостоятельно - он перенесётся в предпросмотр без участия ИИ.';
      return;
    }
    els.detailLabel.textContent = state.mode === 'group' ? 'Детали сообщения' : 'Ваши наблюдения';
    els.detailInput.placeholder =
      state.mode === 'group'
        ? 'Напишите, что именно важно передать родителям: время, детали занятия, итоги или просьбу.'
        : 'Вспомните что-нибудь конкретное с занятий. Чем ребёнок удивил? Что придумал самостоятельно? Что раньше не получалось, а теперь получается? Пишите своими словами, можно с ошибками. ИИ поможет оформить мысль.';
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    els.modeButtons.forEach((btn) => {
      const active = btn.dataset.mode === nextMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const isGroup = nextMode === 'group';
    const isStudent = nextMode === 'student';
    const isModule = nextMode === 'module';

    els.studentSection.hidden = isGroup;
    els.lessonSection.hidden = isStudent || isGroup;
    els.groupOccasionSection.hidden = !isGroup;
    els.projectNameField.hidden = !isModule;
    els.lessonSectionTitle.textContent = isModule ? 'Учебный модуль' : 'Занятие';
    els.topicLabel.textContent = isModule ? 'Изученные темы' : 'Что делали на уроке';

    els.studentCategoriesSection.hidden = !isStudent;
    els.lessonChipsSection.hidden = isStudent || isGroup;
    els.groupChipsSection.hidden = !isGroup;
    els.kiberonsField.hidden = isStudent;
    els.toggleExamplesBtn.hidden = isGroup;
    if (isGroup) {
      els.obsExamplesWrap.hidden = true;
      els.toggleExamplesBtn.setAttribute('aria-expanded', 'false');
    }

    if (els.modeTipText && D.MODE_TIPS[nextMode]) {
      els.modeTipText.textContent = D.MODE_TIPS[nextMode];
    }

    updateDetailPlaceholder();
    hideFormError();
    updateChatHeader();
  }

  function setGender(nextGender) {
    state.gender = nextGender === 'female' ? 'female' : 'male';
    els.genderButtons.forEach((btn) => {
      const active = btn.dataset.gender === state.gender;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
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
    els.toneRow.hidden = isManual;
    els.emojiField.hidden = isManual;
    els.editMenuAnchor.hidden = isManual;
    els.regenerateBtn.hidden = isManual;
    if (isManual) {
      els.selectionEditBar.hidden = true;
    }

    if (!state.isGenerating) {
      els.generateBtn.querySelector('.btn-label').textContent = isManual
        ? 'Перенести в предпросмотр'
        : 'Собрать отчёт';
    }

    els.previewHint.textContent = isManual
      ? 'Помощь ИИ отключена - пишите текст сами прямо в пузыре и добавляйте в пачку.'
      : 'Выделите любой фрагмент в пузыре, чтобы отредактировать только его. Все версии сохраняются для отмены.';

    updateDetailPlaceholder();
    hideFormError();
    if (persist !== false) persistSettings();
  }

  function setLength(nextLength, persist) {
    state.length = nextLength;
    els.lengthButtons.forEach((btn) => {
      const active = btn.dataset.length === nextLength;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (persist !== false) persistSettings();
  }

  function setTone(nextTone, persist) {
    state.tone = nextTone;
    els.toneButtons.forEach((btn) => {
      const active = btn.dataset.tone === nextTone;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (nextTone === 'my_style' && !state.styleProfile && persist !== false) {
      showToast('Профиль «Мой стиль» ещё не создан - откройте «Мой стиль» в шапке.', 'Открыть', openStyleModal);
    }
    if (persist !== false) persistSettings();
  }

  function setEmojiMode(nextEmojiMode, persist) {
    state.emojiMode = nextEmojiMode;
    els.emojiButtons.forEach((btn) => {
      const active = btn.dataset.emoji === nextEmojiMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (persist !== false) persistSettings();
  }

  function setTutorGender(nextTutorGender, persist) {
    state.tutorGender = nextTutorGender;
    els.tutorGenderButtons.forEach((btn) => {
      const active = btn.dataset.tutorGender === nextTutorGender;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (persist !== false) persistSettings();
  }

  /* -------------------- Lesson & Roster Persistence -------------------- */

  function initLessonStorage() {
    const saved = readSensitive('lesson', null);
    if (saved && typeof saved === 'object') {
      if (typeof saved.module === 'string') {
        els.moduleInput.value = saved.module;
        els.groupModuleMirror.value = saved.module;
      }
      if (typeof saved.topic === 'string') els.topicInput.value = saved.topic;
      if (typeof saved.tools === 'string') els.toolsInput.value = saved.tools;
      if (typeof saved.projectName === 'string') els.projectNameInput.value = saved.projectName;
    }
  }

  function persistLessonStorage() {
    writeSensitive('lesson', {
      module: els.moduleInput.value,
      topic: els.topicInput.value,
      tools: els.toolsInput.value,
      projectName: els.projectNameInput.value
    });
  }

  function initRosterStorage() {
    const today = getTodayKey();
    const saved = readSensitive('roster', null);
    if (saved && saved.date === today && Array.isArray(saved.names) && saved.names.length > 0) {
      state.roster = saved.names.filter((n) => typeof n === 'string' && n.trim());
      if (state.roster.length > 0) setRosterPanelOpen(true);
    } else {
      state.roster = [];
    }
    renderRoster();
  }

  function persistRosterStorage() {
    writeSensitive('roster', { date: getTodayKey(), names: state.roster });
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
      .map((item) => D.extractFirstNameOnly(item))
      .filter(Boolean);

    if (parts.length === 0) return;

    const existing = new Set(state.roster.map(normalizeNameKey));
    let firstAdded = '';

    parts.forEach((name) => {
      const key = normalizeNameKey(name);
      if (!existing.has(key)) {
        existing.add(key);
        state.roster.push(name);
        if (!firstAdded) firstAdded = name;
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
      resetPreviewVersions('');
      hideBatchSavedBar();
      showPreviewNotice('', false);
      hideSimilarityNotice();
    }
    state.editingHistoryId = null;
    els.studentName.value = name;
    setGender(D.guessGenderFromName(name));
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
      btn.title = isDone ? 'Отчёт уже в пачке' : 'Выбрать ученика';

      if (isDone) {
        btn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7"></path></svg>';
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

  /* -------------------- Draft Autosave & Recovery -------------------- */

  let draftTimer = null;
  function saveDraftDebounced() {
    if (draftTimer) clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      const text = els.reportOutput.value;
      const detail = els.detailInput.value;
      const studentName = els.studentName.value;
      if (!text.trim() && !detail.trim() && !studentName.trim()) {
        writeSensitive('draft', null);
        return;
      }
      writeSensitive('draft', {
        date: getTodayKey(),
        mode: state.mode,
        studentName,
        gender: state.gender,
        detail,
        text
      });
    }, 350);
  }

  function initDraftRecovery() {
    if (state.sharedPc) return;
    const saved = readSensitive('draft', null);
    if (!saved || saved.date !== getTodayKey()) return;
    if (!saved.text && !saved.detail) return;

    if (saved.mode && D.MODE_LABELS[saved.mode]) setMode(saved.mode);
    if (saved.studentName) els.studentName.value = saved.studentName;
    if (saved.gender) setGender(saved.gender);
    if (saved.detail) els.detailInput.value = saved.detail;
    if (saved.text) {
      resetPreviewVersions(saved.text, 'Черновик');
    }
    updateChatHeader();
    els.draftRestoredBar.hidden = false;
  }

  /* -------------------- Form Reset & Undo -------------------- */

  function resetStudentControlsOnly() {
    els.studentName.value = '';
    els.kiberonsInput.value = '';
    els.projectLinkInput.value = '';
    els.detailInput.value = '';
    state.lessonPositiveTags.clear();
    state.lessonNuanceTags.clear();
    state.studentPositiveTags.clear();
    state.studentNuanceTags.clear();
    renderSimpleChips(els.lessonPositiveChips, D.LESSON_POSITIVE_TAGS, state.lessonPositiveTags, false, updateLessonTagsUI);
    renderSimpleChips(els.lessonNuanceChips, D.LESSON_NUANCE_TAGS, state.lessonNuanceTags, true, updateLessonTagsUI);
    updateLessonTagsUI();
    renderStudentCategories();
  }

  function clearFormWithUndo() {
    state.lastClearedSnapshot = {
      studentName: els.studentName.value,
      gender: state.gender,
      kiberons: els.kiberonsInput.value,
      projectLink: els.projectLinkInput.value,
      detail: els.detailInput.value,
      lessonPositive: Array.from(state.lessonPositiveTags),
      lessonNuance: Array.from(state.lessonNuanceTags),
      studentPositive: Array.from(state.studentPositiveTags),
      studentNuance: Array.from(state.studentNuanceTags),
      outputText: els.reportOutput.value
    };

    state.editingHistoryId = null;
    resetStudentControlsOnly();
    resetPreviewVersions('');
    hideBatchSavedBar();
    hideSimilarityNotice();
    showPreviewNotice('', false);
    updateChatHeader();
    renderRoster();
    writeSensitive('draft', null);

    showToast('Данные ученика очищены.', 'Отменить', () => {
      const snap = state.lastClearedSnapshot;
      if (!snap) return;
      els.studentName.value = snap.studentName;
      setGender(snap.gender);
      els.kiberonsInput.value = snap.kiberons;
      els.projectLinkInput.value = snap.projectLink;
      els.detailInput.value = snap.detail;
      state.lessonPositiveTags = new Set(snap.lessonPositive);
      state.lessonNuanceTags = new Set(snap.lessonNuance);
      state.studentPositiveTags = new Set(snap.studentPositive);
      state.studentNuanceTags = new Set(snap.studentNuance);
      renderSimpleChips(els.lessonPositiveChips, D.LESSON_POSITIVE_TAGS, state.lessonPositiveTags, false, updateLessonTagsUI);
      renderSimpleChips(els.lessonNuanceChips, D.LESSON_NUANCE_TAGS, state.lessonNuanceTags, true, updateLessonTagsUI);
      updateLessonTagsUI();
      renderStudentCategories();
      if (snap.outputText) resetPreviewVersions(snap.outputText, 'Восстановлено');
      updateChatHeader();
      renderRoster();
      state.lastClearedSnapshot = null;
    });
  }

  function moveToNextStudent() {
    const prevKey = normalizeNameKey(els.studentName.value);
    state.editingHistoryId = null;
    resetStudentControlsOnly();
    resetPreviewVersions('');
    hideBatchSavedBar();
    hideSimilarityNotice();
    showPreviewNotice('', false);
    hideFormError();
    writeSensitive('draft', null);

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
    els.groupModuleMirror.value = '';
    els.topicInput.value = '';
    els.toolsInput.value = '';
    els.projectNameInput.value = '';
    persistLessonStorage();
    els.moduleInput.focus();
  }

  /* -------------------- Preview, Versions, Selection -------------------- */

  function updateChatHeader() {
    if (state.mode === 'group') {
      els.chatAvatar.textContent = 'Г';
      els.chatTitle.textContent = 'Чат группы';
      return;
    }

    const raw = D.extractFirstNameOnly(els.studentName.value);
    const displayName = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : '';
    els.chatAvatar.textContent = displayName ? displayName.charAt(0) : 'У';
    els.chatTitle.textContent = displayName ? `Родитель · ${displayName}` : 'Родитель · Ученик';
  }

  function resizeOutput() {
    const el = els.reportOutput;
    const canvas = el.closest('.chat-canvas');
    const prevScrollTop = canvas ? canvas.scrollTop : 0;
    el.style.height = 'auto';
    el.style.height = `${Math.max(136, el.scrollHeight)}px`;
    if (canvas) {
      canvas.scrollTop = prevScrollTop;
    }
  }

  function updateOutputState() {
    const trimmed = els.reportOutput.value.trim();
    const len = trimmed.length;
    els.charCounter.textContent = `${len} симв.`;
    els.messageBubble.classList.toggle('is-empty', len === 0);
    els.copyBtn.disabled = len === 0 || state.isGenerating;
    els.saveHistoryBtn.disabled = len === 0 || state.isGenerating;
    els.editMenuBtn.disabled = len === 0 || state.isGenerating;
    els.regenerateBtn.disabled = len === 0 || state.isGenerating;
    els.manualEditBadge.hidden = !state.hasManualEdits || len === 0;
    resizeOutput();
  }

  function resetPreviewVersions(initialText, label) {
    els.reportOutput.value = initialText || '';
    state.hasManualEdits = false;
    state.activeSelection = null;
    els.selectionEditBar.hidden = true;
    if (initialText && initialText.trim()) {
      state.versions = [{ text: initialText, label: label || 'Исходный', time: getCurrentTime(), isManual: false }];
      state.versionIndex = 0;
    } else {
      state.versions = [];
      state.versionIndex = -1;
    }
    updateVersionControls();
    updateOutputState();
    const canvas = els.reportOutput.closest('.chat-canvas');
    if (canvas) {
      canvas.scrollTop = 0;
    }
  }

  function pushVersion(text, label, isManual) {
    if (typeof text !== 'string') return;
    const current = state.versionIndex >= 0 ? state.versions[state.versionIndex] : null;
    if (current && current.text === text) return;

    if (state.versionIndex < state.versions.length - 1) {
      state.versions = state.versions.slice(0, state.versionIndex + 1);
    }
    state.versions.push({
      text,
      label: label || `Версия ${state.versions.length + 1}`,
      time: getCurrentTime(),
      isManual: Boolean(isManual)
    });
    if (state.versions.length > 20) {
      state.versions.shift();
    }
    state.versionIndex = state.versions.length - 1;
    updateVersionControls();
  }

  function applyVersionIndex(idx) {
    if (idx < 0 || idx >= state.versions.length) return;
    state.versionIndex = idx;
    const entry = state.versions[idx];
    els.reportOutput.value = entry.text;
    state.hasManualEdits = Boolean(entry.isManual);
    els.selectionEditBar.hidden = true;
    updateVersionControls();
    updateOutputState();
    saveDraftDebounced();
  }

  function updateVersionControls() {
    const count = state.versions.length;
    els.undoBtn.disabled = state.versionIndex <= 0;
    els.redoBtn.disabled = state.versionIndex < 0 || state.versionIndex >= count - 1;
    els.versionsBtn.hidden = count < 2;
    if (count >= 2) {
      els.versionsBtn.textContent = `v${state.versionIndex + 1}/${count}`;
    }
    renderVersionsPopover();
  }

  function renderVersionsPopover() {
    els.versionsPopover.innerHTML = '';
    if (state.versions.length < 2) return;

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'menu-item-btn';
    resetBtn.innerHTML = '<span>Вернуть исходный текст</span><span class="menu-item-meta">v1</span>';
    resetBtn.addEventListener('click', () => {
      applyVersionIndex(0);
      closeVersionsPopover();
    });
    els.versionsPopover.appendChild(resetBtn);

    state.versions.forEach((v, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'menu-item-btn';
      const activeMark = idx === state.versionIndex ? ' · текущая' : '';
      btn.innerHTML = `<span>${v.label}${activeMark}</span><span class="menu-item-meta">v${idx + 1} ${v.time}</span>`;
      btn.addEventListener('click', () => {
        applyVersionIndex(idx);
        closeVersionsPopover();
      });
      els.versionsPopover.appendChild(btn);
    });
  }

  function handleSelectionChange() {
    if (state.aiMode === 'manual' || state.isGenerating) {
      els.selectionEditBar.hidden = true;
      return;
    }
    const el = els.reportOutput;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (typeof start !== 'number' || typeof end !== 'number' || end - start < 3) {
      return;
    }
    const selected = el.value.slice(start, end);
    if (!selected.trim()) return;

    state.activeSelection = { start, end, text: selected };
    els.selectionInfo.textContent = `Выделен фрагмент (${selected.trim().length} симв.)`;
    els.selectionEditBar.hidden = false;
  }

  function showFormError(msg) {
    els.formError.textContent = msg;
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

  function showSimilarityNotice(match) {
    if (!match) {
      hideSimilarityNotice();
      return;
    }
    els.similarityNotice.textContent = `Текст получился похожим на недавний отчёт (${match.studentName}) - при желании нажмите «Пересобрать иначе».`;
    els.similarityNotice.hidden = false;
  }

  function hideSimilarityNotice() {
    els.similarityNotice.hidden = true;
    els.similarityNotice.textContent = '';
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

  function setLoading(loading, captionText) {
    state.isGenerating = loading;
    els.generateBtn.disabled = loading;
    els.stopGenerateBtn.hidden = !loading;
    els.generateBtn.querySelector('.btn-label').textContent = loading
      ? captionText || 'Собираем...'
      : state.aiMode === 'manual'
      ? 'Перенести в предпросмотр'
      : 'Собрать отчёт';

    const captionEl = els.loadingState.querySelector('.loading-caption');
    if (captionEl) captionEl.textContent = captionText || 'Собираем живое сообщение...';

    els.loadingState.hidden = !loading;
    els.reportOutput.hidden = loading;
    if (loading) els.selectionEditBar.hidden = true;
    updateOutputState();
  }

  /* -------------------- API Payload & Generation -------------------- */

  function buildPayload(action, extra) {
    const isStudent = state.mode === 'student';
    const isGroup = state.mode === 'group';
    const currentText = els.reportOutput.value.trim();

    const positiveTags = isStudent
      ? Array.from(state.studentPositiveTags)
      : Array.from(state.lessonPositiveTags);
    const nuanceTags = isStudent
      ? Array.from(state.studentNuanceTags)
      : Array.from(state.lessonNuanceTags);

    const payload = {
      action,
      mode: state.mode,
      studentName: D.extractFirstNameOnly(els.studentName.value),
      gender: state.gender,
      tutorGender: state.tutorGender,
      module: isStudent ? '' : isGroup ? els.groupModuleMirror.value.trim() : els.moduleInput.value.trim(),
      topic: isStudent ? '' : els.topicInput.value.trim(),
      tools: isStudent || isGroup ? '' : els.toolsInput.value.trim(),
      projectName: state.mode === 'module' ? els.projectNameInput.value.trim() : '',
      groupOccasion: isGroup ? state.groupOccasion : 'custom',
      positiveTags,
      nuanceTags,
      groupTags: Array.from(state.groupTags),
      kiberons: isStudent ? '' : els.kiberonsInput.value.trim(),
      projectLink: els.projectLinkInput.value.trim(),
      detail: els.detailInput.value.trim(),
      length: state.length,
      tone: state.tone,
      emojiMode: state.emojiMode,
      greeting: state.greeting,
      customGreeting: state.customGreeting,
      useStyleProfile: state.styleEnabled && Boolean(state.styleProfile),
      styleProfile: state.styleProfile,
      recentPatterns: D.extractRecentPatterns(loadTodayHistory())
    };

    if (action === 'regenerate' && currentText) {
      payload.previousText = currentText;
    }
    if (action === 'edit') {
      payload.draftText = currentText;
      payload.editAction = (extra && extra.editAction) || 'improve';
    }
    if (action === 'edit_selection' && extra) {
      payload.editAction = extra.editAction || 'improve';
      payload.selectionBefore = extra.before;
      payload.selectionText = extra.selected;
      payload.selectionAfter = extra.after;
    }

    return payload;
  }

  function validateForGenerate(payload) {
    hideFormError();

    if (payload.mode !== 'group' && !payload.studentName) {
      els.studentName.classList.add('is-invalid');
      showFormError('Укажите имя ученика, чтобы сообщение было персональным.');
      els.studentName.focus();
      return false;
    }

    if (payload.mode === 'student') {
      if (payload.positiveTags.length === 0 && payload.nuanceTags.length === 0 && !payload.detail) {
        showFormError('Добавьте наблюдение о ребёнке или выберите пару характеристик.');
        els.detailInput.focus();
        return false;
      }
      return true;
    }

    if (payload.mode === 'group') {
      if (payload.groupOccasion === 'custom' && !payload.module && !payload.detail && payload.groupTags.length === 0) {
        showFormError('Выберите повод или напишите детали сообщения для общего чата.');
        els.detailInput.focus();
        return false;
      }
      return true;
    }

    if (!payload.module && !payload.topic && !payload.detail && !payload.projectName) {
      els.moduleInput.classList.add('is-invalid');
      els.topicInput.classList.add('is-invalid');
      showFormError('Укажите модуль, тему занятия или добавьте свои наблюдения.');
      els.moduleInput.focus();
      return false;
    }

    return true;
  }

  function composeManualReport() {
    hideFormError();
    const payload = buildPayload('generate');

    if (payload.mode !== 'group' && !payload.studentName) {
      els.studentName.classList.add('is-invalid');
      showFormError('Укажите имя ученика для удобной сборки пачки.');
      els.studentName.focus();
      return;
    }

    const parts = [];
    if (payload.detail) {
      parts.push(payload.detail);
    } else {
      const tags =
        payload.mode === 'group'
          ? payload.groupTags
          : payload.positiveTags.concat(payload.nuanceTags);
      if (tags.length > 0) parts.push(`${tags.join(', ')}.`);
    }
    if (payload.kiberons && payload.mode !== 'student') {
      parts.push(`Кибероны: ${payload.kiberons}.`);
    }
    if (payload.projectLink) {
      parts.push(`Ссылка на проект: ${payload.projectLink}`);
    }

    const text = D.sanitizeReportText(parts.join('\n\n'), 'moderate');
    if (!text) {
      showPreviewNotice('Режим без ИИ - напишите текст в поле «Текст отзыва (вручную)» или прямо в пузыре.', false);
      els.reportOutput.focus();
      return;
    }

    persistLessonStorage();
    if (state.versions.length === 0) {
      resetPreviewVersions(text, 'Вручную');
    } else {
      els.reportOutput.value = text;
      pushVersion(text, 'Вручную', true);
      updateOutputState();
    }
    els.chatTime.textContent = getCurrentTime();
    showPreviewNotice('', false);
    hideBatchSavedBar();
    saveDraftDebounced();
  }

  async function callGenerateApi(payload) {
    if (state.abortController) {
      state.abortController.abort();
    }
    state.abortController = new AbortController();

    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: state.abortController.signal
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    if (!data || typeof data.text !== 'string' || !data.text.trim()) {
      throw new Error('Пустой ответ сервера');
    }
    return data;
  }

  async function runGeneration(action, extra) {
    if (state.isGenerating) return;

    if (state.aiMode === 'manual') {
      if (action === 'generate') {
        composeManualReport();
        trackMetric('report_generated', { mode: state.mode, manual: true });
      }
      return;
    }

    const payload = buildPayload(action, extra);
    if (action === 'generate' && !validateForGenerate(payload)) return;

    // Protect manual edits before overwriting
    const existingText = els.reportOutput.value.trim();
    if (existingText && state.hasManualEdits) {
      pushVersion(els.reportOutput.value, 'Ручные правки', true);
    }

    persistLessonStorage();
    showPreviewNotice('', false);
    hideSimilarityNotice();
    hideBatchSavedBar();

    const editLabelObj = extra && extra.editAction ? D.EDIT_ACTIONS.find((a) => a.id === extra.editAction) : null;
    const caption =
      action === 'edit_selection'
        ? 'Правим выделенный фрагмент...'
        : action === 'edit' && editLabelObj
        ? `${editLabelObj.label}...`
        : action === 'regenerate'
        ? 'Пересобираем свежий вариант...'
        : 'Собираем живое сообщение...';

    setLoading(true, caption);

    try {
      const data = await callGenerateApi(payload);
      const sanitized = D.sanitizeReportText(data.text, payload.emojiMode);

      if (action === 'edit_selection' && extra) {
        const fullBefore = els.reportOutput.value;
        const replaced =
          fullBefore.slice(0, extra.start) + sanitized + fullBefore.slice(extra.end);
        const finalText = D.sanitizeReportText(replaced, payload.emojiMode);
        els.reportOutput.value = finalText;
        state.hasManualEdits = false;
        pushVersion(finalText, `Фрагмент: ${editLabelObj ? editLabelObj.short : 'Правка'}`, false);
      } else {
        els.reportOutput.value = sanitized;
        state.hasManualEdits = false;
        const verLabel =
          action === 'edit' && editLabelObj
            ? editLabelObj.short
            : action === 'regenerate'
            ? 'Пересобрано'
            : 'Собрано ИИ';
        if (state.versions.length === 0) {
          resetPreviewVersions(sanitized, verLabel);
        } else {
          pushVersion(sanitized, verLabel, false);
        }
      }

      els.chatTime.textContent = getCurrentTime();
      saveDraftDebounced();

      if (action === 'generate') {
        trackMetric('report_generated', {
          mode: payload.mode,
          length: payload.length,
          tone: payload.tone,
          emoji: payload.emojiMode,
          provider: data.provider || 'unknown',
          fallback: Boolean(data.isFallback),
          manual: false
        });
      } else if (action === 'regenerate') {
        trackMetric('report_regenerated', {
          mode: payload.mode,
          length: payload.length,
          tone: payload.tone,
          fallback: Boolean(data.isFallback)
        });
      } else if (action === 'edit' || action === 'edit_selection') {
        trackMetric('report_edited_ai', {
          mode: payload.mode,
          editAction: payload.editAction,
          scope: action === 'edit_selection' ? 'selection' : 'full',
          fallback: Boolean(data.isFallback)
        });
      }

      if (data.isFallback) {
        const msg =
          data.fallbackReason === 'no_keys'
            ? 'Локальный черновик - добавьте API-ключи в переменные окружения Vercel для генерации через ИИ.'
            : 'Провайдеры ИИ временно не ответили - собран локальный черновик, можно повторить попытку или поправить вручную.';
        showPreviewNotice(msg, false);
      } else if (
        action === 'generate' &&
        payload.length === 'detailed' &&
        sanitized.length < 700 &&
        payload.detail.length < 40 &&
        payload.positiveTags.length + payload.nuanceTags.length + payload.groupTags.length <= 2
      ) {
        showPreviewNotice(
          'Подсказка: для более развёрнутого подробного сообщения добавьте в «Ваши наблюдения» пару живых деталей - что увлекает ребёнка, как он работает с задачами или общается с ребятами.',
          false
        );
      } else {
        showPreviewNotice('', false);
      }

      const simMatch = D.findHighSimilarityMatch(els.reportOutput.value, loadTodayHistory(), state.editingHistoryId);
      showSimilarityNotice(simMatch);
    } catch (err) {
      if (err && err.name === 'AbortError') {
        showToast('Генерация остановлена.');
      } else {
        showPreviewNotice('Не удалось связаться с сервером генерации. Проверьте сеть и попробуйте ещё раз.', true);
      }
    } finally {
      state.abortController = null;
      setLoading(false);
      if (window.innerWidth < 960) {
        els.previewSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  function runEditAction(editActionId) {
    if (!els.reportOutput.value.trim()) return;
    runGeneration('edit', { editAction: editActionId });
  }

  function runSelectionEdit(editActionId) {
    const sel = state.activeSelection;
    if (!sel || !sel.text.trim()) return;
    const full = els.reportOutput.value;
    const before = full.slice(Math.max(0, sel.start - 500), sel.start);
    const after = full.slice(sel.end, Math.min(full.length, sel.end + 500));
    els.selectionEditBar.hidden = true;
    runGeneration('edit_selection', {
      editAction: editActionId,
      start: sel.start,
      end: sel.end,
      before,
      selected: sel.text,
      after
    });
  }

  /* -------------------- Batch & History Management -------------------- */

  function loadTodayHistory() {
    const today = getTodayKey();
    const all = readSensitive('history', []);
    if (!Array.isArray(all)) return [];
    const todayItems = all
      .filter((item) => item && item.date === today)
      .map((item) => ({
        ...item,
        selectedForBatch:
          typeof item.selectedForBatch === 'boolean' ? item.selectedForBatch : item.mode !== 'group',
        sent: Boolean(item.sent)
      }));
    if (todayItems.length !== all.length) {
      writeSensitive('history', todayItems);
    }
    return todayItems;
  }

  function saveTodayHistory(items) {
    writeSensitive('history', items);
    renderHistory(items);
    renderRoster(items);
  }

  function addCurrentToHistory() {
    const sanitizeEmoji = state.aiMode === 'manual' ? 'moderate' : state.emojiMode;
    const cleaned = D.sanitizeReportText(els.reportOutput.value, sanitizeEmoji);
    if (!cleaned) return null;

    if (els.reportOutput.value !== cleaned) {
      els.reportOutput.value = cleaned;
      updateOutputState();
    }

    const today = getTodayKey();
    const items = loadTodayHistory();
    const firstName = D.extractFirstNameOnly(els.studentName.value);
    const labelName =
      state.mode === 'group'
        ? 'Общий чат'
        : firstName
        ? firstName.charAt(0).toUpperCase() + firstName.slice(1)
        : 'Ученик';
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
        writeSensitive('draft', null);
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
      sent: false,
      text: cleaned
    };

    state.editingHistoryId = entry.id;
    items.unshift(entry);
    saveTodayHistory(items);
    writeSensitive('draft', null);
    return { labelName, count: items.length, isUpdated: false };
  }

  function formatBatchForManager(items) {
    const selected = items.filter((item) => item.selectedForBatch).slice().reverse();
    if (selected.length === 0) return '';

    const modules = Array.from(
      new Set(selected.map((item) => (item.module || '').trim()).filter(Boolean))
    );
    const dateStr = formatDisplayDate(getTodayKey());
    const headerParts = [`Отчёты за ${dateStr}`];
    if (modules.length > 0) headerParts.push(modules.join(', '));
    const header = `${headerParts.join(' - ')} (${selected.length} шт.)`;

    const blocks = selected.map((item, idx) => {
      const modeLabel = D.MODE_LABELS[item.mode] || 'По уроку';
      const title = `${idx + 1}. ${item.studentName || 'Ученик'} (${modeLabel})`;
      const safeBody = String(item.text || '').replace(/[\u2014\u2013\u2015]/g, '-').trim();
      return `${title}\n${safeBody}`;
    });

    return `${header}\n\n${blocks.join('\n\n---\n\n')}`;
  }

  function updateBatchControls(list) {
    const total = list.length;
    const selectedCount = list.filter((i) => i.selectedForBatch).length;
    const sentCount = list.filter((i) => i.sent).length;

    els.batchSearchBar.hidden = total < 2;
    els.batchToolbar.hidden = total === 0;
    els.batchSelectedInfo.textContent = `Подготовлено: ${total} · Выбрано: ${selectedCount} · Отправлено: ${sentCount}`;
    els.batchToggleAllBtn.textContent = selectedCount === total ? 'Снять все' : 'Выбрать все';

    els.copyBatchBtn.disabled = selectedCount === 0;
    els.downloadBatchBtn.disabled = selectedCount === 0;
    els.copyBatchBtnLabel.textContent =
      selectedCount > 0 ? `Скопировать пачку (${selectedCount})` : 'Скопировать пачку для менеджера';
  }

  function renderHistory(items) {
    const list = Array.isArray(items) ? items : loadTodayHistory();
    els.historyCountBadge.textContent = String(list.length);
    els.historyDateLabel.textContent = getTodayKey();
    els.clearShiftBtn.disabled = list.length === 0;
    if (list.length === 0) resetClearShiftState();

    updateBatchControls(list);
    els.historyList.innerHTML = '';

    const query = state.batchSearch.trim().toLowerCase();
    const visible = query
      ? list.filter((item) => String(item.studentName || '').toLowerCase().includes(query))
      : list;

    if (visible.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'drawer-empty';
      empty.textContent = query
        ? 'По этому имени записей не найдено.'
        : 'Пачка за сегодня пока пуста. Нажимайте «В пачку» после каждого ребёнка, чтобы затем передать все отзывы менеджеру.';
      els.historyList.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    visible.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'history-item';
      if (!item.selectedForBatch) card.classList.add('is-unchecked');
      if (item.sent) card.classList.add('is-sent');

      const head = document.createElement('div');
      head.className = 'history-item-head';

      const meta = document.createElement('div');
      meta.className = 'history-item-meta';

      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = item.selectedForBatch ? 'batch-checkbox is-checked' : 'batch-checkbox';
      if (item.selectedForBatch) {
        checkBtn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7"></path></svg>';
      }
      checkBtn.setAttribute('role', 'checkbox');
      checkBtn.setAttribute('aria-checked', String(Boolean(item.selectedForBatch)));
      checkBtn.setAttribute('aria-label', `Включить ${item.studentName || 'отчёт'} в пачку`);
      checkBtn.addEventListener('click', () => {
        const next = loadTodayHistory().map((entry) =>
          entry.id === item.id ? { ...entry, selectedForBatch: !entry.selectedForBatch } : entry
        );
        saveTodayHistory(next);
      });

      const nameEl = document.createElement('span');
      nameEl.className = 'history-item-name';
      nameEl.textContent = item.studentName || 'Общий чат';

      const modeEl = document.createElement('span');
      modeEl.className = 'history-mode-tag';
      modeEl.textContent = D.MODE_LABELS[item.mode] || 'По уроку';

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
          setTimeout(() => { copyAction.textContent = 'Скопировать'; }, 1600);
        } catch (_) {
          // ignore
        }
      });

      const openAction = document.createElement('button');
      openAction.type = 'button';
      openAction.className = 'history-btn';
      openAction.textContent = 'Открыть';
      openAction.addEventListener('click', () => {
        state.editingHistoryId = item.id;
        if (item.mode && D.MODE_LABELS[item.mode]) setMode(item.mode);
        if (item.mode !== 'group' && item.studentName && item.studentName !== 'Ученик') {
          els.studentName.value = item.studentName;
        }
        if (item.gender === 'male' || item.gender === 'female') setGender(item.gender);
        updateChatHeader();
        renderRoster();
        resetPreviewVersions(item.text, 'Из пачки');
        els.chatTime.textContent = item.time || getCurrentTime();
        showPreviewNotice('', false);
        hideSimilarityNotice();
        hideBatchSavedBar();
        closeDrawer();
      });

      const sentBtn = document.createElement('button');
      sentBtn.type = 'button';
      sentBtn.className = item.sent ? 'history-btn history-btn-sent is-active' : 'history-btn history-btn-sent';
      sentBtn.textContent = item.sent ? 'Отправлено ✓' : 'Отметить отправленным';
      sentBtn.addEventListener('click', () => {
        const next = loadTodayHistory().map((entry) =>
          entry.id === item.id ? { ...entry, sent: !entry.sent } : entry
        );
        saveTodayHistory(next);
      });

      const deleteAction = document.createElement('button');
      deleteAction.type = 'button';
      deleteAction.className = 'history-btn history-btn-delete';
      deleteAction.setAttribute('aria-label', 'Удалить запись');
      deleteAction.title = 'Удалить';
      deleteAction.innerHTML =
        '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M19 6l-1 14H6L5 6"></path></svg>';
      deleteAction.addEventListener('click', () => {
        state.lastDeletedEntry = { ...item };
        if (state.editingHistoryId === item.id) state.editingHistoryId = null;
        const next = loadTodayHistory().filter((entry) => entry.id !== item.id);
        saveTodayHistory(next);
        showToast(`Запись «${item.studentName}» удалена.`, 'Отменить', () => {
          if (!state.lastDeletedEntry) return;
          const restored = [state.lastDeletedEntry].concat(loadTodayHistory());
          state.lastDeletedEntry = null;
          saveTodayHistory(restored);
        });
      });

      actions.appendChild(copyAction);
      actions.appendChild(openAction);
      actions.appendChild(sentBtn);
      actions.appendChild(deleteAction);

      card.appendChild(head);
      card.appendChild(preview);
      card.appendChild(actions);
      fragment.appendChild(card);
    });

    els.historyList.appendChild(fragment);
  }

  /* -------------------- «Мой стиль» (Personal Style Profile) -------------------- */

  function initStyleProfile() {
    const saved = readPref('styleProfile', null);
    if (saved && typeof saved === 'object' && saved.profile) {
      state.styleProfile = saved.profile;
      state.styleEnabled = Boolean(saved.enabled);
    } else {
      state.styleProfile = null;
      state.styleEnabled = false;
    }
    updateStyleIndicators();
    renderStyleProfileForm();
  }

  function persistStyleProfile() {
    if (!state.styleProfile) {
      try {
        localStorage.removeItem(STORAGE_KEYS.styleProfile);
      } catch (_) {
        // ignore
      }
    } else {
      writePref('styleProfile', {
        enabled: state.styleEnabled,
        profile: state.styleProfile
      });
    }
    updateStyleIndicators();
  }

  function updateStyleIndicators() {
    const hasProfile = Boolean(state.styleProfile);
    els.styleEnabledToggle.checked = state.styleEnabled && hasProfile;
    els.styleEnabledToggle.disabled = !hasProfile;
    els.styleActiveDot.hidden = !(state.styleEnabled && hasProfile);
    els.styleProfileSection.hidden = !hasProfile;
    els.saveStyleProfileBtn.disabled = !hasProfile;
    els.exportStyleBtn.disabled = !hasProfile;
    els.resetStyleBtn.disabled = !hasProfile;
  }

  function renderStyleProfileForm() {
    els.styleProfileForm.innerHTML = '';
    if (!state.styleProfile) return;

    const fieldsToShow = state.styleShowAllFields
      ? D.STYLE_PROFILE_FIELDS
      : D.STYLE_PROFILE_FIELDS.slice(0, 5);

    fieldsToShow.forEach((f) => {
      const wrap = document.createElement('div');
      wrap.className = f.multiline ? 'field style-field-full' : 'field';

      const lbl = document.createElement('label');
      lbl.className = 'field-label';
      lbl.textContent = f.label;
      lbl.setAttribute('for', `styleField_${f.key}`);

      const input = f.multiline ? document.createElement('textarea') : document.createElement('input');
      input.id = `styleField_${f.key}`;
      input.className = f.multiline ? 'text-input text-area-input' : 'text-input';
      if (f.multiline) input.rows = 2;
      input.value = state.styleProfile[f.key] || '';
      input.addEventListener('input', () => {
        if (!state.styleProfile) return;
        state.styleProfile[f.key] = input.value;
      });

      wrap.appendChild(lbl);
      wrap.appendChild(input);
      els.styleProfileForm.appendChild(wrap);
    });

    els.toggleStyleDetailsBtn.textContent = state.styleShowAllFields
      ? 'Скрыть подробные поля'
      : `Показать все поля (${D.STYLE_PROFILE_FIELDS.length})`;
  }

  async function handleAnalyzeStyle() {
    const raw = els.styleSamplesInput.value.trim();
    if (raw.length < 30) {
      els.styleAnalyzeStatus.textContent = 'Вставьте хотя бы 1-2 полноценных сообщения (от 30 символов).';
      return;
    }

    els.analyzeStyleBtn.disabled = true;
    els.analyzeStyleBtn.textContent = 'Анализируем стиль...';
    els.styleAnalyzeStatus.textContent = 'Определяем манеру речи...';

    try {
      const response = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'analyze_style',
          styleSamples: raw
        })
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!data || !data.profile) throw new Error('Пустой профиль');

      state.styleProfile = data.profile;
      state.styleEnabled = true;
      // Do not keep raw examples after analysis (privacy requirement)
      els.styleSamplesInput.value = '';
      persistStyleProfile();
      renderStyleProfileForm();

      els.styleAnalyzeStatus.textContent = data.isFallback
        ? 'Профиль собран локально (для более точного анализа добавьте API-ключи на Vercel). Исходные примеры очищены.'
        : 'Профиль стиля создан и включён. Исходные примеры очищены для приватности.';
      trackMetric('style_analyzed', { fallback: Boolean(data.isFallback) });
    } catch (_) {
      els.styleAnalyzeStatus.textContent = 'Не удалось выполнить анализ - попробуйте ещё раз.';
    } finally {
      els.analyzeStyleBtn.disabled = false;
      els.analyzeStyleBtn.textContent = 'Переанализировать стиль';
    }
  }

  async function handlePreviewStyle() {
    if (!state.styleProfile) return;
    els.previewStyleBtn.disabled = true;
    els.stylePreviewOutput.textContent = 'Генерируем короткий пример в вашем стиле...';

    try {
      const response = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate',
          mode: 'student',
          studentName: 'Саша',
          gender: 'male',
          tutorGender: state.tutorGender,
          positiveTags: ['Придумывает свои идеи', 'Хорошо ладит с ребятами'],
          nuanceTags: ['Иногда отвлекается'],
          detail: 'Сам придумал добавить магазин в игру, помог соседу разобраться с заданием.',
          length: 'short',
          tone: 'my_style',
          emojiMode: 'my_style',
          greeting: 'auto',
          useStyleProfile: true,
          styleProfile: state.styleProfile
        })
      });
      if (!response.ok) throw new Error('HTTP error');
      const data = await response.json();
      els.stylePreviewOutput.textContent = data.text || 'Не удалось получить пример.';
    } catch (_) {
      els.stylePreviewOutput.textContent = 'Не удалось загрузить предпросмотр.';
    } finally {
      els.previewStyleBtn.disabled = false;
    }
  }

  function handleExportStyle() {
    if (!state.styleProfile) return;
    const payload = {
      version: 1,
      type: 'kiberbaza-tutor-style-profile',
      profile: state.styleProfile
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kiberbaza-my-style.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handleImportStyleFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const prof = parsed && parsed.profile ? parsed.profile : parsed;
        if (!prof || typeof prof !== 'object' || (!prof.summary && !prof.formality)) {
          throw new Error('Invalid format');
        }
        state.styleProfile = prof;
        state.styleEnabled = true;
        persistStyleProfile();
        renderStyleProfileForm();
        els.styleAnalyzeStatus.textContent = 'Профиль стиля импортирован и включён.';
      } catch (_) {
        els.styleAnalyzeStatus.textContent = 'Неверный формат файла профиля JSON.';
      } finally {
        els.importStyleFile.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  /* -------------------- Modals, Popovers & Drawers -------------------- */

  function closeAllTooltips() {
    els.tipTriggers.forEach((btn) => {
      btn.setAttribute('aria-expanded', 'false');
      const popover = btn.nextElementSibling;
      if (popover) popover.hidden = true;
    });
  }

  function closeEditMenu() {
    els.editMenuPopover.hidden = true;
    els.editMenuBtn.setAttribute('aria-expanded', 'false');
  }

  function closeVersionsPopover() {
    els.versionsPopover.hidden = true;
    els.versionsBtn.setAttribute('aria-expanded', 'false');
  }

  function openDrawer() {
    closeAllTooltips();
    closeEditMenu();
    closeVersionsPopover();
    closeGuide();
    closeStyleModal();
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

  function openStyleModal() {
    closeAllTooltips();
    closeEditMenu();
    closeVersionsPopover();
    closeDrawer();
    closeGuide();
    els.styleBackdrop.hidden = false;
    els.styleModal.hidden = false;
    els.styleOpenBtn.setAttribute('aria-expanded', 'true');
    els.styleCloseBtn.focus();
  }

  function closeStyleModal() {
    els.styleBackdrop.hidden = true;
    els.styleModal.hidden = true;
    els.styleOpenBtn.setAttribute('aria-expanded', 'false');
    resetStyleDeleteState();
  }

  function openGuide() {
    closeAllTooltips();
    closeEditMenu();
    closeVersionsPopover();
    closeDrawer();
    closeStyleModal();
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

  function resetClearShiftState() {
    state.clearArmed = false;
    if (state.clearTimer) clearTimeout(state.clearTimer);
    els.clearShiftBtn.classList.remove('is-armed');
    els.clearShiftBtn.textContent = 'Очистить смену';
  }

  function resetStyleDeleteState() {
    state.styleDeleteArmed = false;
    if (state.styleDeleteTimer) clearTimeout(state.styleDeleteTimer);
    els.resetStyleBtn.classList.remove('is-armed');
    els.resetStyleBtn.textContent = 'Удалить профиль';
  }

  function resetWipeAllState() {
    state.wipeArmed = false;
    if (state.wipeTimer) clearTimeout(state.wipeTimer);
    els.wipeAllDataBtn.textContent = 'Очистить все локальные данные';
  }

  function initQuickStartBanner() {
    const dismissed = Boolean(readPref('guideDismissed', false));
    els.quickStartBanner.hidden = dismissed;
  }

  /* -------------------- Event Binding -------------------- */

  function bindEvents() {
    els.modeButtons.forEach((btn) => btn.addEventListener('click', () => setMode(btn.dataset.mode)));
    els.genderButtons.forEach((btn) => btn.addEventListener('click', () => setGender(btn.dataset.gender)));
    els.aiModeButtons.forEach((btn) => btn.addEventListener('click', () => setAiMode(btn.dataset.aiMode, true)));
    els.lengthButtons.forEach((btn) => btn.addEventListener('click', () => setLength(btn.dataset.length, true)));
    els.toneButtons.forEach((btn) => btn.addEventListener('click', () => setTone(btn.dataset.tone, true)));
    els.emojiButtons.forEach((btn) => btn.addEventListener('click', () => setEmojiMode(btn.dataset.emoji, true)));
    els.tutorGenderButtons.forEach((btn) => btn.addEventListener('click', () => setTutorGender(btn.dataset.tutorGender, true)));

    els.greetingSelect.addEventListener('change', () => {
      state.greeting = els.greetingSelect.value;
      els.customGreetingField.hidden = state.greeting !== 'custom';
      persistSettings();
    });

    els.customGreetingInput.addEventListener('input', () => {
      state.customGreeting = els.customGreetingInput.value;
      persistSettings();
    });

    els.groupOccasionSelect.addEventListener('change', () => {
      state.groupOccasion = els.groupOccasionSelect.value;
    });

    els.groupModuleMirror.addEventListener('input', () => {
      els.moduleInput.value = els.groupModuleMirror.value;
      persistLessonStorage();
    });

    els.studentName.addEventListener('input', () => {
      els.studentName.classList.remove('is-invalid');
      state.editingHistoryId = null;
      updateChatHeader();
      renderRoster();
      saveDraftDebounced();
    });

    [els.moduleInput, els.topicInput, els.toolsInput, els.projectNameInput].forEach((input) => {
      input.addEventListener('input', () => {
        input.classList.remove('is-invalid');
        if (input === els.moduleInput) els.groupModuleMirror.value = els.moduleInput.value;
        persistLessonStorage();
      });
    });

    els.detailInput.addEventListener('input', saveDraftDebounced);

    els.toggleExamplesBtn.addEventListener('click', () => {
      const next = els.obsExamplesWrap.hidden;
      els.obsExamplesWrap.hidden = !next;
      els.toggleExamplesBtn.setAttribute('aria-expanded', String(next));
    });

    els.toggleAllCategoriesBtn.addEventListener('click', () => {
      state.allCategoriesShown = !state.allCategoriesShown;
      if (!state.allCategoriesShown) {
        state.openCategories = new Set(D.STUDENT_CATEGORIES.filter((c) => c.defaultOpen).map((c) => c.id));
      }
      renderStudentCategories();
    });

    els.clearStudentTagsBtn.addEventListener('click', () => {
      state.studentPositiveTags.clear();
      state.studentNuanceTags.clear();
      renderStudentCategories();
    });

    els.clearLessonTagsBtn.addEventListener('click', () => {
      state.lessonPositiveTags.clear();
      state.lessonNuanceTags.clear();
      renderSimpleChips(els.lessonPositiveChips, D.LESSON_POSITIVE_TAGS, state.lessonPositiveTags, false, updateLessonTagsUI);
      renderSimpleChips(els.lessonNuanceChips, D.LESSON_NUANCE_TAGS, state.lessonNuanceTags, true, updateLessonTagsUI);
      updateLessonTagsUI();
    });

    els.addCustomStudentTagBtn.addEventListener('click', addCustomStudentTag);
    els.customStudentTagInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addCustomStudentTag();
      }
    });

    els.toggleRosterBtn.addEventListener('click', () => {
      const next = els.rosterPanel.hidden;
      setRosterPanelOpen(next);
      if (next) els.rosterInput.focus();
    });
    els.rosterAddBtn.addEventListener('click', () => addNamesToRoster(els.rosterInput.value));
    els.rosterInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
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
    els.clearFormBtn.addEventListener('click', clearFormWithUndo);
    els.quickOpenBatchBtn.addEventListener('click', openDrawer);
    els.resetTopicBtn.addEventListener('click', clearTopicFields);

    els.advancedSettingsBtn.addEventListener('click', () => {
      const next = els.advancedSettingsPanel.hidden;
      els.advancedSettingsPanel.hidden = !next;
      els.advancedSettingsBtn.setAttribute('aria-expanded', String(next));
    });

    els.sharedPcToggle.addEventListener('change', () => setSharedPcMode(els.sharedPcToggle.checked));
    els.disableSharedPcBtn.addEventListener('click', () => setSharedPcMode(false));

    els.wipeAllDataBtn.addEventListener('click', () => {
      if (!state.wipeArmed) {
        state.wipeArmed = true;
        els.wipeAllDataBtn.textContent = 'Точно удалить все локальные данные?';
        state.wipeTimer = setTimeout(resetWipeAllState, 4000);
        return;
      }
      resetWipeAllState();
      Object.values(STORAGE_KEYS).forEach((k) => {
        try { localStorage.removeItem(k); } catch (_) { /* ignore */ }
      });
      sessionMemory.lesson = null;
      sessionMemory.history = [];
      sessionMemory.roster = null;
      sessionMemory.draft = null;
      state.roster = [];
      state.styleProfile = null;
      state.styleEnabled = false;
      clearTopicFields();
      resetStudentControlsOnly();
      resetPreviewVersions('');
      updateStyleIndicators();
      renderHistory([]);
      renderRoster([]);
      showToast('Все локальные данные удалены из браузера.');
    });

    els.form.addEventListener('submit', (e) => {
      e.preventDefault();
      runGeneration('generate');
    });

    els.stopGenerateBtn.addEventListener('click', () => {
      if (state.abortController) state.abortController.abort();
    });

    els.regenerateBtn.addEventListener('click', () => runGeneration('regenerate'));

    els.editMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = els.editMenuPopover.hidden;
      closeVersionsPopover();
      closeAllTooltips();
      els.editMenuPopover.hidden = !next;
      els.editMenuBtn.setAttribute('aria-expanded', String(next));
    });

    els.versionsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = els.versionsPopover.hidden;
      closeEditMenu();
      closeAllTooltips();
      els.versionsPopover.hidden = !next;
      els.versionsBtn.setAttribute('aria-expanded', String(next));
    });

    els.undoBtn.addEventListener('click', () => applyVersionIndex(state.versionIndex - 1));
    els.redoBtn.addEventListener('click', () => applyVersionIndex(state.versionIndex + 1));
    els.dismissDraftBarBtn.addEventListener('click', () => { els.draftRestoredBar.hidden = true; });
    els.clearSelectionBarBtn.addEventListener('click', () => {
      els.selectionEditBar.hidden = true;
      state.activeSelection = null;
    });

    els.reportOutput.addEventListener('input', () => {
      state.hasManualEdits = true;
      updateOutputState();
      saveDraftDebounced();
      if (state.manualCheckpointTimer) clearTimeout(state.manualCheckpointTimer);
      state.manualCheckpointTimer = setTimeout(() => {
        const val = els.reportOutput.value;
        if (val.trim()) pushVersion(val, 'Ручные правки', true);
      }, 900);
    });

    els.reportOutput.addEventListener('mouseup', handleSelectionChange);
    els.reportOutput.addEventListener('keyup', handleSelectionChange);

    els.copyBtn.addEventListener('click', async () => {
      const sanitizeEmoji = state.aiMode === 'manual' ? 'moderate' : state.emojiMode;
      const cleaned = D.sanitizeReportText(els.reportOutput.value, sanitizeEmoji);
      if (!cleaned) return;
      if (els.reportOutput.value !== cleaned) {
        els.reportOutput.value = cleaned;
        updateOutputState();
      }
      try {
        await copyTextToClipboard(cleaned);
        addCurrentToHistory();
        trackMetric('report_copied', { mode: state.mode, aiMode: state.aiMode });
        els.copyBtnLabel.textContent = 'Скопировано';
        showToast('Сообщение скопировано и добавлено в пачку.');
        if (state.copyTimer) clearTimeout(state.copyTimer);
        state.copyTimer = setTimeout(() => { els.copyBtnLabel.textContent = 'Скопировать'; }, 2000);
      } catch (_) {
        showPreviewNotice('Не удалось скопировать автоматически - выделите текст вручную.', true);
      }
    });

    els.saveHistoryBtn.addEventListener('click', () => {
      const saved = addCurrentToHistory();
      if (!saved) return;
      trackMetric('report_saved_batch', { mode: state.mode });
      showBatchSavedBar(saved.labelName, saved.count, saved.isUpdated);
      els.saveHistoryBtnLabel.textContent = 'В пачке';
      if (state.saveTimer) clearTimeout(state.saveTimer);
      state.saveTimer = setTimeout(() => { els.saveHistoryBtnLabel.textContent = 'В пачку'; }, 1600);
    });

    els.themeToggleBtn.addEventListener('click', () => {
      const current = els.html.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    // Quick start & Guide
    els.guideOpenBtn.addEventListener('click', openGuide);
    els.qsOpenGuideBtn.addEventListener('click', openGuide);
    els.guideCloseBtn.addEventListener('click', closeGuide);
    els.guideDoneBtn.addEventListener('click', closeGuide);
    els.guideBackdrop.addEventListener('click', closeGuide);
    els.qsDismissBtn.addEventListener('click', () => {
      els.quickStartBanner.hidden = true;
      writePref('guideDismissed', true);
    });

    // Style modal
    els.styleOpenBtn.addEventListener('click', openStyleModal);
    els.styleCloseBtn.addEventListener('click', closeStyleModal);
    els.styleBackdrop.addEventListener('click', closeStyleModal);
    els.styleEnabledToggle.addEventListener('change', () => {
      state.styleEnabled = els.styleEnabledToggle.checked;
      persistStyleProfile();
    });
    els.analyzeStyleBtn.addEventListener('click', handleAnalyzeStyle);
    els.toggleStyleDetailsBtn.addEventListener('click', () => {
      state.styleShowAllFields = !state.styleShowAllFields;
      renderStyleProfileForm();
    });
    els.previewStyleBtn.addEventListener('click', handlePreviewStyle);
    els.saveStyleProfileBtn.addEventListener('click', () => {
      persistStyleProfile();
      els.styleAnalyzeStatus.textContent = 'Правки профиля сохранены.';
    });
    els.exportStyleBtn.addEventListener('click', handleExportStyle);
    els.importStyleBtn.addEventListener('click', () => els.importStyleFile.click());
    els.importStyleFile.addEventListener('change', handleImportStyleFile);
    els.resetStyleBtn.addEventListener('click', () => {
      if (!state.styleDeleteArmed) {
        state.styleDeleteArmed = true;
        els.resetStyleBtn.classList.add('is-armed');
        els.resetStyleBtn.textContent = 'Точно удалить?';
        state.styleDeleteTimer = setTimeout(resetStyleDeleteState, 4000);
        return;
      }
      resetStyleDeleteState();
      state.styleProfile = null;
      state.styleEnabled = false;
      persistStyleProfile();
      renderStyleProfileForm();
      els.styleAnalyzeStatus.textContent = 'Профиль стиля удалён.';
    });

    // Batch drawer
    els.historyOpenBtn.addEventListener('click', openDrawer);
    els.historyCloseBtn.addEventListener('click', closeDrawer);
    els.drawerBackdrop.addEventListener('click', closeDrawer);
    els.batchSearchInput.addEventListener('input', () => {
      state.batchSearch = els.batchSearchInput.value;
      renderHistory();
    });
    els.batchToggleAllBtn.addEventListener('click', () => {
      const list = loadTodayHistory();
      if (list.length === 0) return;
      const allSelected = list.every((i) => i.selectedForBatch);
      saveTodayHistory(list.map((i) => ({ ...i, selectedForBatch: !allSelected })));
    });
    els.copyBatchBtn.addEventListener('click', async () => {
      const list = loadTodayHistory();
      const formatted = formatBatchForManager(list);
      if (!formatted) return;
      try {
        await copyTextToClipboard(formatted);
        trackMetric('batch_copied', { count: list.filter((i) => i.selectedForBatch).length });
        els.copyBatchBtnLabel.textContent = 'Пачка скопирована';
        if (state.batchCopyTimer) clearTimeout(state.batchCopyTimer);
        state.batchCopyTimer = setTimeout(() => updateBatchControls(loadTodayHistory()), 2000);
      } catch (_) {
        els.copyBatchBtnLabel.textContent = 'Ошибка копирования';
      }
    });
    els.downloadBatchBtn.addEventListener('click', () => {
      const list = loadTodayHistory();
      const formatted = formatBatchForManager(list);
      if (!formatted) return;
      trackMetric('batch_downloaded', { count: list.filter((i) => i.selectedForBatch).length });
      const blob = new Blob(['\uFEFF' + formatted], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `otchety-${getTodayKey()}.txt`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    els.clearShiftBtn.addEventListener('click', () => {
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
    });

    // Tooltips & outside click
    els.tipTriggers.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = btn.getAttribute('aria-expanded') === 'true';
        closeAllTooltips();
        if (!isOpen) {
          btn.setAttribute('aria-expanded', 'true');
          const pop = btn.nextElementSibling;
          if (pop) pop.hidden = false;
        }
      });
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.tip-anchor')) closeAllTooltips();
      if (!e.target.closest('#editMenuAnchor')) closeEditMenu();
      if (!e.target.closest('.version-menu-anchor')) closeVersionsPopover();
    });

    els.appToastActionBtn.addEventListener('click', () => {
      const fn = state.toastAction;
      els.appToast.hidden = true;
      state.toastAction = null;
      if (typeof fn === 'function') fn();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!els.styleModal.hidden) { closeStyleModal(); return; }
        if (!els.guideModal.hidden) { closeGuide(); return; }
        if (!els.historyDrawer.hidden) { closeDrawer(); return; }
        closeEditMenu();
        closeVersionsPopover();
        closeAllTooltips();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (!els.historyDrawer.hidden || !els.guideModal.hidden || !els.styleModal.hidden) return;
        e.preventDefault();
        runGeneration('generate');
      }
    });

    window.addEventListener('resize', resizeOutput);
  }

  function init() {
    initTheme();
    buildStaticLists();
    initSettings();
    initStyleProfile();
    initQuickStartBanner();
    initLessonStorage();
    els.chatTime.textContent = getCurrentTime();
    setMode('lesson');
    initRosterStorage();
    renderHistory();
    initDraftRecovery();
    updateOutputState();
    bindEvents();
  }

  init();
})();
