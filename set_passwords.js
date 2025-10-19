const http = require('http');
const crypto = require('crypto');

// This must match the API_SECRET_TOKEN in server.js
const API_SECRET = 'your-very-secret-and-unique-token';

function sha(text){ return crypto.createHash('sha256').update(text,'utf8').digest('hex'); }

function postPassword(key, hash){
  return new Promise((resolve, reject)=>{
    const data = JSON.stringify({ key, hash });
    const opts = {
      hostname: 'localhost', port: 3000, path: '/api/passwords', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data), 'X-API-SECRET': API_SECRET }
    };
    const req = http.request(opts, res => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function getData(){
  return new Promise((resolve, reject)=>{
    const opts = { hostname: 'localhost', port: 3000, path: '/api/data', method: 'GET' };
    const req = http.request(opts, res => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

(async ()=>{
  try{
    const adminHash = sha('admin@123');
    const staffHash = sha('staff@123');
    console.log('adminHash =', adminHash);
    console.log('staffHash =', staffHash);

    const r1 = await postPassword('adminHash', adminHash);
    console.log('/api/passwords admin response:', r1.status, r1.body);
    const r2 = await postPassword('staffHash', staffHash);
    console.log('/api/passwords staff response:', r2.status, r2.body);

    const data = await getData();
    console.log('/api/data status:', data.status);
    try{ console.log('data body:', JSON.parse(data.body)); } catch(e){ console.log('data body (raw):', data.body); }
  }catch(err){ console.error('Error:', err); process.exitCode = 1; }
})();
