/**
 * migrate.js — idempotent schema runner
 *
 * Runs schema.sql then ai_schema.sql in order.
 * MySQL 5.x fix: ALTER TABLE ... ADD COLUMN IF NOT EXISTS is not supported.
 * We check INFORMATION_SCHEMA first and skip columns that already exist.
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const mysql = require('mysql2/promise');
const fs    = require('fs');

function parseSQL(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const stripped = raw
    .split('\n')
    .filter((line) => !line.trim().startsWith('--') && line.trim() !== '')
    .join('\n');

  return stripped
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * MySQL 5.x does not support ADD COLUMN IF NOT EXISTS.
 * This function checks if the column exists first, and if not, adds it.
 */
async function addColumnIfNotExists(connection, dbName, tableName, columnName, columnDef) {
  const [rows] = await connection.query(
    `SELECT COUNT(*) as cnt FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [dbName, tableName, columnName]
  );
  if (rows[0].cnt > 0) {
    console.log(`  ↷ Column '${columnName}' already exists in '${tableName}' — skipped`);
    return;
  }
  await connection.query(`ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${columnDef}`);
  console.log(`  ✓ ALTER TABLE ${tableName} ADD COLUMN ${columnName}`);
}

async function runMigrations() {
  const schemaFiles = [
    { label: 'Core schema', file: path.join(__dirname, 'schema.sql')    },
    { label: 'AI schema',   file: path.join(__dirname, 'ai_schema.sql') },
  ];

  const dbName = process.env.DB_NAME || 'whatsapp_institute';
  let connection;

  try {
    connection = await mysql.createConnection({
      host:     process.env.DB_HOST     || 'localhost',
      port:     parseInt(process.env.DB_PORT, 10) || 3306,
      user:     process.env.DB_USER     || 'root',
      password: process.env.DB_PASSWORD || '',
      database: dbName,
      multipleStatements: false,
    });

    console.log('[Migrate] Connected to MySQL. Running migrations...\n');

    for (const { label, file } of schemaFiles) {
      console.log(`[Migrate] ── ${label} (${path.basename(file)}) ──`);
      const statements = parseSQL(file);

      for (const statement of statements) {
        const preview = statement.replace(/\s+/g, ' ').substring(0, 80);

        // ── MySQL 5.x fix: intercept ALTER TABLE ... ADD COLUMN IF NOT EXISTS ──
        // Pattern: ALTER TABLE tbl ADD COLUMN IF NOT EXISTS col colDef, ...
        if (/ALTER\s+TABLE\s+\S+\s+ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS/i.test(statement)) {

          // Extract table name
          const tableMatch = statement.match(/ALTER\s+TABLE\s+`?(\w+)`?/i);
          if (!tableMatch) { console.warn(`  ? Could not parse table name: ${preview}`); continue; }
          const tableName = tableMatch[1];

          // Extract each ADD COLUMN IF NOT EXISTS clause
          // Split on comma followed by ADD COLUMN or end
          const colPattern = /ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+`?(\w+)`?\s+([^,]+)/gi;
          let match;
          let anyProcessed = false;

          while ((match = colPattern.exec(statement)) !== null) {
            const colName = match[1];
            const colDef  = match[2].trim();
            await addColumnIfNotExists(connection, dbName, tableName, colName, colDef);
            anyProcessed = true;
          }

          if (!anyProcessed) {
            console.warn(`  ? Could not parse ADD COLUMN clauses: ${preview}`);
          }
          continue;
        }

        // ── Standard statement ─────────────────────────────────────────────
        try {
          await connection.query(statement);
          console.log(`  ✓ ${preview}`);
        } catch (err) {
          console.error(`  ✗ ${preview}`);
          console.error(`    Error: ${err.message}`);
          throw err;
        }
      }
      console.log('');
    }

    console.log('[Migrate] All migrations completed successfully.');
    process.exit(0);
  } catch (err) {
    if (err.code === 'ECONNREFUSED') {
      console.error('[Migrate] Cannot connect to MySQL. Is it running?');
    } else {
      console.error('[Migrate] Migration failed:', err.message);
    }
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

runMigrations();