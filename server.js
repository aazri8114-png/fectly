const http=require('http'),fs=require('fs'),path=require('path');
const T={'.html':'text/html','.jpg':'image/jpeg','.js':'text/javascript','.json':'application/json'};
http.createServer(async(q,s)=>{const u=new URL(q.url,'http://x');
 if(u.pathname=='/api/preset'){let title='';try{const r=await fetch(u.searchParams.get('url'),{headers:{'user-agent':'Mozilla/5.0'},redirect:'follow'});const h=await r.text();
  title=(h.match(/property="og:title"\s+content="([^"]+)/i)||h.match(/<title[^>]*>([^<]+)/i)||[])[1]||''}catch(e){}
  s.setHeader('content-type','application/json');return s.end(JSON.stringify({title}))}
 const f=path.join(__dirname,u.pathname=='/'?'index.html':u.pathname);
 fs.readFile(f,(e,d)=>{if(e){s.statusCode=404;return s.end('404')}s.setHeader('content-type',T[path.extname(f)]||'application/octet-stream');s.end(d)})
}).listen(3000,()=>console.log('Fectly: http://localhost:3000'));
