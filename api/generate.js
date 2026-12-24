'use strict';

const {
  STYLE_ANALYSIS_SYSTEM_PROMPT,
  buildSystemPrompt,
  buildUserPrompt,
  buildStyleAnalysisUserPrompt
} = require('./_lib/prompts.js');
const { buildFallbackReport, buildLocalStyleProfile } = require('./_lib/fallback.js');
const { callGigaChat, CHAT_URL_PRIMARY } = require('./_lib/gigachat.js');

const REQUEST_TIMEOUT_MS = 12000;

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

function extractFirstNameOnly(rawName) {
  const cleaned = cleanString(rawName, 60);
  if (!cleaned) return '';
  return cleaned.split(/\s+/)[0].replace(/[^a-zA-Zа-яА-ЯёЁ-]/g, '').slice(0, 32);
}

function stripSensitivePII(text) {
  return String(text || '')
    .replace(/\b[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, '[контакт]')
    .replace(/(?:\+?\d[\d\s()-]{8,}\d)/g, '[телефон]');
}

function normalizeStyleProfile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const keys = [
    'formality',
    'addressing',
    'greetings',
    'closings',
    'sentenceLength',
    'paragraphSize',
    'vocabulary',
    'emotionality',
    'emojiUsage',
    'signaturePhrases',
    'colloquialism',
    'praiseStyle',
    'difficultyStyle',
    'summary'
  ];
  const out = {};
  let hasAny = false;
  for (const key of keys) {
    const val = cleanString(raw[key], 240);
    if (val) {
      out[key] = val.replace(/[\u2014\u2013\u2015]/g, '-');
      hasAny = true;
    }
  }
  return hasAny ? out : null;
}

function normalizePayload(body) {
  const src = body && typeof body === 'object' ? body : {};
  let action = src.action;
  if (action === 'improve') {
    action = 'edit';
  }
  if (!['generate', 'regenerate', 'edit', 'edit_selection', 'analyze_style'].includes(action)) {
    action = 'generate';
  }

  const editAction = [
    'improve',
    'more_natural',
    'warmer',
    'more_restrained',
    'shorten',
    'expand',
    'simplify',
    'fix_errors',
    'rephrase',
    'less_praise',
    'keep_my_style'
  ].includes(src.editAction)
    ? src.editAction
    : 'improve';

  const mode = ['lesson', 'module', 'student', 'group'].includes(src.mode) ? src.mode : 'lesson';
  const gender = src.gender === 'female' ? 'female' : 'male';
  const tutorGender = ['male', 'female', 'neutral'].includes(src.tutorGender) ? src.tutorGender : 'neutral';
  const length = ['short', 'standard', 'detailed'].includes(src.length) ? src.length : 'standard';
  const tone = ['restrained', 'natural', 'warm', 'my_style'].includes(src.tone) ? src.tone : 'natural';

  let emojiMode = src.emojiMode;
  if (emojiMode === 'few') emojiMode = 'moderate';
  if (!['none', 'moderate', 'my_style'].includes(emojiMode)) {
    emojiMode = 'none';
  }

  const greeting = ['auto', 'zdravstvuyte', 'dobry_den', 'dobry_vecher', 'none', 'custom'].includes(src.greeting)
    ? src.greeting
    : 'auto';

  const groupOccasion = [
    'greeting',
    'module_start',
    'module_end',
    'open_lesson_prep',
    'open_lesson_summary',
    'congrats',
    'holiday',
    'certificates',
    'org',
    'reminder',
    'thanks',
    'custom'
  ].includes(src.groupOccasion)
    ? src.groupOccasion
    : 'custom';

  return {
    action,
    editAction,
    mode,
    studentName: extractFirstNameOnly(src.studentName),
    gender,
    tutorGender,
    module: cleanString(src.module, 120),
    topic: cleanString(src.topic, 300),
    tools: cleanString(src.tools, 180),
    projectName: cleanString(src.projectName, 180),
    groupOccasion,
    positiveTags: cleanStringArray(src.positiveTags, 18, 120),
    nuanceTags: cleanStringArray(src.nuanceTags, 14, 120),
    groupTags: cleanStringArray(src.groupTags, 12, 120),
    kiberons: cleanString(String(src.kiberons ?? ''), 12).replace(/[^\d]/g, ''),
    projectLink: cleanString(src.projectLink, 300),
    detail: cleanString(src.detail, 1800),
    draftText: cleanString(src.draftText, 2400),
    previousText: cleanString(src.previousText, 2400),
    selectionBefore: cleanString(src.selectionBefore, 1400),
    selectionText: cleanString(src.selectionText, 1000),
    selectionAfter: cleanString(src.selectionAfter, 1400),
    length,
    tone,
    emojiMode,
    greeting,
    customGreeting: cleanString(src.customGreeting, 80),
    useStyleProfile: Boolean(src.useStyleProfile),
    styleProfile: normalizeStyleProfile(src.styleProfile),
    recentPatterns: cleanStringArray(src.recentPatterns, 12, 120),
    styleSamples: cleanString(stripSensitivePII(src.styleSamples), 9000)
  };
}

function getSamplingConfig(input) {
  const tokensByLength =
    input.length === 'detailed' ? 1200 : input.length === 'short' ? 450 : 750;

  if (input.action === 'analyze_style') {
    return { temperature: 0.35, topP: 0.9, maxTokens: 900 };
  }
  if (input.action === 'edit' && input.editAction === 'fix_errors') {
    return { temperature: 0.25, topP: 0.9, maxTokens: 1100 };
  }
  if (
    input.action === 'edit_selection' ||
    (input.action === 'edit' && ['shorten', 'less_praise', 'more_restrained'].includes(input.editAction))
  ) {
    return { temperature: 0.48, topP: 0.9, maxTokens: 650 };
  }
  if (input.action === 'edit' && ['expand', 'warmer'].includes(input.editAction)) {
    return { temperature: 0.65, topP: 0.9, maxTokens: 1200 };
  }
  if (input.action === 'regenerate' || (input.action === 'edit' && input.editAction === 'rephrase')) {
    return { temperature: 0.72, topP: 0.9, maxTokens: tokensByLength };
  }
  const baseTemp = input.tone === 'restrained' ? 0.48 : input.tone === 'warm' ? 0.65 : 0.58;
  return { temperature: baseTemp, topP: 0.9, maxTokens: tokensByLength };
}

function buildProviderChain() {
  const providers = [];

  if (process.env.CLOUDRU_API_KEY && process.env.CLOUDRU_API_KEY.trim()) {
    const cloudRuKey = process.env.CLOUDRU_API_KEY.trim();
    const cloudRuModel = (process.env.CLOUDRU_MODEL || '').trim() || 'GigaChat/GigaChat-4-708B-A41';
    providers.push({
      id: 'cloudru-gigachat-4',
      type: 'openai-compatible',
      url: 'https://foundation-models.api.cloud.ru/v1/chat/completions',
      model: cloudRuModel,
      apiKey: cloudRuKey,
      timeoutMs: 28000,
      hedgeDelayMs: 6500,
      hedgeTimeoutMs: 22000,
      minMaxTokens: 2200,
      extraBody: {
        chat_template_kwargs: {
          reasoning: false
        }
      }
    });
  }

  if (process.env.GIGACHAT_AUTH_KEY && process.env.GIGACHAT_AUTH_KEY.trim()) {
    const gigaKey = process.env.GIGACHAT_AUTH_KEY.trim();
    const gigaScope = (process.env.GIGACHAT_SCOPE || 'GIGACHAT_API_PERS').trim();
    const customGigaModel = (process.env.GIGACHAT_MODEL || '').trim();
    const gigaModels = customGigaModel
      ? [customGigaModel, 'GigaChat-3-Ultra', 'GigaChat-2-Max', 'GigaChat-2-Pro', 'GigaChat-2']
      : ['GigaChat-3-Ultra', 'GigaChat-2-Max', 'GigaChat-2-Pro', 'GigaChat-2'];
    const seenGiga = new Set();
    for (const modelName of gigaModels) {
      if (seenGiga.has(modelName)) continue;
      seenGiga.add(modelName);
      providers.push({
        id: modelName.toLowerCase(),
        type: 'gigachat',
        url: CHAT_URL_PRIMARY,
        model: modelName,
        apiKey: gigaKey,
        scope: gigaScope,
        timeoutMs: 18000
      });
    }
  }

  if (
    process.env.YANDEX_API_KEY &&
    process.env.YANDEX_API_KEY.trim() &&
    process.env.YANDEX_FOLDER_ID &&
    process.env.YANDEX_FOLDER_ID.trim()
  ) {
    const yandexKey = process.env.YANDEX_API_KEY.trim();
    const folderId = process.env.YANDEX_FOLDER_ID.trim();
    const customModel = (process.env.YANDEX_MODEL || '').trim();
    const yandexHeaders = {
      'OpenAI-Project': folderId
    };
    providers.push({
      id: 'yandex-gpt',
      type: 'openai-compatible',
      url: 'https://ai.api.cloud.yandex.net/v1/chat/completions',
      model: customModel || `gpt://${folderId}/yandexgpt-5.1`,
      apiKey: yandexKey,
      timeoutMs: 15000,
      extraHeaders: yandexHeaders
    });
    providers.push({
      id: 'yandex-gpt-lite',
      type: 'openai-compatible',
      url: 'https://ai.api.cloud.yandex.net/v1/chat/completions',
      model: `gpt://${folderId}/yandexgpt-5-lite`,
      apiKey: yandexKey,
      timeoutMs: 15000,
      extraHeaders: yandexHeaders
    });
  }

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
  const content =
    data &&
    data.choices &&
    data.choices[0] &&
    data.choices[0].message &&
    data.choices[0].message.content;

  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === 'string' ? part : part && typeof part.text === 'string' ? part.text : ''))
      .join('');
  }
  return '';
}

function extractOpenAIUsage(data) {
  const u = data && data.usage;
  if (!u || typeof u !== 'object') return null;
  return {
    promptTokens: typeof u.prompt_tokens === 'number' ? u.prompt_tokens : null,
    completionTokens: typeof u.completion_tokens === 'number' ? u.completion_tokens : null
  };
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
    .filter((part) => part && !part.thought && typeof part.text === 'string')
    .map((part) => part.text)
    .join('');
}

function extractGeminiUsage(data) {
  const u = data && data.usageMetadata;
  if (!u || typeof u !== 'object') return null;
  return {
    promptTokens: typeof u.promptTokenCount === 'number' ? u.promptTokenCount : null,
    completionTokens: typeof u.candidatesTokenCount === 'number' ? u.candidatesTokenCount : null
  };
}

async function callSingleProviderAttempt(provider, systemPrompt, userPrompt, sampling, externalSignal, timeoutOverrideMs) {
  if (provider.type === 'gigachat') {
    return callGigaChat(provider, systemPrompt, userPrompt, sampling);
  }

  const controller = new AbortController();
  const timeoutMs = timeoutOverrideMs || provider.timeoutMs || REQUEST_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(new Error('The operation was aborted due to timeout')), timeoutMs);
  const onExternalAbort = () => controller.abort(new Error('Aborted by faster hedged attempt'));
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      throw new Error('Aborted before start');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    if (provider.type === 'gemini') {
      const response = await fetch(provider.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': provider.apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }]
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: userPrompt }]
            }
          ],
          generationConfig: {
            temperature: sampling.temperature,
            topP: sampling.topP,
            maxOutputTokens: Math.max(1000, sampling.maxTokens),
            thinkingConfig: {
              thinkingLevel: 'minimal'
            }
          }
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`Provider ${provider.id} returned ${response.status}`);
      }

      const data = await response.json();
      const rawText = extractGeminiContent(data);
      if (!rawText || !rawText.trim()) {
        throw new Error(`Provider ${provider.id} returned empty text`);
      }
      return { rawText, usage: extractGeminiUsage(data) };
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
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: sampling.temperature,
        top_p: sampling.topP,
        max_tokens: provider.minMaxTokens
          ? Math.max(sampling.maxTokens, provider.minMaxTokens)
          : sampling.maxTokens
      },
      provider.extraBody || {}
    );

    const response = await fetch(provider.url, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyPayload),
      signal: controller.signal
    });

    if (!response.ok) {
      const errSnippet = typeof response.text === 'function' ? await response.text().catch(() => '') : '';
      throw new Error(
        `Provider ${provider.id} returned ${response.status}${errSnippet ? `: ${errSnippet.slice(0, 140)}` : ''}`
      );
    }

    const data = await response.json();
    const rawText = extractOpenAIContent(data);
    if (!rawText || !rawText.trim()) {
      const finishReason =
        data && data.choices && data.choices[0] && data.choices[0].finish_reason
          ? data.choices[0].finish_reason
          : 'unknown';
      throw new Error(`Provider ${provider.id} returned empty text (finish_reason=${finishReason})`);
    }
    return { rawText, usage: extractOpenAIUsage(data) };
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

async function callProvider(provider, systemPrompt, userPrompt, sampling) {
  if (provider.retryDelayMs) {
    await new Promise((resolve) => setTimeout(resolve, provider.retryDelayMs));
  }

  if (!provider.hedgeDelayMs) {
    return callSingleProviderAttempt(provider, systemPrompt, userPrompt, sampling, null, provider.timeoutMs);
  }

  // Hedged request: start second parallel attempt if first is slow or fails fast, take first winner
  return new Promise((resolve, reject) => {
    const c1 = new AbortController();
    const c2 = new AbortController();
    let settled = false;
    let secondStarted = false;
    let failures = 0;
    let lastErr = null;
    let hedgeTimer = null;

    const cleanup = () => {
      if (hedgeTimer) {
        clearTimeout(hedgeTimer);
        hedgeTimer = null;
      }
    };

    const onSuccess = (res, loserController) => {
      if (settled) return;
      settled = true;
      cleanup();
      try {
        loserController.abort();
      } catch (_) {}
      resolve(res);
    };

    const onFailure = (err) => {
      if (settled) return;
      lastErr = err;
      failures += 1;
      if (!secondStarted) {
        cleanup();
        startSecond();
        return;
      }
      if (failures >= 2) {
        settled = true;
        cleanup();
        reject(lastErr || new Error(`Provider ${provider.id} failed`));
      }
    };

    const startSecond = () => {
      if (settled || secondStarted) return;
      secondStarted = true;
      callSingleProviderAttempt(
        provider,
        systemPrompt,
        userPrompt,
        sampling,
        c2.signal,
        provider.hedgeTimeoutMs || provider.timeoutMs
      )
        .then((res) => onSuccess(res, c1))
        .catch(onFailure);
    };

    hedgeTimer = setTimeout(startSecond, provider.hedgeDelayMs);

    callSingleProviderAttempt(provider, systemPrompt, userPrompt, sampling, c1.signal, provider.timeoutMs)
      .then((res) => onSuccess(res, c2))
      .catch(onFailure);
  });
}

function parseStyleProfileJson(rawText) {
  if (typeof rawText !== 'string') return null;
  let trimmed = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    trimmed = fenceMatch[1].trim();
  }
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(trimmed.slice(start, end + 1));
    return normalizeStyleProfile(parsed);
  } catch (_) {
    return null;
  }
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

  const startedAt = Date.now();
  const input = normalizePayload(body);
  const providers = buildProviderChain();
  const sampling = getSamplingConfig(input);

  if (input.action === 'analyze_style') {
    if (!input.styleSamples) {
      res.status(400).json({ error: 'Empty style samples' });
      return;
    }

    if (providers.length === 0) {
      res.status(200).json({
        profile: buildLocalStyleProfile(input.styleSamples),
        provider: 'local-fallback',
        isFallback: true,
        fallbackReason: 'no_keys',
        latencyMs: Date.now() - startedAt
      });
      return;
    }

    const userPrompt = buildStyleAnalysisUserPrompt(input.styleSamples);
    for (const provider of providers) {
      try {
        const result = await callProvider(provider, STYLE_ANALYSIS_SYSTEM_PROMPT, userPrompt, sampling);
        const profile = parseStyleProfileJson(result.rawText);
        if (!profile) continue;
        res.status(200).json({
          profile,
          provider: provider.id,
          isFallback: false,
          usage: result.usage,
          latencyMs: Date.now() - startedAt
        });
        return;
      } catch (err) {
        console.warn(`[generate:style] provider ${provider.id} failed:`, err && err.message ? err.message : 'error');
      }
    }

    res.status(200).json({
      profile: buildLocalStyleProfile(input.styleSamples),
      provider: 'local-fallback',
      isFallback: true,
      fallbackReason: 'providers_unavailable',
      latencyMs: Date.now() - startedAt
    });
    return;
  }

  if (providers.length === 0) {
    res.status(200).json({
      text: buildFallbackReport(input, sanitizeReportText),
      provider: 'local-fallback',
      isFallback: true,
      fallbackReason: 'no_keys',
      latencyMs: Date.now() - startedAt
    });
    return;
  }

  const systemPrompt = buildSystemPrompt(input);
  const userPrompt = buildUserPrompt(input);

  for (const provider of providers) {
    try {
      const result = await callProvider(provider, systemPrompt, userPrompt, sampling);
      const cleanText = sanitizeReportText(result.rawText, input.emojiMode);
      if (!cleanText) continue;

      res.status(200).json({
        text: cleanText,
        provider: provider.id,
        isFallback: false,
        usage: result.usage,
        latencyMs: Date.now() - startedAt
      });
      return;
    } catch (err) {
      console.warn(`[generate] provider ${provider.id} failed:`, err && err.message ? err.message : 'error');
    }
  }

  res.status(200).json({
    text: buildFallbackReport(input, sanitizeReportText),
    provider: 'local-fallback',
    isFallback: true,
    fallbackReason: 'providers_unavailable',
    latencyMs: Date.now() - startedAt
  });
}

handler.sanitizeReportText = sanitizeReportText;
handler.normalizePayload = normalizePayload;
handler.buildProviderChain = buildProviderChain;
handler.buildSystemPrompt = buildSystemPrompt;
handler.buildUserPrompt = buildUserPrompt;
handler.buildFallbackReport = (input) => buildFallbackReport(input, sanitizeReportText);
handler.buildLocalStyleProfile = buildLocalStyleProfile;
handler.extractFirstNameOnly = extractFirstNameOnly;
handler.stripSensitivePII = stripSensitivePII;

module.exports = handler;
