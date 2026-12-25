/**
 * Unit tests for the Host analyze route.
 *
 * `index.js` is a plain ESM module whose `apply` is only called by the loader,
 * so importing it here exercises the pure helpers and `analyzeText` without a
 * Host. The model stream is injected through a fake `ctx`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANALYZE_PATH,
  analyzeText,
  apply,
  cleanReply,
  parseModelOutput,
} from '../index.js';

test('cleans one short reply', () => {
  assert.equal(cleanReply('发版'), '发版');
  assert.equal(cleanReply('「发版」。'), '发版');
  assert.equal(cleanReply('**继续修复**'), '继续修复');
  assert.equal(cleanReply('发版？'), '');
  assert.equal(cleanReply('@Quick-Command/'), '');
  assert.equal(cleanReply('无'), '');
  assert.equal(cleanReply('x'.repeat(41)), '');
});

test('parses one JSON reply, a bare reply, and several replies', () => {
  assert.deepEqual(parseModelOutput('{"reply":"发版"}'), ['发版']);
  assert.deepEqual(parseModelOutput('```json\n{"reply":"继续修复"}\n```'), [
    '继续修复',
  ]);
  assert.deepEqual(parseModelOutput('发版'), ['发版']);
  assert.deepEqual(parseModelOutput('{"reply":""}'), []);
  assert.deepEqual(parseModelOutput('{"reply": '), []);
  assert.deepEqual(parseModelOutput(''), []);
  assert.deepEqual(
    parseModelOutput('{"replies":["剪贴板兼容","多会话槽","命令定名"]}'),
    ['剪贴板兼容', '多会话槽', '命令定名'],
  );
});

test('caps the replies of a list at five and drops duplicates', () => {
  assert.deepEqual(
    parseModelOutput('{"replies":["改剪贴板","改会话槽","改剪贴板","","无"]}'),
    ['改剪贴板', '改会话槽'],
  );
  assert.deepEqual(parseModelOutput('{"replies":[]}'), []);
  assert.deepEqual(
    parseModelOutput('{"replies":["a1","a2","a3","a4","a5","a6"]}'),
    ['a1', 'a2', 'a3', 'a4', 'a5'],
  );
});

/** Build a Host context whose model streams the given chunks. */
const fakeCtx = (chunks, capture) => ({
  agentDefaultModel: {
    currentSelection: () => ({
      provider: 'deepseek-official',
      model: 'deepseek-chat',
    }),
  },
  llm: {
    stream(options) {
      capture.push(options);
      return (async function* generate() {
        for (const chunk of chunks) yield chunk;
      })();
    },
  },
});

test('analyzes through the default model route', async () => {
  const calls = [];
  const ctx = fakeCtx(
    [
      { type: 'text-delta', index: 0, text: '{"reply":"' },
      { type: 'text-delta', index: 0, text: '发版"}' },
      { type: 'finish', reason: { kind: 'stop' } },
    ],
    calls,
  );

  assert.deepEqual(
    await analyzeText(ctx, '没有打标签，也没有发版；需要发版时告诉我'),
    ['发版'],
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].provider, 'deepseek-official');
  assert.equal(calls[0].model, 'deepseek-chat');
  assert.equal(calls[0].messages[0].role, 'user');
  assert.match(calls[0].messages[0].content[0].text, /需要发版时告诉我/u);
  assert.match(calls[0].system, /Return only one JSON object/u);
  assert.match(calls[0].system, /replies/u);
  assert.equal(calls[0].maxTokens, 320);
});

test('returns every option the model lists', async () => {
  const calls = [];
  const ctx = fakeCtx(
    [
      {
        type: 'text-delta',
        index: 0,
        text: '{"replies":["剪贴板兼容","多会话槽","命令定名"]}',
      },
      { type: 'finish', reason: { kind: 'stop' } },
    ],
    calls,
  );
  assert.deepEqual(
    await analyzeText(ctx, '下一步按这个顺序：① 剪贴板兼容；② 多会话槽；③ 命令定名'),
    ['剪贴板兼容', '多会话槽', '命令定名'],
  );
});

test('falls back to no reply when the model asks for none', async () => {
  const calls = [];
  const ctx = fakeCtx(
    [
      { type: 'text-delta', index: 0, text: '{"replies":[]}' },
      { type: 'finish', reason: { kind: 'stop' } },
    ],
    calls,
  );
  assert.deepEqual(await analyzeText(ctx, '总结一下改动'), []);
});

test('rejects a failed model finish', async () => {
  const calls = [];
  const ctx = fakeCtx([{ type: 'finish', reason: { kind: 'error' } }], calls);
  await assert.rejects(() => analyzeText(ctx, '需要发版时告诉我'));
});

test('rejects an empty stream', async () => {
  const calls = [];
  const ctx = fakeCtx([], calls);
  assert.deepEqual(await analyzeText(ctx, '需要发版时告诉我'), []);
});

/** A post-admission request: the handler reads only method, headers and body. */
const fakeRequest = ({ method = 'POST', headers = {}, body = '' } = {}) => ({
  method,
  headers,
  async *[Symbol.asyncIterator]() {
    if (body) yield Buffer.from(body, 'utf8');
  },
});

/** A ServerResponse stand-in that records the status, headers and JSON body. */
const fakeResponse = () => {
  const headers = new Map();
  return {
    statusCode: 200,
    body: '',
    setHeader(name, value) {
      headers.set(String(name).toLowerCase(), value);
    },
    getHeader(name) {
      return headers.get(String(name).toLowerCase());
    },
    end(chunk = '') {
      this.body = chunk;
    },
  };
};

test('registers one authenticated route that serves an admitted request', async () => {
  const calls = [];
  const routes = [];
  const ctx = {
    ...fakeCtx(
      [
        { type: 'text-delta', index: 0, text: '{"replies":["继续修复"]}' },
        { type: 'finish', reason: { kind: 'stop' } },
      ],
      calls,
    ),
    webServer: {
      register(route) {
        routes.push(route);
        return () => {};
      },
    },
    effect(factory) {
      return factory();
    },
  };

  apply(ctx);
  assert.equal(routes.length, 1);
  const [route] = routes;
  assert.equal(route.kind, 'exact');
  assert.equal(route.path, ANALYZE_PATH);
  // WebServer admits the caller before the handler runs. The obsolete
  // connection.requestRejection() check is gone, so a host context without a
  // `connection` service still serves the route.
  assert.equal(route.auth, 'required');
  assert.equal(ctx.connection, undefined);

  const res = fakeResponse();
  await route.handler(
    fakeRequest({
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ text: '需要我继续修复的话说一声' }),
    }),
    res,
  );
  assert.equal(res.statusCode, 200);
  assert.match(res.getHeader('content-type'), /^application\/json/);
  assert.deepEqual(JSON.parse(res.body), {
    replies: ['继续修复'],
    reply: '继续修复',
  });
  assert.equal(calls.length, 1);
});

test('answers only POST application/json requests', async () => {
  const calls = [];
  const routes = [];
  const ctx = {
    ...fakeCtx([], calls),
    webServer: {
      register(route) {
        routes.push(route);
        return () => {};
      },
    },
    effect(factory) {
      return factory();
    },
  };
  apply(ctx);
  const [route] = routes;

  const get = fakeResponse();
  await route.handler(fakeRequest({ method: 'GET' }), get);
  assert.equal(get.statusCode, 405);
  assert.equal(get.getHeader('allow'), 'POST');

  const html = fakeResponse();
  await route.handler(
    fakeRequest({ headers: { 'content-type': 'text/plain' }, body: 'hi' }),
    html,
  );
  assert.equal(html.statusCode, 415);

  const empty = fakeResponse();
  await route.handler(
    fakeRequest({
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: '   ' }),
    }),
    empty,
  );
  assert.equal(empty.statusCode, 400);
  assert.deepEqual(JSON.parse(empty.body), { error: 'text-required' });
  assert.equal(calls.length, 0);
});
