import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../server.mjs';

test('Only serve local application resources and read-only sample files', async t => {
  const server = createAppServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port;
  const home = await fetch(url);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-security-policy'), /connect-src 'self'/);
  assert.match(await home.text(), /Staynote/);
  for (const file of ['/key.svg', '/style.css', '/demo/guests.json', '/assets/motel.svg']) {
    const res = await fetch(url + file, { method: 'HEAD' });
    assert.equal(res.status, 200, file);
  }
  for (const file of ['/stays-controller.mjs', '/stays-guest.mjs', '/stays-owner.mjs', '/stays-model.mjs',
    '/stays.css', '/stays-guest.css', '/stays-owner.css', '/assets/stay-motel.webp', '/assets/stay-queen.webp']) {
    assert.equal((await fetch(url + file, { method: 'HEAD' })).status, 200, file);
  }
  for (const path of ['/app/PROGRESS.md', '/design/guest.svg', '/tests.md', '/server.mjs', '/demo/', '/missing']) {
    assert.equal((await fetch(url + path)).status, 404, path);
  }
  assert.equal((await fetch(url, { method: 'POST' })).status, 404);
});
