// Loopback-only preview. Support byte ranges so TV seeks and resume work here too.
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(process.env.TV_WEB_ROOT || path.join(__dirname,'../..'));
const type = { '.js':'text/javascript', '.css':'text/css', '.html':'text/html', '.vtt':'text/vtt', '.svg':'image/svg+xml',
  '.jpg':'image/jpeg','.png':'image/png','.json':'application/json','.mp4':'video/mp4','.ttf':'font/ttf'};
http.createServer((req,res)=>{
  let name;
  try { name = decodeURIComponent(new URL(req.url,'http://localhost').pathname); }
  catch (_) { return res.writeHead(400).end(); }
  if (name === '/') name = '/index.html';
  const file = path.resolve(root,'.'+name);
  const dest = path.relative(root,file).split(path.sep).join('/');
  if(!/^(index\.html|icon\.png|(?:assets\/poc\/[\w./-]+|assets\/[\w./-]+|js\/[\w./-]+|css\/[\w./-]+))$/.test(dest) ||
     !type[path.extname(file)] || !['HEAD','GET'].includes(req.method)) return res.writeHead(404).end();
  fs.stat(file,(error,stat)=>{
    if (error || !stat.isFile()) return res.writeHead(404).end();
    let first = 0, last = stat.size-1;
    const range = (req.headers.range||'').match(/^bytes=(\d+)-(\d*)$/);
    if(range) {
      first = Number(range[1]);
      if(range[2]) last = Math.min(last,Number(range[2]));
      if(first>last) return res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end();
      res.setHeader('Content-Range','bytes '+first+'-'+last+'/'+stat.size);
    }
    res.writeHead(range ? 206 : 200,{'Content-Type':type[path.extname(file)],'Accept-Ranges':'bytes',
      'Content-Length':last-first+1,'Cache-Control':'no-store'});
    if(req.method==='HEAD') return res.end();
    const stream=fs.createReadStream(file,{start:first,end:last});
    res.on('close',()=>stream.destroy());
    stream.on('error',()=>res.destroy());
    stream.pipe(res);
  });
}).listen(8765,'127.0.0.1',()=>console.log('Preview http://127.0.0.1:8765'));
