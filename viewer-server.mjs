import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const base=path.join(path.dirname(fileURLToPath(import.meta.url)),'vendor/spacedesk');
export function createViewer(){return http.createServer(async(req,res)=>{
 try{const url=new URL(req.url,'http://localhost');let relative=decodeURIComponent(url.pathname).replace(/^\/+/, '')||'index.html';
 const target=path.resolve(base,relative);if(!target.startsWith(base+path.sep)){res.writeHead(403);return res.end();}
 const data=await readFile(target);const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.gif':'image/gif','.ttf':'font/ttf','.ico':'image/x-icon'}[path.extname(target)]||'application/octet-stream';
 res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src ws://127.0.0.1:28252; frame-ancestors http://127.0.0.1:17839"});res.end(data);
 }catch{res.writeHead(404);res.end('Viewer-Datei nicht gefunden');}
});}
