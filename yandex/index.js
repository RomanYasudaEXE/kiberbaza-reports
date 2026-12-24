'use strict';

const generateHandler = require('./api/generate.js');

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json; charset=utf-8'
};

module.exports.handler = async function (event) {
  const method = (event && (event.httpMethod || (event.requestContext && event.requestContext.http && event.requestContext.http.method))) || 'POST';

  if (method === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: CORS_HEADERS,
      body: ''
    };
  }

  let rawBody = (event && event.body) || '';
  if (event && event.isBase64Encoded && typeof rawBody === 'string') {
    rawBody = Buffer.from(rawBody, 'base64').toString('utf8');
  }

  let statusCode = 200;
  let responseBody = '';
  const headers = Object.assign({}, CORS_HEADERS);

  const req = {
    method,
    body: rawBody
  };

  const res = {
    setHeader(k, v) {
      headers[k] = v;
    },
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      responseBody = JSON.stringify(data);
      return this;
    },
    end(chunk) {
      if (chunk !== undefined) {
        responseBody = typeof chunk === 'string' ? chunk : String(chunk);
      }
      return this;
    }
  };

  try {
    await generateHandler(req, res);
  } catch (err) {
    statusCode = 500;
    responseBody = JSON.stringify({ error: 'Internal server error' });
  }

  return {
    statusCode,
    headers,
    body: responseBody
  };
};
