import { Buffer } from 'buffer/index.js';

import { deepRedact } from '@hackylabs/deep-redact';
import { HTTPParser } from 'http-parser-js';
import { chunk, findKey, groupBy, isEqual } from 'lodash';

export const SENSITIVE_HTTP_VALUE_MASK = '********';

const redact = deepRedact({
  keys: [/api[\W_]*key|authorization|credential|cookie|password|passwd|private[\W_]*key|pwd|secret|signature|token/i],
  censor: SENSITIVE_HTTP_VALUE_MASK,
  types: ['string', 'number', 'boolean', 'object'],
  onBudgetExceeded: 'truncate',
});

/**
 * Reads an HTTP message using the library's standalone parser API.
 *
 * @param {string} raw
 * @param {'REQUEST'|'RESPONSE'} type
 * @param {boolean} [headersOnly=false]
 * @returns {{ headers: string[], body: string }}
 */
const parseHttpMessage = (raw, type, headersOnly = false) => {
  const parser = new HTTPParser(type);
  const bodyChunks = [];
  let headers = [];

  parser[HTTPParser.kOnHeadersComplete] = (info) => {
    headers = info.headers;

    return headersOnly ? 2 : undefined;
  };
  parser[HTTPParser.kOnBody] = (buffer, offset, length) => {
    bodyChunks.push(buffer.subarray(offset, offset + length));
  };

  const parseResult = parser.execute(Buffer.from(raw));

  if (parseResult instanceof Error) {
    throw parseResult;
  }

  const finishError = parser.finish();

  if (finishError) {
    throw finishError;
  }

  return { headers, body: Buffer.concat(bodyChunks).toString() };
};

/**
 * Parses an HTTP dump for display, including dumps without Content-Length.
 * Chunk framing is decoded by http-parser-js; repeated headers are preserved.
 *
 * @param {string} raw - Raw HTTP data (also supports escaped \\r\\n)
 * @returns {{ startLine: string, headers: Object, body: string }}
 */
export const parseRawHttp = (raw) => {
  const prepared = raw.replace(/\\r\\n/g, '\r\n');
  const separatorIndex = prepared.indexOf('\r\n\r\n');

  if (separatorIndex === -1) {
    throw new Error('Cannot find header/body separator');
  }

  const head = prepared.slice(0, separatorIndex);
  const type = head.startsWith('HTTP/') ? HTTPParser.RESPONSE : HTTPParser.REQUEST;
  const parsed = parseHttpMessage(`${head}\r\n\r\n`, type, true);
  const headerGroups = groupBy(chunk(parsed.headers, 2), ([name]) => name.toLowerCase());
  const headers = Object.fromEntries(Object.values(headerGroups).map(entries => [
    entries[0][0],
    entries.length === 1 ? entries[0][1] : entries.map(([, value]) => value),
  ]));
  let body = prepared.slice(separatorIndex + 4);

  if (headerGroups['transfer-encoding']?.some(([, value]) => /\bchunked\b/i.test(value))) {
    body = parseHttpMessage(
      `HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n${body}`,
      HTTPParser.RESPONSE,
    ).body;
  }

  return { startLine: head.split('\r\n')[0], headers, body };
};

/**
 * Returns a copy with sensitive HTTP headers masked for display.
 *
 * @param {Object} data
 * @returns {Object}
 */
export const maskSensitiveHttpHeaders = data => ({ ...data, headers: redact(data.headers) });

/**
 * Masks JSON and URL-encoded body fields using the same redaction policy as headers.
 *
 * @param {Object} data
 * @returns {string}
 */
const maskSensitiveHttpBody = ({ body, headers }) => {
  if (!body) {
    return body;
  }

  let json;

  try {
    json = JSON.parse(body);
  } catch {
    const contentTypeKey = findKey(headers, (value, key) => key.toLowerCase() === 'content-type');

    if (!String(headers?.[contentTypeKey]).toLowerCase().includes('application/x-www-form-urlencoded')) {
      return body;
    }

    const fields = Array.from(new URLSearchParams(body), ([key, value]) => [
      key,
      redact({ [key]: value })[key],
    ]);

    return new URLSearchParams(fields).toString();
  }

  const masked = redact(json);

  return isEqual(json, masked) ? body : JSON.stringify(masked);
};

/**
 * Returns HTTP data with sensitive headers and body fields masked for display and copying.
 *
 * @param {Object} data - Result returned by parseRawHttp
 * @returns {Object}
 */
export const maskSensitiveHttpData = data => ({
  ...maskSensitiveHttpHeaders(data),
  body: maskSensitiveHttpBody(data),
});
