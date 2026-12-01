import 'dotenv/config';
import pg from 'pg';import {readFileSync} from 'node:fs';
const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
try{await db.query(readFileSync('database/migrations/001_initial.sql','utf8'));console.log('Migration aplicada.')}finally{await db.end()}
