import { createServer } from 'node:http';
import { createHash,timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { detail,queryInput,search } from './archive.mjs';

const hash=(value)=>createHash('sha256').update(value).digest();
export function api(key,services={detail,search}) {
  if(!/^[a-f0-9]{64}$/.test(key??'')) throw new Error('Set a valid PAPERS_KEY.');
  const expected=hash('Bearer '+key);
  return createServer({headersTimeout:5000,requestTimeout:12000},async(req,res)=>{
    function send(status,value) {
      if(res.destroyed) return;
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff'});
      res.end(JSON.stringify(value));
    }
    try {
      if(req.method!=='GET') return send(405,{code:'method'});
      const url=new URL(req.url,'http://localhost');
      if(url.pathname==='/health') return send(200,{ok:true});
      if(typeof req.headers.authorization!=='string'||!timingSafeEqual(expected,hash(req.headers.authorization))) {
        return send(401,{code:'unauthorized'});
      }
      if(url.pathname==='/v1/session') return send(200,{ok:true});
      if(url.pathname==='/v1/papers') return send(200,await services.search(queryInput(url.searchParams)));
      const match=/^\/v1\/papers\/([a-z0-9-]+)$/.exec(url.pathname);
      if(match) return send(200,{paper:await services.detail(match[1])});
      return send(404,{code:'missing'});
    } catch(error) {
      if(error.status===400) return send(400,{code:'invalid'});
      if(error.status===404) return send(404,{code:'missing'});
      console.error('Archive request failed',{type:error.constructor?.name});
      return send(503,{code:'unavailable'});
    }
  });
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const app=api(process.env.PAPERS_KEY);
  app.listen(Number(process.env.PAPERS_PORT??18792),process.env.PAPERS_BIND??'127.0.0.1',
    ()=>console.log('Open Paper Archive API is listening.'));
  for(const signal of ['SIGTERM','SIGINT']) process.once(signal,()=>app.close());
}
