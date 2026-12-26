import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const port = 4177;
const appFiles = [
  'index.html', 'style.css', 'main.mjs', 'ui.mjs', 'guest.mjs', 'desk.mjs',
  'reply.mjs', 'model.mjs', 'rules.mjs', 'storage.mjs', 'key.svg',
  'stays-model.mjs', 'stays-controller.mjs', 'stays-guest.mjs', 'stays-owner.mjs',
  'stays.css', 'stays-guest.css', 'stays-owner.css'
];
const paths = new Map([
  ['/', 'app/index.html'],
  ...appFiles.map(file => ['/' + file, 'app/' + file]),
  ['/assets/motel.svg', 'assets/motel.svg'],
  ...['motel', 'queen', 'twin', 'family'].map(image => ['/assets/stay-' + image + '.webp', 'assets/stay-' + image + '.webp']),
  ['/demo/guests.json', 'demo/guests.json']
]);
const types = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  json: 'application/json; charset=utf-8'
};

export function createAppServer() {
  return createServer(async (request, response) => {
    const file = paths.get(request.url.split('?')[0]);
    if (!file || !['GET', 'HEAD'].includes(request.method) ||
        !['127.0.0.1', 'localhost'].includes(request.headers.host?.split(':')[0])) {
      response.writeHead(404).end('Not found');
      return;
    }
    try {
      const bytes = await readFile(new URL(file, import.meta.url));
      response.writeHead(200, {
        'Content-Type': types[file.split('.').pop()],
        'Content-Length': bytes.length,
        'Cache-Control': file === 'assets/motel.svg' ? 'private, max-age=3600' : 'no-store',
        'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff'
      });
      response.end(request.method === 'HEAD' ? undefined : bytes);
    } catch {
      response.writeHead(404).end('File unavailable');
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createAppServer().on('error', error => {
    console.error(error.code === 'EADDRINUSE'
      ? 'Port 4177 is occupied. Check if Staynote is already open at http://127.0.0.1:4177/.'
      : 'Could not start Staynote. ' + error.message);
    process.exitCode = 1;
  }).listen(port, '127.0.0.1', () => {
    console.log('Staynote is ready at http://127.0.0.1:' + port + '/  ·  Ctrl+C to stop.');
  });
}
