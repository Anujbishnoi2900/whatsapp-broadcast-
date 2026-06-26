/**
 * AI schema migration
 * Run: npm run migrate:ai
 */
require('dotenv').config();
const fs   = require('fs');
const path = require('path');
const { pool } = require('./db');

async function migrateAI() {
  const sql = fs.readFileSync(path.join(__dirname, 'ai_schema.sql'), 'utf8');
  const statements = sql
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.startsWith('--'));

  console.log(`[MigrateAI] Running ${statements.length} AI schema statements...`);
  for (const stmt of statements) {
    try {
      await pool.query(stmt);
      console.log('[MigrateAI] OK:', stmt.slice(0, 60).replace(/\n/g,' ') + '...');
    } catch (err) {
      if (err.code === 'ER_DUP_FIELDNAME' || err.code === 'ER_TABLE_EXISTS_ERROR') {
        console.log('[MigrateAI] Already exists (skipped):', stmt.slice(0, 50));
      } else {
        console.error('[MigrateAI] Error:', err.message, '\nStatement:', stmt.slice(0, 100));
      }
    }
  }
  console.log('[MigrateAI] Done.');
  process.exit(0);
}

migrateAI().catch((err) => { console.error('[MigrateAI] Fatal:', err.message); process.exit(1); });
