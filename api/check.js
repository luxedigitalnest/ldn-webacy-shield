'use strict';
/**
 * LDN Crypto Shield — Webacy server-side proxy.
 * Official docs: https://docs.webacy.com/guides/dapp-browser-security
 * No key in client assets; no fallback fake risk scores.
 */
const BASE = 'https://api.webacy.com';
const CHAINS = new Set(['eth','base','bsc','polygon','arb']);
const ADDRESS = /^0x[a-fA-F0-9]{40}$/;
const LIMIT = 12;
const WINDOW_MS = 60_000;
// Defense-in-depth per warm instance; not a distributed limiter. Add a durable
// per-user quota / abuse defense before installing a paid API key.
const counters = new Map();

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader('content-type','application/json; charset=utf-8');
  res.setHeader('cache-control','no-store, max-age=0');
  res.setHeader('x-content-type-options','nosniff');
  res.end(JSON.stringify(payload));
}
function validate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return {error:'Invalid JSON object.'};
  if (body.kind === 'wallet') {
    if (typeof body.address !== 'string' || !ADDRESS.test(body.address)) return {error:'Invalid Ethereum-format address.'};
    if (!CHAINS.has(body.chain)) return {error:'Unsupported network.'};
    return {path:'/addresses/'+encodeURIComponent(body.address)+'?chain='+encodeURIComponent(body.chain), method:'GET'};
  }
  if (body.kind === 'url') {
    if (typeof body.url !== 'string' || body.url.length > 1000) return {error:'URL is missing or too long.'};
    let u; try {u = new URL(body.url)} catch {return {error:'Invalid URL.'}};
    if (!['http:','https:'].includes(u.protocol) || u.username || u.password) return {error:'Only public http(s) URLs without credentials are allowed.'};
    return {path:'/url/check', method:'POST',data:{url:u.toString()}};
  }
  return {error:'Unsupported scan type.'};
}
async function parseBody(req) {
  if (req.body !== undefined) return typeof req.body === 'string'? JSON.parse(req.body):req.body;
  let content = '';
  for await (const chunk of req) {
    content += chunk.toString('utf8');
    if (content.length > 4096) throw Error('Request too large.');
  }
  return JSON.parse(content);
}
function quota(ip) {
  const now=Date.now();
  if (counters.size>5000) counters.clear();
  const key=String(ip||'unknown').slice(0,128);
  const old=counters.get(key);
  if(!old||now-old.start>WINDOW_MS) {counters.set(key,{start:now,count:1});return true}
  if(old.count>=LIMIT)return false;
  old.count++;return true;
}
async function handler(req,res) {
  if(req.method==='GET') return send(res,200,{ok:true,configured:!!process.env.WEBACY_API_KEY,service:'LDN Crypto Shield',mode:'read-only'});
  if(req.method!=='POST') return send(res,405,{ok:false,error:'Method not allowed.'});
  const contentType=String(req.headers?.['content-type']||'');
  if(!contentType.toLowerCase().includes('application/json'))return send(res,415,{ok:false,error:'Send application/json.'});
  let body;try{body=await parseBody(req)}catch{return send(res,400,{ok:false,error:'Malformed JSON or request too large.'})}
  const scan=validate(body);
  if(scan.error)return send(res,400,{ok:false,error:scan.error});
  const key=process.env.WEBACY_API_KEY;
  if(!key)return send(res,503,{ok:false,error:'Live Webacy API is not configured. No risk determination was made.'});
  if(!quota(req.headers?.['x-forwarded-for']?.split(',')[0] || req.socket?.remoteAddress))return send(res,429,{ok:false,error:'Rate limit reached. Try again later.'});
  try {
    const response=await fetch(BASE+scan.path,{
      method:scan.method,
      headers:{'x-api-key':key,'accept':'application/json',...(scan.method==='POST'?{'content-type':'application/json'}:{})},
      body:scan.data?JSON.stringify(scan.data):undefined,
      signal:AbortSignal.timeout(9000),
      redirect:'error'
    });
    if(response.status===403)return send(res,403,{ok:false,error:'Webacy did not authorize this endpoint for the current API plan. No safety assessment was made.'});
    if(!response.ok)return send(res,502,{ok:false,error:'Risk provider temporarily unavailable ('+response.status+'). No assessment made.'});
    const raw=await response.text();
    if(raw.length>150000)return send(res,502,{ok:false,error:'Risk provider response exceeded safety limit.'});
    let data;try{data=JSON.parse(raw)}catch{return send(res,502,{ok:false,error:'Risk provider response was not valid JSON.'})}
    return send(res,200,{ok:true,provider:'Webacy',checkedAt:new Date().toISOString(),data});
  }catch{return send(res,502,{ok:false,error:'Risk provider request failed or timed out. No risk determination was made.'})}
}
module.exports=handler;
module.exports._validate=validate;
