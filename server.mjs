import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root = new URL('./', import.meta.url);
const allowed = {'/':'index.html','/index.html':'index.html','/app.js':'app.js','/style.css':'style.css','/curriculum.js':'curriculum.js','/wolf.svg':'wolf.svg'};
http.createServer(async(req,res)=>{try {const name=allowed[new URL(req.url,'http://localhost').pathname];if(!name){res.writeHead(404);res.end('Not found');return;}const body=await readFile(fileURLToPath(new URL(name,root)));res.setHeader('Content-Type',name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.css')?'text/css':name.endsWith('.svg')?'image/svg+xml':'text/javascript');res.end(body);}catch{res.writeHead(500);res.end('Unable to load application');}}).listen(4173,'127.0.0.1',()=>console.log('Wolfway: http://localhost:4173'));
