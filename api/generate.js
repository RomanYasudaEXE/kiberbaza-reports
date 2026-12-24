'use strict';

const REQUEST_TIMEOUT_MS = 12000;

const SYSTEM_PROMPT = [
  'Ты - доброжелательный преподаватель (тьютор) школы программирования KIBERone. Ты пишешь родителю живое, теплое сообщение в мессенджер после занятия.',
  '',
  'Правила стиля и содержания:',
  '1. Пиши простым разговорным русским языком, короткими естественными фразами, как теплый рассказ о знакомом ребенке.',
  '2. Точно соблюдай согласование по полу (Он или Она) во всех глаголах, местоимениях и прилагательных.',
  '3. Опирайся на конкретный модуль, тему занятия, выбранные теги и живую деталь, чтобы родитель видел внимание именно к его ребенку.',
  '4. Любые нюансы поведения подавай бережно и уважительно: переводи их в живую энергию, интерес, естественный темп обучения и позитивный итог.',
  '5. Используй строго короткий дефис "-" с пробелами по краям вместо длинного тире.',
  '6. Выводи только чистый текст сообщения для мессенджера: без markdown-разметки, без заголовков, без списков с маркерами и без внешних кавычек вокруг ответа.',
  '7. Если указаны кибероны - органично упомяни их в конце. Если указана ссылка на проект - добавь ее обычным текстом без markdown-скобок.',
  '8. Если преподаватель передал свои черновые строчки или заметки - бережно сохрани все факты, имена и живой смысл из них, улучши формулировки, связность и тепло дополни сообщение до готового вида.',
  '9. Строго соблюдай выбранную длину:',
  '   - Коротко: 3-4 предложения, примерно 300-420 знаков.',
  '   - Стандарт: 5-6 предложений, примерно 500-700 знаков.',
  '   - Подробно: 2 небольших абзаца, примерно 750-1000 знаков.',
  '10. Строго соблюдай режим эмодзи:',
  '   - Без эмодзи: полностью чистый текст без единого эмодзи.',
  '   - Пару штук: ровно 1-2 уместных спокойных эмодзи на весь текст.',
  '',
  'Эталонные примеры тона и ритма:',
  '',
  'Эталон 1 (Режим: По уроку | Имя: Артем, Он | Тема: Roblox Studio, скрипты дверей | Теги: сделал сам без подсказок, придумал свою фишку | Деталь: сделал секретную дверь по паролю | Кибероны: 20 | Длина: Стандарт | Эмодзи: Без эмодзи):',
  'Добрый день! Хочу поделиться, как классно сегодня поработал Артем на занятии по Roblox Studio. Мы разбирались со скриптами для дверей, и он буквально с ходу уловил логику - основную часть собрал сам, даже без моих подсказок. А потом его так увлекло, что он пошел дальше и придумал секретную дверь, которая открывается только по кодовому слову. Получилось очень аккуратно и с душой. За старание и идею начислил ему 20 киберонов - отличный темп, так держать!',
  '',
  'Эталон 2 (Режим: По уроку | Имя: Алиса, Она | Тема: Python, черепашка | Теги: море энергии, пару раз отвлекался, но все доделал; подтолкнули на старте, дальше пошло бодро | Деталь: нарисовала разноцветную спираль | Длина: Коротко | Эмодзи: Пару штук):',
  'Здравствуйте! Алиса сегодня пришла с отличным зарядом энергии - в начале занятия ей хотелось поболтать с ребятами, а на первом шаге в Python мы вместе чуть-чуть раскрутили старт. Зато как только поймала ритм, ее уже было не остановить: доделала задание до конца и собрала яркую разноцветную спираль в черепашке 🎨 Очень приятно видеть, как она включается, когда появляется свой рисунок на экране!'
].join('\n');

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

function cleanString(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function cleanStringArray(value, maxItems, maxLen) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => item.trim().slice(0, maxLen));
}

function normalizePayload(body) {
  const src = body && typeof body === 'object' ? body : {};
  const action = src.action === 'improve' ? 'improve' : 'generate';
  const mode = ['lesson', 'module', 'student', 'group'].includes(src.mode) ? src.mode : 'lesson';
  const gender = src.gender === 'female' ? 'female' : 'male';
  const length = ['short', 'standard', 'detailed'].includes(src.length) ? src.length : 'standard';
  const emojiMode = src.emojiMode === 'few' ? 'few' : 'none';

  return {
    action,
    mode,
    studentName: cleanString(src.studentName, 60),
    gender,
    module: cleanString(src.module, 120),
    topic: cleanString(src.topic, 240),
    positiveTags: cleanStringArray(src.positiveTags, 10, 120),
    nuanceTags: cleanStringArray(src.nuanceTags, 8, 120),
    groupTags: cleanStringArray(src.groupTags, 10, 120),
    kiberons: cleanString(String(src.kiberons ?? ''), 12).replace(/[^\d]/g, ''),
    projectLink: cleanString(src.projectLink, 300),
    detail: cleanString(src.detail, 1200),
    draftText: cleanString(src.draftText, 2000),
    length,
    emojiMode,
    variationSeed: cleanString(src.variationSeed, 48),
    previousText: cleanString(src.previousText, 1600)
  };
}

function buildUserPrompt(input) {
  const modeMap = {
    lesson: 'По уроку (персональный отчет родителю об одном сегодняшнем занятии)',
    module: 'Итог модуля (теплый персональный итог по завершении целого учебного модуля, подчеркни пройденный путь и результат)',
    student: 'О ребенке (теплый персональный отзыв о ребенке в целом - без привязки к конкретному уроку или модулю; подчеркни сильные стороны, динамику, характер в работе и атмосферу в группе)',
    group: 'В общий чат (живой пост в общий родительский чат всей группы, обращение ко всем родителям)'
  };

  const lengthMap = {
    short: 'Коротко (3-4 предложения, примерно 300-420 знаков)',
    standard: 'Стандарт (5-6 предложений, примерно 500-700 знаков)',
    detailed: 'Подробно (2 небольших абзаца, примерно 750-1000 знаков)'
  };

  const emojiMap = {
    none: 'Без эмодзи (полностью чистый текст)',
    few: 'Пару штук (ровно 1-2 уместных спокойных эмодзи на весь текст)'
  };

  const lines = [
    `Режим: ${modeMap[input.mode]}`,
    `Длина: ${lengthMap[input.length]}`,
    `Эмодзи: ${emojiMap[input.emojiMode]}`
  ];

  if (input.mode !== 'group') {
    lines.push(`Имя ученика: ${input.studentName || 'Ученик'}`);
    lines.push(`Пол ученика: ${input.gender === 'female' ? 'Она (женский род)' : 'Он (мужской род)'}`);
  }

  if (input.mode !== 'student') {
    if (input.module) {
      lines.push(`Модуль: ${input.module}`);
    }
    if (input.topic) {
      lines.push(`Что делали на уроке: ${input.topic}`);
    }
  }

  if (input.mode === 'group') {
    if (input.groupTags.length > 0) {
      lines.push(`Динамика группы: ${input.groupTags.join('; ')}`);
    }
  } else {
    if (input.positiveTags.length > 0) {
      lines.push(`Что классно получилось: ${input.positiveTags.join('; ')}`);
    }
    if (input.nuanceTags.length > 0) {
      lines.push(`Мягкие нюансы (подать тепло и бережно): ${input.nuanceTags.join('; ')}`);
    }
  }

  if (input.action === 'improve' && input.draftText) {
    lines.push('Задача: бережно улучшить и дополнить черновые строчки преподавателя ниже, сохранив все факты, детали и живой смысл, превратив их в теплое цельное сообщение родителю.');
  }
  if (input.detail && input.detail !== input.draftText) {
    lines.push(`Живая деталь / заметки преподавателя: ${input.detail}`);
  }
  if (input.draftText) {
    lines.push('');
    lines.push('Черновые строчки преподавателя (сохрани факты и дополни бережно):');
    lines.push(input.draftText);
  }
  if (input.kiberons) {
    lines.push(`Кибероны: ${input.kiberons}`);
  }
  if (input.projectLink) {
    lines.push(`Ссылка на проект: ${input.projectLink}`);
  }

  if (input.previousText) {
    const styleHint = pickBySeed(
      [
        'Начни с другого приветствия и сделай акцент сначала на живой детали, а потом на теме.',
        'Построй рассказ в другом порядке - сначала общий настрой ребенка, затем конкретный результат.',
        'Напиши чуть более энергично и разговорно, другими словами и без повторения прошлых фраз.'
      ],
      input.variationSeed,
      0
    );
    lines.push('');
    lines.push(`Ниже прошлый вариант отчета. Пересобери сообщение заметно иначе, не повторяя формулировки. ${styleHint}`);
    lines.push(input.previousText);
  }

  return lines.join('\n');
}

function buildProviderChain() {
  const providers = [];

  if (process.env.MISTRAL_API_KEY && process.env.MISTRAL_API_KEY.trim()) {
    providers.push({
      id: 'mistral',
      type: 'openai-compatible',
      url: 'https://api.mistral.ai/v1/chat/completions',
      model: 'mistral-small-latest',
      apiKey: process.env.MISTRAL_API_KEY.trim(),
      timeoutMs: REQUEST_TIMEOUT_MS
    });
  }

  if (process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim()) {
    const groqKey = process.env.GROQ_API_KEY.trim();
    providers.push({
      id: 'groq-gpt-oss',
      type: 'openai-compatible',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      model: 'openai/gpt-oss-120b',
      apiKey: groqKey,
      timeoutMs: REQUEST_TIMEOUT_MS
    });
    providers.push({
      id: 'groq-qwen',
      type: 'openai-compatible',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      model: 'qwen/qwen3.8-27b',
      apiKey: groqKey,
      timeoutMs: REQUEST_TIMEOUT_MS
    });
  }

  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
    providers.push({
      id: 'gemini',
      type: 'gemini',
      url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      model: 'gemini-3.5-flash-lite',
      apiKey: process.env.GEMINI_API_KEY.trim(),
      timeoutMs: REQUEST_TIMEOUT_MS
    });
  }

  if (process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim()) {
    const openRouterKey = process.env.OPENROUTER_API_KEY.trim();
    const orHeaders = {
      'HTTP-Referer': 'https://kiberbaza-reports.vercel.app',
      'X-Title': 'KiberBaza Reports'
    };
    providers.push({
      id: 'openrouter',
      type: 'openai-compatible',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      model: 'openrouter/free',
      apiKey: openRouterKey,
      timeoutMs: 14000,
      extraHeaders: orHeaders,
      extraBody: {
        provider: {
          sort: 'latency'
        },
        reasoning: {
          effort: 'none',
          exclude: true
        }
      }
    });
    providers.push({
      id: 'openrouter-retry',
      type: 'openai-compatible',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      model: 'openrouter/free',
      apiKey: openRouterKey,
      timeoutMs: 18000,
      extraHeaders: orHeaders,
      extraBody: {
        provider: {
          sort: 'latency'
        }
      }
    });
  }

  return providers;
}

function extractOpenAIContent(data) {
  const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === 'string' ? part : part && typeof part.text === 'string' ? part.text : ''))
      .join('');
  }
  return '';
}

function extractGeminiContent(data) {
  const parts =
    data &&
    data.candidates &&
    data.candidates[0] &&
    data.candidates[0].content &&
    data.candidates[0].content.parts;

  if (!Array.isArray(parts)) return '';
  return parts
    .map((part) => (part && typeof part.text === 'string' ? part.text : ''))
    .join('');
}

async function callProvider(provider, userPrompt, isRegenerate) {
  const signal = AbortSignal.timeout(provider.timeoutMs || REQUEST_TIMEOUT_MS);
  const temperature = isRegenerate ? 0.95 : 0.8;

  if (provider.type === 'gemini') {
    const response = await fetch(provider.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': provider.apiKey
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }]
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }]
          }
        ],
        generationConfig: {
          temperature,
          maxOutputTokens: 900
        }
      }),
      signal
    });

    if (!response.ok) {
      throw new Error(`Provider ${provider.id} returned ${response.status}`);
    }

    const data = await response.json();
    const rawText = extractGeminiContent(data);
    if (!rawText || !rawText.trim()) {
      throw new Error(`Provider ${provider.id} returned empty text`);
    }
    return rawText;
  }

  const headers = Object.assign(
    {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`
    },
    provider.extraHeaders || {}
  );

  const bodyPayload = Object.assign(
    {
      model: provider.model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt }
      ],
      temperature,
      max_tokens: 1024
    },
    provider.extraBody || {}
  );

  const response = await fetch(provider.url, {
    method: 'POST',
    headers,
    body: JSON.stringify(bodyPayload),
    signal
  });

  if (!response.ok) {
    const errSnippet = await response.text().catch(() => '');
    throw new Error(`Provider ${provider.id} returned ${response.status}${errSnippet ? `: ${errSnippet.slice(0, 180)}` : ''}`);
  }

  const data = await response.json();
  const rawText = extractOpenAIContent(data);
  if (!rawText || !rawText.trim()) {
    throw new Error(`Provider ${provider.id} returned empty text`);
  }
  return rawText;
}

function hashSeed(seed) {
  const str = seed || '0';
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function pickBySeed(options, seed, offset) {
  return options[(hashSeed(seed) + offset) % options.length];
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

function buildFallbackReport(input) {
  const isFemale = input.gender === 'female';
  const seed = input.variationSeed || 'default';
  const emoji = input.emojiMode === 'few';

  if (input.action === 'improve' && input.draftText) {
    const greeting =
      input.mode === 'group'
        ? pickBySeed(['Добрый день, родители!', 'Здравствуйте, родители!'], seed, 0)
        : pickBySeed(['Добрый день!', 'Здравствуйте!'], seed, 0);
    const rawDraft = input.draftText.replace(/[\u2014\u2013\u2015]/g, '-').trim();
    const startsWithGreeting = /^(добрый|здравствуй|привет)/i.test(rawDraft);
    const capitalizedDraft = rawDraft ? rawDraft.charAt(0).toUpperCase() + rawDraft.slice(1) : '';
    const punctuated = /[.!?]$/.test(capitalizedDraft) ? capitalizedDraft : `${capitalizedDraft}.`;
    const lead = startsWithGreeting
      ? punctuated
      : input.mode === 'group'
      ? `${greeting} Делюсь впечатлениями о нашей группе: ${punctuated}`
      : input.studentName
      ? `${greeting} Хочу поделиться теплыми впечатлениями о том, как занимается ${input.studentName}. ${punctuated}`
      : `${greeting} ${punctuated}`;
    const linkPart = input.projectLink ? `Посмотреть проект можно по ссылке: ${input.projectLink}` : '';
    const kiberonsPart =
      input.kiberons && input.mode !== 'student'
        ? `За отличную работу начислили ${input.kiberons} киберонов.`
        : '';
    const closing = pickBySeed(
      [
        `Очень приятно видеть такой живой интерес и уверенный настрой - так держать!${emoji ? ' 👍' : ''}`,
        `С большим удовольствием занимаемся вместе - спасибо за поддержку дома!${emoji ? ' 💡' : ''}`
      ],
      seed,
      1
    );

    if (input.length === 'detailed') {
      const p2 = [kiberonsPart, linkPart, closing].filter(Boolean).join(' ');
      return sanitizeReportText(`${lead}\n\n${p2}`, input.emojiMode);
    }

    return sanitizeReportText([lead, kiberonsPart, linkPart, closing].filter(Boolean).join(' '), input.emojiMode);
  }

  const moduleMention = input.module ? ` по модулю «${input.module}»` : '';
  const topicText = input.topic
    ? input.topic
    : input.module
    ? `задачами из модуля «${input.module}»`
    : 'практическими задачами на уроке';

  if (input.mode === 'group') {
    const greeting = pickBySeed(
      ['Добрый день, родители!', 'Всем привет!', 'Здравствуйте, родители!'],
      seed,
      0
    );
    const intro = `${greeting} Делюсь новостями с нашего занятия${moduleMention} - сегодня с ребятами разбирали тему: ${topicText}.`;
    const tagsPart =
      input.groupTags.length > 0
        ? `В классе была отличная рабочая атмосфера: ${input.groupTags.slice(0, 3).join(', ')}.`
        : 'Ребята дружно включились в работу, задавали вопросы и довели свои проекты до результата.';
    const detailPart = input.detail ? `Из живых моментов урока: ${input.detail}.` : '';
    const kiberonsPart = input.kiberons
      ? `За отличную командную работу начислили ребятам по ${input.kiberons} киберонов.`
      : '';
    const linkPart = input.projectLink ? `Посмотреть результаты можно здесь: ${input.projectLink}` : '';
    const closing = pickBySeed(
      [
        `Спасибо вам за поддержку - группа идет в классном темпе!${emoji ? ' 👏' : ''}`,
        `Очень приятно видеть такой интерес у ребят - продолжаем в том же духе!${emoji ? ' 💻' : ''}`
      ],
      seed,
      1
    );

    if (input.length === 'short') {
      return sanitizeReportText(
        [intro, detailPart || tagsPart, linkPart, closing].filter(Boolean).join(' '),
        input.emojiMode
      );
    }

    if (input.length === 'detailed') {
      const p1 = [intro, tagsPart].filter(Boolean).join(' ');
      const p2 = [
        detailPart || 'Каждый успел попробовать свои идеи на практике и увидеть готовый результат на экране.',
        kiberonsPart,
        linkPart,
        closing
      ]
        .filter(Boolean)
        .join(' ');
      return sanitizeReportText(`${p1}\n\n${p2}`, input.emojiMode);
    }

    return sanitizeReportText(
      [intro, tagsPart, detailPart, kiberonsPart, linkPart, closing].filter(Boolean).join(' '),
      input.emojiMode
    );
  }

  const name = input.studentName || 'Ученик';
  const greeting = pickBySeed(['Добрый день!', 'Здравствуйте!'], seed, 0);
  const worked = isFemale ? 'поработала' : 'поработал';
  const passed = isFemale ? 'прошла' : 'прошел';
  const pron = isFemale ? 'она' : 'он';
  const got = isFemale ? 'получила' : 'получил';
  const positives = input.positiveTags.map((t) => adaptTagGender(t, isFemale));
  const nuances = input.nuanceTags.map((t) => adaptTagGender(t, isFemale));

  if (input.mode === 'student') {
    const generalIntro = pickBySeed(
      [
        `${greeting} Хочу поделиться теплыми впечатлениями о том, как занимается ${name}.`,
        `${greeting} Захотелось написать пару теплых слов про ${name} и то, как здорово идут занятия.`
      ],
      seed,
      0
    );
    const strengths =
      positives.length > 0
        ? `Очень приятно наблюдать за динамикой - ${pron} ${positives.slice(0, 2).join(' и ')}.`
        : `Видно, что ${name} с живым интересом приходит на занятия и чувствует себя в группе свободно.`;
    const softNote =
      nuances.length > 0
        ? `Отдельно хочется отметить рабочий ритм: ${nuances[0]} - это здорово помогает в задачах.`
        : '';
    const detailNote = input.detail ? `Из особенно классных моментов: ${input.detail}.` : '';
    const linkNote = input.projectLink ? `Посмотреть работы можно по ссылке: ${input.projectLink}` : '';
    const generalClosing = pickBySeed(
      [
        `С большим удовольствием занимаемся вместе - спасибо за поддержку дома!${emoji ? ' 👍' : ''}`,
        `Очень здорово видеть такой настрой и интерес к технологиям!${emoji ? ' 💡' : ''}`
      ],
      seed,
      2
    );

    if (input.length === 'short') {
      return sanitizeReportText(
        [generalIntro, strengths, detailNote || softNote, linkNote, generalClosing]
          .filter(Boolean)
          .slice(0, 4)
          .join(' '),
        input.emojiMode
      );
    }

    if (input.length === 'detailed') {
      const p1 = [generalIntro, strengths, softNote].filter(Boolean).join(' ');
      const p2 = [
        detailNote || `Приятно видеть, как ${name} с интересом пробует новое и спокойно чувствует себя среди ребят.`,
        linkNote,
        generalClosing
      ]
        .filter(Boolean)
        .join(' ');
      return sanitizeReportText(`${p1}\n\n${p2}`, input.emojiMode);
    }

    return sanitizeReportText(
      [generalIntro, strengths, softNote, detailNote, linkNote, generalClosing].filter(Boolean).join(' '),
      input.emojiMode
    );
  }

  const intro =
    input.mode === 'module'
      ? `${greeting} Мы завершили обучение${moduleMention}, и хочется отдельно похвалить, как здорово ${name} ${passed} этот этап.`
      : `${greeting} Хочу поделиться, как классно сегодня ${worked} ${name} на занятии${moduleMention}.`;

  const topicSentence =
    input.mode === 'module'
      ? `На финальной практике мы собирали и проверяли ${topicText}${
          positives.length > 0 ? ` - ${pron} ${positives.slice(0, 2).join(' и ')}` : ''
        }.`
      : `Мы разбирали тему «${topicText}»${
          positives.length > 0 ? ` - особенно порадовало, что ${pron} ${positives.slice(0, 2).join(' и ')}` : ''
        }.`;

  const nuanceSentence =
    nuances.length > 0
      ? `По настрою был живой рабочий ритм: ${nuances[0]} - в итоге все получилось уверенно и спокойно.`
      : '';

  const detailSentence = input.detail ? `Классная деталь сегодняшнего дня: ${input.detail}.` : '';
  const kiberonsSentence = input.kiberons
    ? `За старание и вовлеченность ${name} ${got} ${input.kiberons} киберонов.`
    : '';
  const linkSentence = input.projectLink ? `Посмотреть проект можно по ссылке: ${input.projectLink}` : '';

  const closing = pickBySeed(
    [
      `Очень приятно видеть такой интерес - отличный темп, так держать!${emoji ? ' 👍' : ''}`,
      `Здорово наблюдать, как растет уверенность от занятия к занятию!${emoji ? ' 💡' : ''}`
    ],
    seed,
    2
  );

  if (input.length === 'short') {
    return sanitizeReportText(
      [intro, topicSentence, detailSentence || nuanceSentence, kiberonsSentence, linkSentence, closing]
        .filter(Boolean)
        .slice(0, 5)
        .join(' '),
      input.emojiMode
    );
  }

  if (input.length === 'detailed') {
    const p1 = [intro, topicSentence, nuanceSentence].filter(Boolean).join(' ');
    const p2 = [
      detailSentence || `Видно, что ${name} с интересом проверяет свои идеи на практике и не боится пробовать новое.`,
      kiberonsSentence,
      linkSentence,
      closing
    ]
      .filter(Boolean)
      .join(' ');
    return sanitizeReportText(`${p1}\n\n${p2}`, input.emojiMode);
  }

  return sanitizeReportText(
    [intro, topicSentence, nuanceSentence, detailSentence, kiberonsSentence, linkSentence, closing]
      .filter(Boolean)
      .join(' '),
    input.emojiMode
  );
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body);
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (_) {
    res.status(400).json({ error: 'Invalid JSON body' });
    return;
  }

  const input = normalizePayload(body);
  const providers = buildProviderChain();

  if (providers.length === 0) {
    res.status(200).json({
      text: buildFallbackReport(input),
      provider: 'local-fallback',
      isFallback: true,
      fallbackReason: 'no_keys'
    });
    return;
  }

  const userPrompt = buildUserPrompt(input);
  const isRegenerate = Boolean(input.previousText);

  for (const provider of providers) {
    try {
      const rawText = await callProvider(provider, userPrompt, isRegenerate);
      const cleanText = sanitizeReportText(rawText, input.emojiMode);
      if (!cleanText) {
        continue;
      }

      res.status(200).json({
        text: cleanText,
        provider: provider.id,
        isFallback: false
      });
      return;
    } catch (err) {
      console.warn(`[generate] provider ${provider.id} failed:`, err && err.message ? err.message : 'error');
    }
  }

  res.status(200).json({
    text: buildFallbackReport(input),
    provider: 'local-fallback',
    isFallback: true,
    fallbackReason: 'providers_unavailable'
  });
}

handler.sanitizeReportText = sanitizeReportText;
handler.buildFallbackReport = buildFallbackReport;
handler.buildProviderChain = buildProviderChain;

module.exports = handler;
