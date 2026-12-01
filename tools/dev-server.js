// Minimal static server for local preview: node tools/dev-server.js
const fs = require('fs');
const http = require('http');
const path = require('path');
const root = path.resolve(__dirname, '..');
const contentTypes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png' };
http.createServer((request, response) => {
  const raw = decodeURIComponent((request.url || '/').split('?')[0]);
  const target = path.resolve(root, '.' + raw);
  if (!target.startsWith(root + path.sep) && target !== root) { response.writeHead(403).end(); return; }
  const file = fs.existsSync(target) && fs.statSync(target).isDirectory() ? path.join(target, 'index.html') : target;
  fs.readFile(file, (error, data) => {
    if (error) { response.writeHead(404).end('Not found'); return; }
    response.writeHead(200, { 'Content-Type': contentTypes[path.extname(file)] || 'application/octet-stream' });
    response.end(data);
  });
}).listen(8765, '127.0.0.1', () => console.log('http://127.0.0.1:8765/redesign/'));
