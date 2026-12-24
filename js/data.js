(function (global) {
  'use strict';

  const MODE_LABELS = {
    lesson: 'По уроку',
    module: 'Итог модуля',
    student: 'О ребёнке',
    group: 'Общий чат'
  };

  const MODE_TIPS = {
    lesson: 'Персональное сообщение об одном занятии - что делали, какие инструменты использовали и что получилось.',
    module: 'Итог завершённого модуля - опирайтесь на реальные темы, инструменты и созданные проекты.',
    student: 'Тёплое сообщение о ребёнке в целом без привязки к модулю - на основе ваших наблюдений и характеристик.',
    group: 'Сообщение в общий родительский чат - выберите повод и добавьте конкретные детали.'
  };

  const STUDENT_CATEGORIES = [
    {
      id: 'learning',
      title: 'Усвоение материала',
      kind: 'positive',
      defaultOpen: true,
      tags: [
        'Быстро понимает новое',
        'Хорошо запоминает материал',
        'Задаёт интересные вопросы',
        'Умеет применять изученное',
        'Хорошо разбирается в логике заданий',
        'Стал увереннее работать самостоятельно'
      ]
    },
    {
      id: 'independence',
      title: 'Самостоятельность',
      kind: 'positive',
      defaultOpen: true,
      tags: [
        'Самостоятельно выполняет задания',
        'Старается разобраться без подсказок',
        'Спокойно исправляет ошибки',
        'Доводит работу до конца',
        'Проявляет инициативу',
        'Пробует дополнительные задания'
      ]
    },
    {
      id: 'creativity',
      title: 'Творчество',
      kind: 'positive',
      defaultOpen: false,
      tags: [
        'Придумывает свои идеи',
        'Любит экспериментировать',
        'Уделяет внимание деталям',
        'Интересно оформляет проекты',
        'Находит нестандартные решения',
        'Дополняет задания своими задумками'
      ]
    },
    {
      id: 'communication',
      title: 'Общение',
      kind: 'positive',
      defaultOpen: false,
      tags: [
        'Хорошо ладит с ребятами',
        'Помогает другим',
        'Активно участвует в обсуждениях',
        'Спокойный и доброжелательный',
        'Постепенно становится общительнее',
        'Хорошо работает в команде'
      ]
    },
    {
      id: 'difficulties',
      title: 'Особенности и трудности',
      kind: 'nuance',
      defaultOpen: true,
      tags: [
        'Иногда отвлекается',
        'Любит работать в своём темпе',
        'Иногда торопится',
        'Стесняется задавать вопросы',
        'Нуждается в помощи на старте',
        'Быстро теряет интерес к сложным заданиям',
        'Иногда сложно сосредоточиться',
        'Не всегда успевает закончить работу',
        'Переживает из-за ошибок',
        'Требуется больше практики',
        'Часто отвлекается на разговоры',
        'Не всегда внимательно слушает объяснения'
      ]
    },
    {
      id: 'dynamics',
      title: 'Динамика',
      kind: 'positive',
      defaultOpen: false,
      tags: [
        'Стал увереннее',
        'Реже обращается за помощью',
        'Стал внимательнее',
        'Быстрее выполняет задания',
        'Начал проявлять инициативу',
        'Стал чаще задавать вопросы',
        'Заметно улучшил качество работ'
      ]
    }
  ];

  const CONTRADICTION_PAIRS = [
    ['Доводит работу до конца', 'Не всегда успевает закончить работу'],
    ['Спокойно исправляет ошибки', 'Переживает из-за ошибок'],
    ['Любит работать в своём темпе', 'Иногда торопится'],
    ['Стал чаще задавать вопросы', 'Стесняется задавать вопросы'],
    ['Задаёт интересные вопросы', 'Стесняется задавать вопросы'],
    ['Стал внимательнее', 'Не всегда внимательно слушает объяснения'],
    ['Самостоятельно выполняет задания', 'Нуждается в помощи на старте']
  ];

  const LESSON_POSITIVE_TAGS = [
    'Быстро разобрался в теме',
    'Выполнил задание самостоятельно',
    'Придумал свою идею',
    'Аккуратно оформил работу',
    'Помогал ребятам',
    'Сам нашёл и исправил ошибку',
    'Задавал вопросы по делу'
  ];

  const LESSON_NUANCE_TAGS = [
    'Иногда отвлекался, но задание доделал',
    'Сначала стеснялся, потом включился в работу',
    'Нуждается в помощи на старте',
    'Любит работать в своём темпе',
    'Не успел доделать до конца, продолжим дальше'
  ];

  const GROUP_OCCASIONS = [
    { id: 'custom', label: 'Произвольное сообщение' },
    { id: 'greeting', label: 'Приветствие' },
    { id: 'module_start', label: 'Начало нового модуля' },
    { id: 'module_end', label: 'Завершение модуля' },
    { id: 'open_lesson_prep', label: 'Подготовка к открытому занятию' },
    { id: 'open_lesson_summary', label: 'Итоги открытого занятия' },
    { id: 'congrats', label: 'Поздравление' },
    { id: 'holiday', label: 'Праздничное сообщение' },
    { id: 'certificates', label: 'Получение сертификатов и дипломов' },
    { id: 'org', label: 'Организационное сообщение' },
    { id: 'reminder', label: 'Напоминание' },
    { id: 'thanks', label: 'Благодарность родителям' }
  ];

  const GROUP_TAGS = [
    'Группа работала дружно',
    'Было много идей и вопросов',
    'Все довели проекты до результата',
    'Ребята помогали друг другу',
    'Хороший рабочий настрой',
    'Отлично показали свои работы'
  ];

  const OBSERVATION_EXAMPLES = [
    'Сам придумал добавить магазин в игру',
    'Сегодня впервые справился без моей помощи',
    'Долго подбирала цвета для своего проекта',
    'Помог соседу разобраться с заданием',
    'Стал меньше отвлекаться на занятиях',
    'Сначала боялся ошибиться, а теперь пробует сам'
  ];

  const EDIT_ACTIONS = [
    { id: 'improve', label: 'Улучшить текст', short: 'Улучшить' },
    { id: 'more_natural', label: 'Сделать естественнее', short: 'Естественнее' },
    { id: 'warmer', label: 'Сделать теплее', short: 'Теплее' },
    { id: 'more_restrained', label: 'Сделать сдержаннее', short: 'Сдержаннее' },
    { id: 'shorten', label: 'Сократить', short: 'Сократить' },
    { id: 'expand', label: 'Раскрыть подробнее', short: 'Подробнее' },
    { id: 'simplify', label: 'Упростить формулировки', short: 'Проще' },
    { id: 'fix_errors', label: 'Исправить только ошибки', short: 'Только ошибки' },
    { id: 'rephrase', label: 'Переформулировать', short: 'Переформулировать' },
    { id: 'less_praise', label: 'Убрать лишнюю похвалу', short: 'Меньше похвалы' },
    { id: 'keep_my_style', label: 'Сохранить мою манеру речи', short: 'В моём стиле' }
  ];

  const STYLE_PROFILE_FIELDS = [
    { key: 'summary', label: 'Краткое описание стиля', multiline: true },
    { key: 'formality', label: 'Степень формальности' },
    { key: 'addressing', label: 'Обращение к родителям' },
    { key: 'greetings', label: 'Приветствия' },
    { key: 'closings', label: 'Завершение сообщений' },
    { key: 'sentenceLength', label: 'Средняя длина предложений' },
    { key: 'paragraphSize', label: 'Размер абзацев' },
    { key: 'vocabulary', label: 'Словарный запас' },
    { key: 'emotionality', label: 'Уровень эмоциональности' },
    { key: 'emojiUsage', label: 'Частота и характер эмодзи' },
    { key: 'signaturePhrases', label: 'Характерные речевые обороты' },
    { key: 'colloquialism', label: 'Степень разговорности' },
    { key: 'praiseStyle', label: 'Выражение похвалы' },
    { key: 'difficultyStyle', label: 'Манера сообщения о трудностях' }
  ];

  const MALE_A_YA_NAMES = new Set([
    'никита', 'илья', 'сава', 'савва', 'даня', 'ваня', 'дима', 'рома',
    'тема', 'тёма', 'сева', 'сережа', 'серёжа', 'леша', 'лёша', 'костя',
    'миша', 'паша', 'вася', 'коля', 'петя', 'федя', 'степа', 'стёпа',
    'гоша', 'гриша', 'вова', 'слава', 'тима', 'витя', 'сеня', 'боря',
    'толя', 'юра', 'данила', 'лука', 'кузьма', 'фома'
  ]);

  function sanitizeReportText(text, emojiMode) {
    if (typeof text !== 'string') return '';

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

  function extractFirstNameOnly(rawName) {
    const trimmed = String(rawName || '').trim();
    if (!trimmed) return '';
    return trimmed.split(/\s+/)[0].replace(/[^a-zA-Zа-яА-ЯёЁ-]/g, '').slice(0, 32);
  }

  function guessGenderFromName(name) {
    const firstWord = extractFirstNameOnly(name).toLowerCase();
    if (!firstWord) return 'male';
    if (MALE_A_YA_NAMES.has(firstWord)) return 'male';
    if (firstWord.endsWith('а') || firstWord.endsWith('я')) return 'female';
    return 'male';
  }

  function findContradictions(selectedTags) {
    const set = new Set(selectedTags);
    const warnings = [];
    CONTRADICTION_PAIRS.forEach(([a, b]) => {
      if (set.has(a) && set.has(b)) {
        warnings.push(`«${a}» и «${b}»`);
      }
    });
    return warnings;
  }

  function extractRecentPatterns(historyItems) {
    if (!Array.isArray(historyItems) || historyItems.length === 0) return [];
    const recent = historyItems.slice(0, 6);
    const patterns = [];
    const seen = new Set();

    recent.forEach((item) => {
      const text = String(item && item.text ? item.text : '').trim();
      if (!text) return;

      const name = String(item.studentName || '').trim();
      let anon = text;
      if (name && item.mode !== 'group') {
        const stem = name.length >= 4 ? name.slice(0, -1) : name;
        const escaped = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        anon = anon.replace(new RegExp(`${escaped}[а-яА-ЯёЁ]*`, 'gi'), '[имя]');
      }

      const lines = anon.split(/\n+/).map((l) => l.trim()).filter(Boolean);
      const sentences = anon.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);

      const opening = (lines[0] || '').slice(0, 65);
      if (opening && !seen.has('open:' + opening.toLowerCase())) {
        seen.add('open:' + opening.toLowerCase());
        patterns.push(`Вступление: "${opening}"`);
      }

      if (sentences.length >= 2) {
        const closing = sentences[sentences.length - 1].slice(0, 75);
        if (closing && !seen.has('close:' + closing.toLowerCase())) {
          seen.add('close:' + closing.toLowerCase());
          patterns.push(`Концовка: "${closing}"`);
        }
      }
    });

    return patterns.slice(0, 10);
  }

  function computeJaccardSimilarity(textA, textB) {
    const tokenize = (s) =>
      new Set(
        String(s || '')
          .toLowerCase()
          .replace(/[^а-яёa-z0-9\s]/gi, ' ')
          .split(/\s+/)
          .filter((w) => w.length >= 4)
      );
    const a = tokenize(textA);
    const b = tokenize(textB);
    if (a.size === 0 || b.size === 0) return 0;
    let intersect = 0;
    a.forEach((w) => {
      if (b.has(w)) intersect += 1;
    });
    return intersect / (a.size + b.size - intersect);
  }

  function findHighSimilarityMatch(currentText, historyItems, excludeId) {
    if (!currentText || !Array.isArray(historyItems)) return null;
    for (const item of historyItems.slice(0, 8)) {
      if (!item || item.id === excludeId || !item.text) continue;
      const score = computeJaccardSimilarity(currentText, item.text);
      if (score >= 0.52) {
        return { studentName: item.studentName || 'недавний отчёт', score };
      }
    }
    return null;
  }

  global.KiberData = {
    MODE_LABELS,
    MODE_TIPS,
    STUDENT_CATEGORIES,
    CONTRADICTION_PAIRS,
    LESSON_POSITIVE_TAGS,
    LESSON_NUANCE_TAGS,
    GROUP_OCCASIONS,
    GROUP_TAGS,
    OBSERVATION_EXAMPLES,
    EDIT_ACTIONS,
    STYLE_PROFILE_FIELDS,
    sanitizeReportText,
    extractFirstNameOnly,
    guessGenderFromName,
    findContradictions,
    extractRecentPatterns,
    computeJaccardSimilarity,
    findHighSimilarityMatch
  };
})(window);
