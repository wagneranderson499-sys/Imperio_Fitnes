import 'dotenv/config';import pg from 'pg';import {randomBytes,scryptSync} from 'node:crypto';
const [nome,email,senha]=process.argv.slice(2);if(!nome||!email||!senha||senha.length<12)throw Error('Uso: npm run admin:create -- "Nome" email@dominio senha-com-12+-caracteres');
const salt=randomBytes(16).toString('hex');const hash=`${salt}:${scryptSync(senha,salt,64).toString('hex')}`;
const db=new pg.Pool({connectionString:process.env.DATABASE_URL});try{await db.query('INSERT INTO admins(nome,email,senha_hash) VALUES($1,$2,$3)',[nome,email,hash]);console.log('Administrador criado.')}finally{await db.end()}
