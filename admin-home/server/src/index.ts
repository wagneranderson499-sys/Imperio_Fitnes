import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import pg from 'pg';
import {SignJWT,jwtVerify} from 'jose';
import {scryptSync,timingSafeEqual,randomBytes,randomUUID} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
const secret=process.env.JWT_SECRET;
if(!secret || secret.length<32 || !process.env.DATABASE_URL) throw Error('Configure DATABASE_URL e JWT_SECRET (>=32 caracteres)');
const jwtKey=new TextEncoder().encode(secret);
const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
const app=Fastify({logger:true,bodyLimit:2*1024*1024});
await app.register(cookie);
await app.register(cors,{origin:process.env.PUBLIC_ORIGIN||'http://localhost:5173',credentials:true});
await app.register(multipart,{limits:{fileSize:5*1024*1024,files:1}});
const mediaRoot=resolve(process.env.MEDIA_DIR||'./data/uploads');
export function hashPassword(pass:string){const salt=randomBytes(16).toString('hex');return `${salt}:${scryptSync(pass,salt,64).toString('hex')}`;}
function checkPassword(pass:string,stored:string){try{const [salt,hash]=stored.split(':');const a=Buffer.from(hash,'hex');const b=scryptSync(pass,salt,64);return a.length===b.length&&timingSafeEqual(a,b)}catch{return false}}
async function admin(req:any,reply:any){try{const token=req.cookies.session;if(!token)throw Error();const {payload}=await jwtVerify(token,jwtKey);const {rows}=await db.query('SELECT id,email FROM admins WHERE id=$1 AND ativo=true',[payload.sub]);if(!rows[0])throw Error();req.admin=rows[0]}catch{reply.code(401).send({error:'Não autorizado'})}}
app.get('/api/health',async()=>({status:'ok'}));
app.get('/api/site',async()=>{const {rows}=await db.query("SELECT v.id,v.conteudo FROM site_estado e JOIN versoes_site v ON v.id=e.versao_publicada WHERE e.id=1");return rows[0]||{id:null,conteudo:{}}});
app.post('/api/auth/login',async(req:any,reply)=>{const {email,senha}=req.body||{};if(typeof email!=='string'||typeof senha!=='string')return reply.code(400).send({error:'Dados inválidos'});const {rows}=await db.query('SELECT * FROM admins WHERE lower(email)=lower($1) AND ativo=true',[email]);if(!rows[0]||!checkPassword(senha,rows[0].senha_hash))return reply.code(401).send({error:'Credenciais inválidas'});const token=await new SignJWT({role:'admin'}).setProtectedHeader({alg:'HS256'}).setSubject(rows[0].id).setIssuedAt().setExpirationTime('8h').sign(jwtKey);reply.setCookie('session',token,{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/',maxAge:8*3600});return {ok:true}});
app.post('/api/auth/logout',async(_req,reply)=>{reply.clearCookie('session',{path:'/'});return {ok:true}});
app.get('/api/auth/me',{preHandler:admin},async(req:any)=>req.admin);
app.get('/api/admin/draft',{preHandler:admin},async()=>{const {rows}=await db.query("SELECT id,conteudo FROM versoes_site WHERE status='rascunho'");if(rows[0])return rows[0];const {rows:pub}=await db.query('SELECT conteudo FROM versoes_site WHERE id=(SELECT versao_publicada FROM site_estado WHERE id=1)');return {id:null,conteudo:pub[0]?.conteudo||{}}});
app.put('/api/admin/draft',{preHandler:admin},async(req:any,reply)=>{const conteudo=req.body?.conteudo;if(!conteudo||Array.isArray(conteudo)||typeof conteudo!=='object')return reply.code(400).send({error:'Conteúdo inválido'});const client=await db.connect();try{await client.query('BEGIN');await client.query('SELECT id FROM site_estado WHERE id=1 FOR UPDATE');const {rows}=await client.query("SELECT id FROM versoes_site WHERE status='rascunho'");let id;if(rows[0]){id=rows[0].id;await client.query('UPDATE versoes_site SET conteudo=$1 WHERE id=$2',[conteudo,id])}else{const result=await client.query("INSERT INTO versoes_site(status,conteudo,criado_por) VALUES('rascunho',$1,$2) RETURNING id",[conteudo,req.admin.id]);id=result.rows[0].id}await client.query('COMMIT');return {id}}catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}});
app.post('/api/admin/publish',{preHandler:admin},async(req:any,reply)=>{const client=await db.connect();try{await client.query('BEGIN');await client.query('SELECT id FROM site_estado WHERE id=1 FOR UPDATE');const {rows}=await client.query("SELECT id FROM versoes_site WHERE status='rascunho' FOR UPDATE");if(!rows[0]){await client.query('ROLLBACK');return reply.code(409).send({error:'Sem rascunho'})}const id=rows[0].id;await client.query("UPDATE versoes_site SET status='publicado',publicado_por=$1,publicado_em=now() WHERE id=$2",[req.admin.id,id]);await client.query('UPDATE site_estado SET versao_publicada=$1 WHERE id=1',[id]);await client.query('COMMIT');return {id}}catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}});
app.post('/api/admin/media',{preHandler:admin},async(req:any,reply)=>{const file=await req.file();if(!file)return reply.code(400).send({error:'Arquivo obrigatório'});const mime=file.mimetype;const extensions:Record<string,string>={'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'};if(!extensions[mime])return reply.code(415).send({error:'Formato não aceito'});const bytes=await file.toBuffer();const magic=(mime==='image/png'&&bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))||(mime==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)||(mime==='image/webp'&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP');if(!magic)return reply.code(415).send({error:'Assinatura de imagem inválida'});const id=randomUUID();const name=id+extensions[mime];await mkdir(mediaRoot,{recursive:true});await writeFile(join(mediaRoot,name),bytes,{flag:'wx'});await db.query('INSERT INTO midias(id,caminho_storage,nome_arquivo,tipo,enviado_por) VALUES($1,$2,$3,$4,$5)',[id,name,file.filename,mime,req.admin.id]);return {id,url:`/uploads/${name}`}});
app.get('/uploads/:name',async(req:any,reply)=>{const name=req.params.name;if(!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(name))return reply.code(404).send();const {rows}=await db.query('SELECT tipo FROM midias WHERE caminho_storage=$1',[name]);if(!rows[0])return reply.code(404).send();const bytes=await readFile(join(mediaRoot,name)).catch(()=>null);if(!bytes)return reply.code(404).send();reply.header('Content-Type',rows[0].tipo).header('X-Content-Type-Options','nosniff').header('Cache-Control','public, max-age=3600');return reply.send(bytes)});
const port=Number(process.env.PORT||3001);await app.listen({port,host:process.env.HOST||'127.0.0.1'});
