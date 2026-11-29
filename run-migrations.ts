import { Database } from 'bun:sqlite';
import { readdir, readFile } from 'fs/promises';
import { join } from 'path';

const DB_PATH = process.env.DATABASE_PATH || '/data/clawd.db';
const sqlite = new Database(DB_PATH, { create: true });

async function runMigrations() {
  const drizzleDir = join(process.cwd(), 'drizzle');
  const files = await readdir(drizzleDir);
  const sqlFiles = files.filter(f => f.endsWith('.sql')).sort();
  
  for (const file of sqlFiles) {
    console.log(`Running migration: ${file}`);
    const content = await readFile(join(drizzleDir, file), 'utf-8');
    const statements = content.split('--> statement-breakpoint');
    
    for (const stmt of statements) {
      const sql = stmt.trim();
      if (sql) {
        try {
          sqlite.exec(sql);
        } catch (error: any) {
          if (!error.message.includes('already exists') && 
              !error.message.includes('duplicate column')) {
            console.error(`Error in ${file}: ${error.message}`);
          }
        }
      }
    }
  }
  console.log('Migrations complete');
}

runMigrations().catch(console.error);
