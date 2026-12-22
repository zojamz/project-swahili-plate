const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

const routes = [
  { method:'POST', pattern:/^\/api\/requests$/, file:'./api/requests.js' },
  { method:'POST', pattern:/^\/api\/admin\/login$/, file:'./api/admin/login.js' },
  { method:'POST', pattern:/^\/api\/admin\/logout$/, file:'./api/admin/logout.js' },
  { method:'GET', pattern:/^\/api\/admin\/session$/, file:'./api/admin/session.js' },
  { method:'GET', pattern:/^\/api\/admin\/requests$/, file:'./api/admin/requests.js' },
  { method:'PATCH', pattern:/^\/api\/admin\/requests\/([^/]+)$/, file:'./api/admin/requests/[id].js', param:true },
];
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8' };

function reply(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', ...headers });
  res.end(body);
}

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 16_384) throw Object.assign(new Error('Request is too large.'), { status:413 });
  }
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { throw Object.assign(new Error('Invalid JSON body.'), { status:400 }); }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  for (const route of routes) {
    const match = route.pattern.exec(url.pathname);
    if (match && req.method === route.method) {
      try {
        const body = ['POST','PATCH'].includes(req.method) ? await readBody(req) : {};
        const response = {
          statusCode:200,
          status(code) { this.statusCode=code; return this; },
          setHeader(name,value) { res.setHeader(name,value); return this; },
          end(text) { reply(res,this.statusCode,text); },
        };
        req.body=body;
        req.query=route.param ? {id:decodeURIComponent(match[1])} : Object.fromEntries(url.searchParams);
        await require(route.file)(req,response);
      } catch (error) {
        reply(res,error.status||500,JSON.stringify({error:error.status?error.message:'Request failed.'}));
      }
      return;
    }
  }
  if (url.pathname.startsWith('/api/')) return reply(res,404,JSON.stringify({error:'Not found.'}));
  const requested = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  if (requested !== 'index.html' && requested !== 'admin.html') return reply(res,404,JSON.stringify({error:'Not found.'}));
  try {
    const file=await fs.readFile(path.join(__dirname,requested));
    res.writeHead(200,{'Content-Type':mime[path.extname(requested)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'DENY'});
    res.end(file);
  } catch { reply(res,404,JSON.stringify({error:'Not found.'})); }
});

const port=Number(process.env.PORT||3000);
server.listen(port,'0.0.0.0',()=>console.log(`Partly demo listening on ${port}`));
