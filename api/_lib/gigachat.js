'use strict';

const https = require('https');
const crypto = require('crypto');

const OAUTH_URL = 'https://ngw.devices.sberbank.ru:9443/api/v2/oauth';
const CHAT_URL_PRIMARY = 'https://api.giga.chat/v1/chat/completions';
const CHAT_URL_LEGACY = 'https://gigachat.devices.sberbank.ru/api/v1/chat/completions';

// Scoped agent for Sberbank endpoints signed by Russian MinTsifry CA
const sberHttpsAgent = new https.Agent({
  keepAlive: true,
  rejectUnauthorized: false
});

let cachedToken = null;
let cachedExpiresAt = 0;

function httpsRequest(urlStr, options, bodyStr, timeoutMs) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlStr);
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: parsed.pathname + parsed.search,
        method: options.method || 'POST',
        headers: options.headers || {},
        agent: sberHttpsAgent,
        timeout: timeoutMs || 15000
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({ status: res.statusCode || 0, text });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('GigaChat request timeout'));
    });
    req.on('error', reject);
    if (bodyStr) {
      req.write(bodyStr);
    }
    req.end();
  });
}

async function getAccessToken(authKey, scope, timeoutMs) {
  const now = Date.now();
  if (cachedToken && cachedExpiresAt > now + 60000) {
    return cachedToken;
  }

  const cleanAuth = String(authKey || '')
    .trim()
    .replace(/^Basic\s+/i, '');
  const formBody = `scope=${encodeURIComponent(scope || 'GIGACHAT_API_PERS')}`;

  const res = await httpsRequest(
    OAUTH_URL,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
        RqUID: crypto.randomUUID(),
        Authorization: `Basic ${cleanAuth}`,
        'Content-Length': Buffer.byteLength(formBody)
      }
    },
    formBody,
    Math.min(timeoutMs || 15000, 10000)
  );

  if (res.status < 200 || res.status >= 300) {
    throw new Error(`GigaChat OAuth returned ${res.status}: ${res.text.slice(0, 140)}`);
  }

  const data = JSON.parse(res.text);
  if (!data || !data.access_token) {
    throw new Error('GigaChat OAuth returned no access_token');
  }

  cachedToken = data.access_token;
  cachedExpiresAt = typeof data.expires_at === 'number' ? data.expires_at : now + 25 * 60 * 1000;
  return cachedToken;
}

async function callGigaChat(provider, systemPrompt, userPrompt, sampling) {
  const timeoutMs = provider.timeoutMs || 18000;
  const token = await getAccessToken(provider.apiKey, provider.scope, timeoutMs);

  const payloadStr = JSON.stringify({
    model: provider.model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature: sampling.temperature,
    top_p: sampling.topP,
    max_tokens: sampling.maxTokens,
    stream: false
  });

  const endpoints = [provider.url || CHAT_URL_PRIMARY, CHAT_URL_LEGACY];
  let lastErr = null;

  for (const endpoint of endpoints) {
    try {
      let res = await httpsRequest(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'Content-Length': Buffer.byteLength(payloadStr)
          }
        },
        payloadStr,
        timeoutMs
      );

      // Handle 401 token expiry or 429 single-stream contention with one polite retry
      if (res.status === 401) {
        cachedToken = null;
        cachedExpiresAt = 0;
        const freshToken = await getAccessToken(provider.apiKey, provider.scope, timeoutMs);
        res = await httpsRequest(
          endpoint,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              Authorization: `Bearer ${freshToken}`,
              'Content-Length': Buffer.byteLength(payloadStr)
            }
          },
          payloadStr,
          timeoutMs
        );
      } else if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 1200));
        res = await httpsRequest(
          endpoint,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              Authorization: `Bearer ${token}`,
              'Content-Length': Buffer.byteLength(payloadStr)
            }
          },
          payloadStr,
          timeoutMs
        );
      }

      if (res.status < 200 || res.status >= 300) {
        lastErr = new Error(`Provider ${provider.id} returned ${res.status}: ${res.text.slice(0, 140)}`);
        continue;
      }

      const data = JSON.parse(res.text);
      const rawText =
        data &&
        data.choices &&
        data.choices[0] &&
        data.choices[0].message &&
        data.choices[0].message.content;

      if (!rawText || !String(rawText).trim()) {
        lastErr = new Error(`Provider ${provider.id} returned empty text`);
        continue;
      }

      const u = data && data.usage;
      const usage =
        u && typeof u === 'object'
          ? {
              promptTokens: typeof u.prompt_tokens === 'number' ? u.prompt_tokens : null,
              completionTokens: typeof u.completion_tokens === 'number' ? u.completion_tokens : null
            }
          : null;

      return { rawText: String(rawText), usage };
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr || new Error(`Provider ${provider.id} failed`);
}

module.exports = {
  callGigaChat,
  CHAT_URL_PRIMARY
};
