import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';

mkdirSync('data', { recursive: true });
const db = new Database('data/ofertas.db');
db.exec(`CREATE TABLE IF NOT EXISTS vistas (
  id TEXT PRIMARY KEY, score INTEGER, fecha TEXT DEFAULT CURRENT_TIMESTAMP
)`);

export const yaVista = (id: string) =>
  !!db.prepare('SELECT 1 FROM vistas WHERE id = ?').get(id);

export const marcarVista = (id: string, score: number) =>
  db.prepare('INSERT OR IGNORE INTO vistas (id, score) VALUES (?, ?)').run(id, score);
