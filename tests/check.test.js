'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const handler=require('../api/check');
function execute(method,body,headers={'content-type':'application/json'}){
 const res={statusCode:0,headers:{},setHeader(k,v){this.headers[k]=v},end(raw){this.value=JSON.parse(raw)}};
 return Promise.resolve(handler({method,body,headers,socket:{remoteAddress:'127.0.0.1'}},res)).then(()=>res);
}
test('validates EVM wallet format and network',()=>{
 assert.equal(handler._validate({kind:'wallet',address:'0x'+'a'.repeat(40),chain:'eth'}).method,'GET');
 assert.ok(handler._validate({kind:'wallet',address:'0x123',chain:'eth'}).error);
 assert.ok(handler._validate({kind:'wallet',address:'0x'+'a'.repeat(40),chain:'not-a-chain'}).error);
});
test('does not send credentials embedded in URL',()=>{
 assert.ok(handler._validate({kind:'url',url:'https://admin:pw@example.com'}).error);
 assert.ok(handler._validate({kind:'url',url:'file:///etc/passwd'}).error);
 assert.equal(handler._validate({kind:'url',url:'https://uniswap.org'}).method,'POST');
});
test('GET status reveals no secret and responds JSON',async()=>{
 const before=process.env.WEBACY_API_KEY; delete process.env.WEBACY_API_KEY;
 try{const r=await execute('GET',undefined,{});assert.equal(r.statusCode,200);assert.equal(r.value.configured,false);assert.equal(r.headers['cache-control'],'no-store, max-age=0')}finally{if(before)process.env.WEBACY_API_KEY=before}
});
test('unconfigured key yields explicit no-assessment result',async()=>{
 const before=process.env.WEBACY_API_KEY;delete process.env.WEBACY_API_KEY;
 try{const r=await execute('POST',{kind:'wallet',address:'0x'+'a'.repeat(40),chain:'eth'});assert.equal(r.statusCode,503);assert.equal(r.value.ok,false);assert.match(r.value.error,/No risk determination/)}finally{if(before)process.env.WEBACY_API_KEY=before}
});
test('invalid payload is blocked before hitting risk provider',async()=>{
 const r=await execute('POST',{kind:'wallet',address:'0x123',chain:'eth'});assert.equal(r.statusCode,400)
});
test('Webacy plan access denied is explained instead of fabricated risk',async()=>{
 const prev=process.env.WEBACY_API_KEY; const original=global.fetch;
 process.env.WEBACY_API_KEY='mock-key-test-only'; global.fetch=async()=>({ok:false,status:403});
 try{const r=await execute('POST',{kind:'url',url:'https://example.org'});assert.equal(r.statusCode,403);assert.equal(r.value.ok,false);assert.match(r.value.error,/did not authorize/)}
 finally{global.fetch=original;if(prev)process.env.WEBACY_API_KEY=prev;else delete process.env.WEBACY_API_KEY}
});
test('Webacy contract receives key server-side, returns source data without invented scores',async()=>{
 const prev=process.env.WEBACY_API_KEY;const old=global.fetch;process.env.WEBACY_API_KEY='mock-key-test-only';
 let req;global.fetch=async (url,options)=>{req={url,options};return {ok:true,text:async()=>JSON.stringify({riskScore:35,tags:['test-only']})}};
 try{const r=await execute('POST',{kind:'wallet',address:'0x'+'b'.repeat(40),chain:'base'});assert.equal(r.statusCode,200);assert.equal(r.value.provider,'Webacy');assert.equal(r.value.data.riskScore,35);assert.ok(req.url.includes('/addresses/0x'+'b'.repeat(40)+'?chain=base'));assert.equal(req.options.headers['x-api-key'],'mock-key-test-only');assert.doesNotMatch(JSON.stringify(r.value),/mock-key-test-only/)}finally{global.fetch=old;if(prev)process.env.WEBACY_API_KEY=prev;else delete process.env.WEBACY_API_KEY}
});
