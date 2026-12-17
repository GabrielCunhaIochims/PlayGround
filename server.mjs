import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const root = process.cwd();
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg'};
http.createServer(async (req,res)=>{
  try {
    const path = req.url === '/' ? '/index.html' : req.url.split('?')[0];
    const file = join(root, path);
    const data = await readFile(file);
    res.writeHead(200, {'Content-Type': types[extname(file)] || 'application/octet-stream'});
    res.end(data);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(3002, '0.0.0.0', ()=>console.log('Velocity Requiem running at http://localhost:3002'));
