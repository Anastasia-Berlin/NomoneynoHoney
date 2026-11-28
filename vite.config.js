import { resolve } from 'node:path';
import { readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const root = import.meta.dirname;
const servicePages = existsSync(resolve(root, 'services'))
  ? Object.fromEntries(readdirSync(resolve(root, 'services')).filter((f) => f.endsWith('.html')).map((f) => [`service-${f.slice(0, -5)}`, resolve(root, 'services', f)]))
  : {};

// Nur im Entwicklungsmodus: nimmt Standbilder aus der 3D-Welt entgegen und legt sie unter public/shots ab
const shotSaver = {
  name: 'shot-saver',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__shot', (req, res) => {
      const name = new URL(req.url, 'http://x').searchParams.get('name') ?? '';
      if (req.method !== 'POST' || !/^[a-z0-9-]+$/.test(name)) { res.statusCode = 400; return res.end('bad request'); }
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const data = Buffer.concat(chunks).toString().replace(/^data:image\/\w+;base64,/, '');
        mkdirSync(resolve(root, 'public/shots'), { recursive: true });
        writeFileSync(resolve(root, 'public/shots', `${name}.jpg`), Buffer.from(data, 'base64'));
        res.end('ok');
      });
    });
  },
};

export default {
  plugins: [shotSaver],
  build: { rollupOptions: { input: { main: resolve(root, 'index.html'), ...servicePages } } },
};
