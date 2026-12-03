const { test } = require('node:test');
const assert = require('node:assert/strict');
process.env.AUTH_SECRET = 'x'.repeat(40);
const session = require('./load-ts.cjs')('lib/session.ts');
const request = (headers = {}, method = 'GET') => new Request('https://example.test/api/x', { method, headers });

test('only same-site paths are kept as a return address', () => {
 assert.equal(session.safeNext('/recettes/tarte?x=1'), '/recettes/tarte?x=1');
 for (const bad of [null, '', 'https://evil.test', '//evil.test', '/\\evil.test', 'recettes', '/a\nb']) assert.equal(session.safeNext(bad), '/');
});

test('a session cookie signed by the site identifies the visitor', async () => {
 const token = await session.createSessionToken({ uid: 'g-1', email: 'cook@example.com', name: 'Cook' });
 const cookie = `${session.SESSION_COOKIE}=${token}`;
 assert.deepEqual(await session.getSessionUser(request({ cookie })), { uid: 'g-1', email: 'cook@example.com', name: 'Cook' });
 assert.equal(await session.getSessionUser(request({ cookie: cookie.slice(0, -2) + 'xx' })), null);
 assert.equal(await session.getSessionUser(request()), null);
});

test('a state-changing request counts only from the site itself', async () => {
 const token = await session.createSessionToken({ uid: 'g-1', email: 'cook@example.com', name: '' });
 const cookie = `${session.SESSION_COOKIE}=${token}`;
 assert.equal(await session.getSessionUser(request({ cookie, host: 'example.test' }, 'POST')), null);
 assert.equal(await session.getSessionUser(request({ cookie, host: 'example.test', origin: 'https://evil.test' }, 'POST')), null);
 assert.equal((await session.getSessionUser(request({ cookie, host: 'example.test', origin: 'https://example.test' }, 'POST'))).uid, 'g-1');
});

test('a session signed with another secret is refused', async () => {
 const { SignJWT } = require('jose');
 const forged = await new SignJWT({ email: 'appcraft31@gmail.com' }).setProtectedHeader({ alg: 'HS256' }).setSubject('x').setIssuer('lesrecettesdenico').setExpirationTime('1d').sign(new TextEncoder().encode('y'.repeat(40)));
 assert.equal(await session.getSessionUser(request({ cookie: `${session.SESSION_COOKIE}=${forged}` })), null);
});
