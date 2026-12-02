'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const check = require('./api/check');
const html = fs.readFileSync(path.join(__dirname,'index.html'));
const port = Number(process.env.PORT || 3000);
http.createServer((req,res)=>{
 if(new URL(req.url, 'http://localhost').pathname==='/api/check') return check(req,res);
 if(req.method!=='GET'||new URL(req.url,'http://localhost').pathname!=='/') {res.writeHead(404);res.end('Not found');return}
 res.writeHead(200,{'content-type':'text/html; charset=utf-8','x-content-type-options':'nosniff'});
 res.end(html);
}).listen(port,'127.0.0.1',()=>console.log('LDN Crypto Shield running on localhost:'+port));
