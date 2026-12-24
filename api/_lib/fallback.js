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
    .replace(/горел/g, 'горела')
    .replace(/отвлекался, но все доделал/g, 'отвлекалась, но все доделала')
    .replace(/стеснялся, потом втянулся/g, 'стеснялась, потом втянулась')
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
  if (input.editAction === 'warmer' && input.emojiMode !== 'none' && !/\p{Extended_Pictographic}/u.test(base)) {
    return `${base} 😊`;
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
  const greeting = resolveGreeting(input);
  const emoji = input.emojiMode === 'moderate' || (input.emojiMode === 'my_style' && input.styleProfile && !/без/i.test(input.styleProfile.emojiUsage || ''));
  const greetLine = greeting ? (emoji ? `${greeting} 😊` : greeting) : '';

  if (input.mode === 'group') {
    const paragraphs = [];
    if (greetLine) paragraphs.push(greetLine);

    const occasionLead = {
      greeting: 'Рад приветствовать всех в общем чате группы.',
      module_start: input.module ? `Мы начинаем новый модуль - «${input.module}».` : 'Мы приступаем к новому модулю.',
      module_end: input.module ? `Мы завершили модуль «${input.module}».` : 'Мы завершили текущий модуль.',
      open_lesson_prep: 'Готовимся к открытому занятию, где ребята покажут свои работы.',
      open_lesson_summary: 'Спасибо всем, кто пришёл на открытое занятие и поддержал ребят.',
      congrats: 'Поздравляю ребят и родителей с отличным результатом.',
      holiday: 'Поздравляю всех с праздником и желаю хорошего отдыха.',
      certificates: 'Ребята получили свои сертификаты за пройденный этап.',
      org: 'Небольшая организационная информация по занятиям.',
      reminder: 'Короткое напоминание по нашему расписанию.',
      thanks: 'Спасибо вам за поддержку и участие в обучении ребят.',
      custom: ''
    }[input.groupOccasion || 'custom'] || '';

    const mainParts = [];
    if (occasionLead) mainParts.push(occasionLead);
    if (input.topic) {
      mainParts.push(ensurePeriod(`На занятии разбирали тему: ${input.topic}`));
    } else if (input.module && !occasionLead.includes(input.module)) {
      mainParts.push(`Занимались по модулю «${input.module}».`);
    }
    if (input.tools) {
      mainParts.push(ensurePeriod(`Работали в ${input.tools}`));
    }
    if (mainParts.length > 0) paragraphs.push(mainParts.join(' '));

    const secondParts = [];
    if (input.groupTags.length > 0) {
      secondParts.push(ensurePeriod(upperFirst(input.groupTags.slice(0, 3).join(', '))));
    }
    if (input.detail) {
      secondParts.push(ensurePeriod(upperFirst(input.detail)));
    }
    if (input.kiberons) {
      secondParts.push(`За работу на занятии ребятам начислили по ${input.kiberons} киберонов.`);
    }
    if (input.projectLink) {
      secondParts.push(`Посмотреть работы можно здесь: ${input.projectLink}`);
    }
    if (secondParts.length > 0) paragraphs.push(secondParts.join(' '));

    if (paragraphs.length <= 1) {
      paragraphs.push('Сегодня спокойно поработали с ребятами по плану занятия.');
    }

    return sanitize(paragraphs.join('\n\n'), input.emojiMode);
  }

  const name = input.studentName || 'Ребёнок';
  const pron = isFemale ? 'она' : 'он';
  const paragraphs = [];
  if (greetLine) paragraphs.push(greetLine);

  const obs = input.detail ? ensurePeriod(upperFirst(input.detail)) : '';
  const posClause = formatTagClause(input.positiveTags.slice(0, input.length === 'short' ? 2 : 3), isFemale);
  const diffClause = formatTagClause(input.nuanceTags.slice(0, 2), isFemale);

  if (input.mode === 'student') {
    const p1 = [];
    if (obs) {
      p1.push(obs);
    }
    if (posClause) {
      p1.push(obs ? `На занятиях ${pron} ${posClause}.` : `${name} на занятиях ${posClause}.`);
    }
    if (p1.length === 0) {
      p1.push(`${name} спокойно и с интересом работает на занятиях.`);
    }
    paragraphs.push(p1.join(' '));

    if (diffClause) {
      paragraphs.push(`Из рабочих моментов - ${pron} ${diffClause}.`);
    }

    if (input.projectLink) {
      paragraphs.push(`Посмотреть работы можно по ссылке: ${input.projectLink}`);
    }

    return sanitize(paragraphs.join('\n\n'), input.emojiMode);
  }

  const introParts = [];
  if (input.mode === 'module') {
    introParts.push(
      input.module
        ? `Мы закончили модуль «${input.module}».`
        : 'Мы завершили учебный модуль.'
    );
    if (input.projectName) {
      introParts.push(ensurePeriod(`${name} ${isFemale ? 'сделала' : 'сделал'} итоговую работу - ${input.projectName}`));
    } else if (input.topic) {
      introParts.push(ensurePeriod(`В модуле разбирали: ${input.topic}`));
    }
    if (input.tools) {
      introParts.push(ensurePeriod(`Работали с инструментами: ${input.tools}`));
    }
  } else {
    const subject = input.module ? ` по модулю «${input.module}»` : '';
    if (input.topic) {
      introParts.push(ensurePeriod(`На занятии${subject} сегодня разбирали тему: ${input.topic}`));
    } else {
      introParts.push(`Сегодня на занятии${subject} ${name} ${isFemale ? 'поработала' : 'поработал'} над практическими заданиями.`);
    }
    if (input.tools) {
      introParts.push(ensurePeriod(`Использовали ${input.tools}`));
    }
  }
  paragraphs.push(introParts.join(' '));

  const midParts = [];
  if (obs) midParts.push(obs);
  if (posClause) {
    midParts.push(obs ? `По работе заметно, что ${pron} ${posClause}.` : `${name} ${posClause}.`);
  }
  if (midParts.length > 0) paragraphs.push(midParts.join(' '));

  if (diffClause) {
    paragraphs.push(`Есть и рабочий момент: ${pron} ${diffClause}.`);
  }

  const tailParts = [];
  if (input.kiberons) {
    const verb = input.tutorGender === 'female' ? 'начислила' : input.tutorGender === 'male' ? 'начислил' : 'начислено';
    tailParts.push(
      input.tutorGender === 'neutral'
        ? `За занятие начислено ${input.kiberons} киберонов.`
        : `За занятие ${verb} ${isFemale ? 'ей' : 'ему'} ${input.kiberons} киберонов.`
    );
  }
  if (input.projectLink) {
    tailParts.push(`Посмотреть проект можно здесь: ${input.projectLink}`);
  }
  if (tailParts.length > 0) paragraphs.push(tailParts.join(' '));

  return sanitize(paragraphs.join('\n\n'), input.emojiMode);
}

function buildLocalStyleProfile(samplesText) {
  const raw = String(samplesText || '').trim();
  const blocks = raw
    .split(/\n\s*---+\s*\n|\n{3,}/)
    .map((b) => b.trim())
    .filter(Boolean);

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
    paragraphSize:
      avgParagraphLen <= 140 ? 'Короткие абзацы по 1-2 предложения' : 'Средние абзацы по 2-4 предложения',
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
