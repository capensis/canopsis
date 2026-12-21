import {
  maskSensitiveHttpData,
  maskSensitiveHttpHeaders,
  parseRawHttp,
  SENSITIVE_HTTP_VALUE_MASK,
} from '@/helpers/request';

describe('request helpers', () => {
  describe('maskSensitiveHttpData', () => {
    it('masks nested JSON credentials, including objects and arrays, without changing the source', () => {
      const body = JSON.stringify({
        username: 'user',
        password: 'password-secret',
        credentials: { username: 'user', password: 'nested-secret' },
        items: [{ accessToken: 'token-secret', id: 42 }, { 'client-secret': 'client-secret' }],
        optional: null,
      });
      const data = {
        startLine: 'POST /login HTTP/1.1',
        headers: { Authorization: 'Bearer header-secret', 'Content-Type': 'application/json' },
        body,
      };

      const result = maskSensitiveHttpData(data);

      expect(JSON.parse(result.body)).toEqual({
        username: 'user',
        password: SENSITIVE_HTTP_VALUE_MASK,
        credentials: SENSITIVE_HTTP_VALUE_MASK,
        items: [
          { accessToken: SENSITIVE_HTTP_VALUE_MASK, id: 42 },
          { 'client-secret': SENSITIVE_HTTP_VALUE_MASK },
        ],
        optional: null,
      });
      expect(result.headers.Authorization).toBe(SENSITIVE_HTTP_VALUE_MASK);
      expect(data.body).toBe(body);
      expect(data.headers.Authorization).toBe('Bearer header-secret');
    });

    it('masks repeated and encoded form credentials while preserving other fields', () => {
      const data = {
        headers: { 'content-type': 'Application/X-Www-Form-Urlencoded; charset=UTF-8' },
        body: 'grant_type=refresh_token&refresh_token=secret%2Bvalue&refresh_token=another'
          + '&client%5Fsecret=secret&api%2Dkey=key&scope=read+write&state=a%2Bb%3Dc',
      };

      const result = maskSensitiveHttpData(data);

      expect(Array.from(new URLSearchParams(result.body))).toEqual([
        ['grant_type', 'refresh_token'],
        ['refresh_token', '********'],
        ['refresh_token', '********'],
        ['client_secret', '********'],
        ['api-key', '********'],
        ['scope', 'read write'],
        ['state', 'a+b=c'],
      ]);
      expect(data.body).toContain('secret%2Bvalue');
    });

    it('masks credentials after decoding a chunked body', () => {
      const body = 'refresh_token=secret';
      const parsed = parseRawHttp([
        'POST /api/o/token/ HTTP/1.1',
        'Content-Type: application/x-www-form-urlencoded',
        'Transfer-Encoding: chunked',
        '',
        body.length.toString(16),
        body,
        '0',
        '',
        '',
      ].join('\r\n'));

      expect(maskSensitiveHttpData(parsed).body).toBe('refresh_token=********');
    });

    it.each([
      ['', {}],
      ['Connection failed', { 'Content-Type': 'text/plain' }],
      ['{ "id": 42 }', { 'Content-Type': 'application/json' }],
      ['null', {}],
    ])('handles empty, non-sensitive, and malformed bodies: %s', (body, headers) => {
      const result = maskSensitiveHttpData({ body, headers });

      expect(result.body).toBe(body);
    });

    it('handles malformed percent escapes without exposing adjacent credentials', () => {
      const result = maskSensitiveHttpData({
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'broken%=value&refresh_token=secret',
      });

      expect(Array.from(new URLSearchParams(result.body))).toEqual([
        ['broken%', 'value'],
        ['refresh_token', '********'],
      ]);
    });

    it('masks sensitive values regardless of their JSON type or key spelling', () => {
      const result = maskSensitiveHttpData({
        headers: { Authorization: ['first-secret', 'second-secret'] },
        body: JSON.stringify({ api_key: 123, PRIVATE_KEY: null, nested: [{ 'access-token': true }] }),
      });

      expect(result.headers.Authorization).toBe('********');
      expect(JSON.parse(result.body)).toEqual({
        api_key: '********',
        PRIVATE_KEY: '********',
        nested: [{ 'access-token': '********' }],
      });
    });
  });

  describe('maskSensitiveHttpHeaders', () => {
    it('masks sensitive headers without changing the request line or body', () => {
      const body = JSON.stringify({
        password: 'body-secret',
        nested: {
          accessToken: 'body-token',
        },
      });
      const parsed = parseRawHttp([
        'POST /hooks?access_token=query-secret&visible=value HTTP/1.1',
        'Host: example.test',
        'Authorization: Bearer header-secret',
        'X-API-Key: api-key-secret',
        'Content-Type: application/json',
        '',
        body,
      ].join('\r\n'));

      const result = maskSensitiveHttpHeaders(parsed);

      expect(result.startLine).toBe(parsed.startLine);
      expect(result.headers).toEqual({
        Host: 'example.test',
        Authorization: SENSITIVE_HTTP_VALUE_MASK,
        'X-API-Key': SENSITIVE_HTTP_VALUE_MASK,
        'Content-Type': 'application/json',
      });
      expect(result.body).toBe(body);
    });

    it('does not mutate the parsed HTTP data', () => {
      const parsed = {
        startLine: 'HTTP/1.1 200 OK',
        headers: { Authorization: 'secret' },
        body: '{"token":"secret"}',
      };

      maskSensitiveHttpHeaders(parsed);

      expect(parsed).toEqual({
        startLine: 'HTTP/1.1 200 OK',
        headers: { Authorization: 'secret' },
        body: '{"token":"secret"}',
      });
    });
  });

  describe('parseRawHttp', () => {
    it('parses header names case-insensitively', () => {
      const result = parseRawHttp([
        'GET /health HTTP/1.1',
        'host: example.test',
        'transfer-encoding: chunked',
        '',
        '2',
        'OK',
        '0',
        '',
        '',
      ].join('\r\n'));

      expect(result.headers.host).toBe('example.test');
      expect(result.body).toBe('OK');
    });

    it('detects chunked encoding in repeated headers', () => {
      const result = parseRawHttp([
        'HTTP/1.1 200 OK',
        'Transfer-Encoding: gzip',
        'Transfer-Encoding: chunked',
        '',
        '2',
        'OK',
        '0',
        '',
        '',
      ].join('\r\n'));

      expect(result.body).toBe('OK');
    });

    it('preserves request bodies in dumps without Content-Length', () => {
      const body = '{"message":"first\r\n\r\nsecond"}';
      const result = parseRawHttp(`POST /job HTTP/1.1\r\nContent-Type: application/json\r\n\r\n${body}`);

      expect(result.startLine).toBe('POST /job HTTP/1.1');
      expect(result.body).toBe(body);
    });

    it('preserves repeated headers with different casing', () => {
      const result = parseRawHttp('HTTP/1.1 200 OK\r\nSet-Cookie: a=1\r\nset-cookie: b=2\r\n\r\n');

      expect(result.headers['Set-Cookie']).toEqual(['a=1', 'b=2']);
    });

    it('accepts escaped line separators', () => {
      const result = parseRawHttp('HTTP/1.1 200 OK\\r\\nContent-Type: text/plain\\r\\n\\r\\nOK');

      expect(result.body).toBe('OK');
      expect(result.headers['Content-Type']).toBe('text/plain');
    });

    it('handles UTF-8 chunk sizes, chunk extensions, and trailers', () => {
      const result = parseRawHttp([
        'HTTP/1.1 200 OK',
        'Transfer-Encoding: gzip, chunked',
        '',
        '6;name=value',
        'ток',
        '4',
        'ен',
        '0',
        'Trailer: value',
        '',
        '',
      ].join('\r\n'));

      expect(result.body).toBe('токен');
    });

    it('rejects incomplete chunked bodies', () => {
      expect(() => parseRawHttp('HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n5\r\nabc'))
        .toThrow('invalid state for EOF');
    });
  });
});
