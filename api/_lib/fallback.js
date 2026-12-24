'use strict';

function adaptTagGender(tag, isFemale) {
  if (!isFemale) return tag;
  return tag
    .replace(/Стал увереннее/g, 'Стала увереннее')
    .replace(/стал увереннее/g, 'стала увереннее')
    .replace(/Стал внимательнее/g, 'Стала внимательнее')
    .replace(/стал внимательнее/g, 'стала внимательнее')
    .replace(/Стал чаще/g, 'Стала чаще')
    .replace(/стал чаще/g, 'стала чаще')
    .replace(/Начал проявлять/g, 'Начала проявлять')
    .replace(/начал проявлять/g, 'начала проявлять')
    .replace(/Заметно улучшил/g, 'Заметно улучшила')
    .replace(/заметно улучшил/g, 'заметно улучшила')
    .replace(/Спокойный и доброжелательный/g, 'Спокойная и доброжелательная')
    .replace(/спокойный и доброжелательный/g, 'спокойная и доброжелательная')
    .replace(/быстро схватил/g, 'быстро схватила')
    .replace(/сделал сам/g, 'сделала сама')
    .replace(/придумал/g, 'придумала')
    .replace(/аккуратно оформил/g, 'аккуратно оформила')
    .replace(/помогал/g, 'помогала')
    .replace(/сам нашел и исправил/g, 'сама нашла и исправила')
    .replace(/сам нашёл и исправил/g, 'сама нашла и исправила')
    .replace(/быстро разобрался/g, 'быстро разобралась')
    .replace(/выполнил/g, 'выполнила')
    .replace(/горел/g, 'горела')
    .replace(/отвлекался, но все доделал/g, 'отвлекалась, но все доделала')
    .replace(/отвлекался, но задание доделал/g, 'отвлекалась, но задание доделала')
    .replace(/стеснялся, потом втянулся/g, 'стеснялась, потом втянулась')
    .replace(/стеснялся, потом включился/g, 'стеснялась, потом включилась')
    .replace(/не успел доделать/g, 'не успела доделать')
    .replace(/открытый и дружелюбный/g, 'открытая и дружелюбная')
    .replace(/раскрылся в группе, стал увереннее/g, 'раскрылась в группе, стала увереннее');
}

function lowerFirst(text) {
  if (!text) return '';
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function upperFirst(text) {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function ensurePeriod(text) {
  const t = String(text || '').trim();
  if (!t) return '';
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

function resolveGreeting(input) {
  if (input.greeting === 'none') return '';
  if (input.greeting === 'custom' && input.customGreeting) return input.customGreeting;
  if (input.greeting === 'dobry_den') return input.mode === 'group' ? 'Добрый день, уважаемые родители!' : 'Добрый день!';
  if (input.greeting === 'dobry_vecher') return input.mode === 'group' ? 'Добрый вечер, уважаемые родители!' : 'Добрый вечер!';
  if (input.greeting === 'zdravstvuyte') return input.mode === 'group' ? 'Здравствуйте, уважаемые родители!' : 'Здравствуйте!';

  const recentText = (input.recentPatterns || []).join(' ').toLowerCase();
  if (input.mode === 'group') {
    return recentText.includes('добрый день') ? 'Добрый вечер, уважаемые родители!' : 'Добрый день, уважаемые родители!';
  }
  if (input.previousText && /^здравствуйте/i.test(input.previousText)) {
    return 'Добрый день!';
  }
  return recentText.includes('здравствуйте') ? 'Добрый день!' : 'Здравствуйте!';
}

function tutorVerb(input, maleForm, femaleForm, neutralForm) {
  if (input.tutorGender === 'male') return maleForm;
  if (input.tutorGender === 'female') return femaleForm;
  return neutralForm;
}

function formatTagClause(tags, isFemale) {
  if (!tags || tags.length === 0) return '';
  const adapted = tags.map((t) => lowerFirst(adaptTagGender(t.trim().replace(/\.$/, ''), isFemale)));
  if (adapted.length === 1) return adapted[0];
  if (adapted.length === 2) return `${adapted[0]} и ${adapted[1]}`;
  return `${adapted.slice(0, -1).join(', ')}, а ещё ${adapted[adapted.length - 1]}`;
}

function buildSelectionFallback(input) {
  const raw = String(input.selectionText || '').trim();
  if (!raw) return '';
  if (input.editAction === 'shorten') {
    const firstSentence = raw.split(/(?<=[.!?])\s+/)[0];
    return firstSentence || raw;
  }
  if (input.editAction === 'more_restrained' || input.editAction === 'less_praise') {
    return raw.replace(/!+/g, '.').replace(/\b(невероятно|потрясающе|блестяще|идеально)\s+/gi, '');
  }
  return raw;
}

function buildEditFallback(input) {
  const base = String(input.draftText || '').trim();
  if (!base) return '';

  if (input.editAction === 'fix_errors') {
    return base.replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.!?])/g, '$1');
  }
  if (input.editAction === 'shorten') {
    const sentences = base.split(/(?<=[.!?])\s+/).filter(Boolean);
    return sentences.slice(0, Math.max(2, Math.ceil(sentences.length * 0.65))).join(' ');
  }
  if (input.editAction === 'more_restrained' || input.editAction === 'less_praise') {
    return base.replace(/!+/g, '.');
  }
  if (input.editAction === 'warmer') {
    const closing = 'Очень приятно заниматься вместе - будем продолжать в том же спокойном и интересном ритме!';
    const withEnd = base.includes('приятно') ? base : `${base}\n\n${closing}`;
    return input.emojiMode !== 'none' && !/\p{Extended_Pictographic}/u.test(withEnd) ? `${withEnd} 😊` : withEnd;
  }
  return base;
}

function buildFallbackReport(input, sanitizeFn) {
  const sanitize = typeof sanitizeFn === 'function' ? sanitizeFn : (s) => s;

  if (input.action === 'edit_selection') {
    return sanitize(buildSelectionFallback(input), input.emojiMode);
  }

  if (input.action === 'edit' && input.draftText) {
    return sanitize(buildEditFallback(input), input.emojiMode);
  }

  const isFemale = input.gender === 'female';
  const isWarm = input.tone === 'warm';
  const isRestrained = input.tone === 'restrained';
  const isShort = input.length === 'short';
  const isDetailed = input.length === 'detailed';
  const greeting = resolveGreeting(input);
  const emoji =
    input.emojiMode === 'moderate' ||
    (input.emojiMode === 'my_style' && input.styleProfile && !/без/i.test(input.styleProfile.emojiUsage || ''));
  const greetLine = greeting ? (emoji ? `${greeting} 😊` : greeting) : '';

  if (input.mode === 'group') {
    const paragraphs = [];
    if (greetLine) paragraphs.push(greetLine);

    const occasionLead = {
      greeting: isWarm ? 'Очень приятно познакомиться со всеми в нашем общем чате группы!' : 'Приветствую всех в общем чате группы.',
      module_start: input.module ? `Мы начинаем новый модуль - «${input.module}».` : 'Мы приступаем к новому учебному модулю.',
      module_end: input.module ? `Мы завершили модуль «${input.module}».` : 'Мы завершили текущий модуль.',
      open_lesson_prep: 'Готовимся к открытому занятию, на котором ребята покажут свои работы.',
      open_lesson_summary: 'Спасибо всем родителям, кто пришёл на открытое занятие и поддержал ребят.',
      congrats: 'Поздравляю ребят и родителей с хорошим результатом.',
      holiday: 'Поздравляю всех с праздником и желаю отличного отдыха.',
      certificates: 'Ребята получили свои сертификаты за пройденный этап.',
      org: 'Небольшая организационная информация по нашим занятиям.',
      reminder: 'Короткое напоминание по расписанию занятий.',
      thanks: 'Спасибо вам за поддержку и участие в обучении ребят.',
      custom: ''
    }[input.groupOccasion || 'custom'] || '';

    const p1 = [];
    if (occasionLead) p1.push(occasionLead);
    if (input.topic) p1.push(ensurePeriod(`На занятии разбирали тему: ${input.topic}`));
    else if (input.module && !occasionLead.includes(input.module)) p1.push(`Занимались по модулю «${input.module}».`);
    if (input.tools) p1.push(ensurePeriod(`Работали с инструментами: ${input.tools}`));
    if (p1.length > 0) paragraphs.push(p1.join(' '));

    const p2 = [];
    if (input.groupTags.length > 0) p2.push(ensurePeriod(upperFirst(input.groupTags.slice(0, 3).join(', '))));
    if (input.detail) p2.push(ensurePeriod(upperFirst(input.detail)));
    if (p2.length > 0) paragraphs.push(p2.join(' '));

    if (!isShort && (isWarm || isDetailed)) {
      const closing = isWarm
        ? `Занятия проходят живо и с хорошим настроением - будем рады продолжать вместе!${emoji ? ' 😊' : ''}`
        : 'Спасибо за внимание, до встречи на следующем занятии.';
      paragraphs.push(closing);
    }

    if (input.kiberons) paragraphs.push(`За работу на занятии ребятам начислили по ${input.kiberons} киберонов.`);
    if (input.projectLink) paragraphs.push(`Посмотреть работы можно здесь: ${input.projectLink}`);

    if (paragraphs.length <= 1) paragraphs.push('Сегодня спокойно поработали с ребятами по плану занятия.');
    return sanitize(paragraphs.join('\n\n'), input.emojiMode);
  }

  const name = input.studentName || 'Ребёнок';
  const pron = isFemale ? 'она' : 'он';
  const pronDat = isFemale ? 'ей' : 'ему';
  const pronAcc = isFemale ? 'её' : 'его';
  const pronGenPrep = isFemale ? 'неё' : 'него';
  const paragraphs = [];

  if (greetLine) paragraphs.push(greetLine);

  const obs = input.detail ? ensurePeriod(upperFirst(input.detail)) : '';
  const positives = input.positiveTags.map((t) => adaptTagGender(t.trim().replace(/\.$/, ''), isFemale));
  const nuances = input.nuanceTags.map((t) => adaptTagGender(t.trim().replace(/\.$/, ''), isFemale));

  if (input.mode === 'student') {
    if (!isShort) {
      const lead = isWarm
        ? `${tutorVerb(input, 'Хотел', 'Хотела', 'Хочется')} немного рассказать вам о том, как ${name} занимается у нас на занятиях.`
        : isRestrained
        ? `Делюсь текущими наблюдениями о том, как ${name} работает на занятиях.`
        : `${tutorVerb(input, 'Хотел', 'Хотела', 'Решил')} поделиться наблюдениями о том, как ${name} проявляет себя на занятиях.`;
      paragraphs.push(lead);
    }

    const firstSplit = isDetailed && positives.length > 2 ? 2 : isShort ? 2 : 3;
    const mainBlock = [];
    if (obs) mainBlock.push(obs);
    if (positives.length > 0) {
      const firstPart = formatTagClause(positives.slice(0, firstSplit), isFemale);
      if (isWarm) {
        mainBlock.push(
          `Мне очень нравится, что на занятиях ${obs ? pron : name} ${firstPart}. Всегда приятно видеть такой живой и осознанный подход к работе.`
        );
      } else if (isRestrained) {
        mainBlock.push(`На занятиях ${obs ? pron : name} ${firstPart}.`);
      } else {
        mainBlock.push(`По работе хорошо заметно, что ${obs ? pron : name} ${firstPart}.`);
      }
    }
    if (mainBlock.length === 0) {
      mainBlock.push(`${name} спокойно и с интересом работает на занятиях.`);
    }
    paragraphs.push(mainBlock.join(' '));

    if (isDetailed && positives.length > firstSplit) {
      const extraClause = formatTagClause(positives.slice(firstSplit), isFemale);
      const extraText = isWarm
        ? `Кроме того, заметно, что ${pron} ${extraClause}. Для преподавателя это правда ценно - видно, что ребёнок чувствует себя уверенно и с интересом включается в практику.`
        : `Также заметно, что ${pron} ${extraClause}. Это помогает спокойно справляться с новыми задачами на уроке.`;
      paragraphs.push(extraText);
    }

    if (nuances.length > 0) {
      const diffClause = formatTagClause(nuances.slice(0, isDetailed ? 3 : 2), isFemale);
      if (isDetailed) {
        paragraphs.push(
          `Что касается рабочих моментов, на которые мы обращаем внимание - ${pron} ${diffClause}. Мы учитываем этот ритм на занятиях и спокойно поддерживаем ${pronAcc}, когда это нужно.`
        );
      } else {
        paragraphs.push(`Из рабочих моментов - ${pron} ${diffClause}.`);
      }
    }

    if (input.projectLink) {
      paragraphs.push(`Посмотреть работы можно по ссылке: ${input.projectLink}`);
    }

    if (!isRestrained && (isWarm || isDetailed || !isShort)) {
      const closing = isWarm
        ? `Очень хочется, чтобы этот интерес к занятиям у ${pronGenPrep} сохранился и дальше. Будем продолжать пробовать новое на практике!${emoji ? ' 😊' : ''}`
        : `Приятно заниматься вместе - продолжаем работать в хорошем темпе.`;
      paragraphs.push(closing);
    }

    return sanitize(paragraphs.join('\n\n'), input.emojiMode);
  }

  // Lesson & Module modes
  const introParts = [];
  if (input.mode === 'module') {
    introParts.push(
      input.module
        ? `Мы завершили модуль «${input.module}»${isWarm ? ', и очень приятно подвести небольшой итог работы' : ''}.`
        : 'Мы завершили учебный модуль.'
    );
    if (input.projectName) {
      introParts.push(ensurePeriod(`${name} ${isFemale ? 'сделала' : 'сделал'} итоговую работу - ${input.projectName}`));
    } else if (input.topic) {
      introParts.push(ensurePeriod(`В этом модуле мы разбирали: ${input.topic}`));
    }
    if (input.tools) introParts.push(ensurePeriod(`Работали с инструментами: ${input.tools}`));
  } else {
    const subject = input.module ? ` по модулю «${input.module}»` : '';
    if (input.topic) {
      introParts.push(ensurePeriod(`На занятии${subject} сегодня разбирали тему: ${input.topic}`));
    } else {
      introParts.push(`Сегодня на занятии${subject} ${name} ${isFemale ? 'поработала' : 'поработал'} над практическими заданиями.`);
    }
    if (input.tools) introParts.push(ensurePeriod(`Использовали ${input.tools}`));
  }
  paragraphs.push(introParts.join(' '));

  const midParts = [];
  if (obs) midParts.push(obs);
  if (positives.length > 0) {
    const posClause = formatTagClause(positives.slice(0, isShort ? 2 : 3), isFemale);
    midParts.push(
      isWarm
        ? `Мне очень понравилось, что ${obs ? pron : name} ${posClause}. Приятно видеть такую вовлечённость в практику.`
        : `На занятии ${obs ? pron : name} ${posClause}.`
    );
  }
  if (midParts.length > 0) paragraphs.push(midParts.join(' '));

  if (nuances.length > 0) {
    const diffClause = formatTagClause(nuances.slice(0, 2), isFemale);
    paragraphs.push(
      isDetailed
        ? `Что касается рабочих моментов - ${pron} ${diffClause}. Спокойно работаем над этим в комфортном для ${pronAcc} темпе.`
        : `Из рабочих моментов - ${pron} ${diffClause}.`
    );
  }

  const tailParts = [];
  if (input.kiberons) {
    const verb = tutorVerb(input, 'начислил', 'начислила', 'начислено');
    tailParts.push(
      input.tutorGender === 'neutral'
        ? `За занятие начислено ${input.kiberons} киберонов.`
        : `За работу на занятии ${verb} ${pronDat} ${input.kiberons} киберонов.`
    );
  }
  if (input.projectLink) {
    tailParts.push(`Посмотреть проект можно здесь: ${input.projectLink}`);
  }
  if (!isRestrained && (isWarm || isDetailed)) {
    tailParts.push(
      isWarm
        ? `Будем продолжать знакомиться с новыми задачами и пробовать идеи на практике!${emoji ? ' 😊' : ''}`
        : 'Хороший рабочий темп - продолжаем дальше.'
    );
  }
  if (tailParts.length > 0) paragraphs.push(tailParts.join(' '));

  return sanitize(paragraphs.join('\n\n'), input.emojiMode);
}

function buildLocalStyleProfile(samplesText) {
  const raw = String(samplesText || '').trim();
  const blocks = raw.split(/\n\s*---+\s*\n|\n{3,}/).map((b) => b.trim()).filter(Boolean);
  const sentences = raw.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
  const words = raw.split(/\s+/).filter(Boolean);
  const avgWordsPerSentence = sentences.length > 0 ? Math.round(words.length / sentences.length) : 10;

  const emojiMatches = raw.match(/\p{Extended_Pictographic}/gu) || [];
  const exclamMatches = raw.match(/!/g) || [];
  const hasVy = /\b(вы|вам|вас|ваш|вашего|вашей|уважаемые)\b/i.test(raw);
  const greetingsFound = [];
  if (/здравствуйте/i.test(raw)) greetingsFound.push('Здравствуйте!');
  if (/добрый день/i.test(raw)) greetingsFound.push('Добрый день!');
  if (/добрый вечер/i.test(raw)) greetingsFound.push('Добрый вечер!');
  if (/привет/i.test(raw)) greetingsFound.push('Привет!');

  const paragraphs = raw.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const avgParagraphLen = paragraphs.length > 0 ? Math.round(raw.length / paragraphs.length) : raw.length;

  return {
    formality: hasVy ? 'Вежливая на "Вы", без канцелярита' : 'Дружелюбная и простая',
    addressing: hasVy ? 'Уважительное обращение к родителям на "Вы"' : 'Прямое дружелюбное обращение',
    greetings: greetingsFound.length > 0 ? greetingsFound.join(', ') : 'Спокойное короткое приветствие или сразу к делу',
    closings: 'Короткое естественное завершение без шаблонных лозунгов',
    sentenceLength:
      avgWordsPerSentence <= 9
        ? `Короткие фразы (в среднем около ${avgWordsPerSentence} слов)`
        : avgWordsPerSentence <= 15
        ? `Средняя длина предложений (около ${avgWordsPerSentence} слов)`
        : `Развёрнутые предложения (около ${avgWordsPerSentence} слов)`,
    paragraphSize: avgParagraphLen <= 140 ? 'Короткие абзацы по 1-2 предложения' : 'Средние абзацы по 2-4 предложения',
    vocabulary: 'Живой современный русский без официальных штампов',
    emotionality:
      exclamMatches.length / Math.max(1, blocks.length) > 2
        ? 'Тёплая, выразительная подача'
        : 'Спокойная, умеренно доброжелательная подача',
    emojiUsage:
      emojiMatches.length === 0
        ? 'Без эмодзи'
        : emojiMatches.length <= blocks.length * 2
        ? 'Умеренно, 1-2 эмодзи на сообщение'
        : 'Регулярно использует спокойные эмодзи для акцентов',
    signaturePhrases: 'Естественные разговорные связки, опора на конкретные факты',
    colloquialism: 'Естественная разговорная речь без сленга',
    praiseStyle: 'Конкретная и спокойная похвала за реальные действия',
    difficultyStyle: 'Тактичное и прямое описание рабочих моментов без ярлыков',
    summary: `Спокойная живая манера преподавателя: ${
      avgWordsPerSentence <= 11 ? 'короткие понятные фразы' : 'плавные развёрнутые фразы'
    }, ${emojiMatches.length === 0 ? 'без эмодзи' : 'умеренные эмодзи'}, акцент на фактах.`
  };
}

module.exports = {
  adaptTagGender,
  buildFallbackReport,
  buildLocalStyleProfile
};
