import {createServer, request} from 'node:http';
import {createReadStream, existsSync, statSync} from 'node:fs';
import {resolve, dirname, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const home=resolve(root,'home/public/home/Business Challenger');
const routes=new Map([
 ['/','home/public/home/Business Challenger/index.html'],
 ['/cadastro.html','cadastro/public/cadastro.html'],
 ['/cadastro-login.html','cadastro/public/cadastro.html'],
 ['/login.html','cadastro/public/cadastro.html'],
 ['/portal.html','portal-aluno/public/portal.html'],
 ['/admin/home','admin-home/dist/index.html'],
 ['/admin/portal','admin-portal/dist/index.html'],
 ['/logo.jpeg','cadastro/public/logo.jpeg'],
 ['/integracao/api.js','integracao/api.js']
]);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp'};
function staticFile(base,relative){
 const p=resolve(base,relative);
 return p.startsWith(base+sep)&&existsSync(p)&&statSync(p).isFile()?p:null;
}
createServer((req,res)=>{
 let path;
 try{path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
 if(path.startsWith('/api/')||path==='/actuator/health'){
  const upstream=request({hostname:'127.0.0.1',port:8080,path:req.url,method:req.method,headers:req.headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res);});
  upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502,{'Content-Type':'application/json'});res.end(JSON.stringify({detail:'API Spring Boot indisponível'}));});
  req.pipe(upstream);return;
 }
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
 const normalized=path.length>1?path.replace(/\/$/,''):path;
 let file=routes.has(normalized)?resolve(root,routes.get(normalized)):null;
 for(const [prefix,folder] of [['/_adminhome/','admin-home/dist'],['/_adminportal/','admin-portal/dist']]){
  if(path.startsWith(prefix))file=staticFile(resolve(root,folder),path.slice(prefix.length));
 }
 if(!file&&(path==='/style.css'||path==='/script.js'||path.startsWith('/img/')))file=staticFile(home,path.slice(1));
 if(!file||!existsSync(file)){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'}).end('Página não encontrada. Execute o build dos painéis.');return;}
 res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});
 if(req.method==='HEAD')res.end();else createReadStream(file).pipe(res);
}).listen(5173,'localhost',()=>console.log('Império Fitness: http://localhost:5173'));
