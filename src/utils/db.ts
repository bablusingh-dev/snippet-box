import * as SQLite from 'expo-sqlite';

export interface Snippet {
  id: number;
  title: string;
  code: string;
  language: string;
  tags: string; // comma-separated values, e.g., "react,typescript,hook"
  is_favorite: number; // 0 or 1
  created_at: string;
  updated_at: string;
}

export interface SnippetAttachment {
  id: number;
  snippet_id: number;
  file_name: string;
  file_path: string;
  file_type: 'image' | 'file';
  created_at: string;
}

let dbInstance: SQLite.SQLiteDatabase | null = null;

// Get or open the database connection
export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbInstance) {
    dbInstance = await SQLite.openDatabaseAsync('snippets.db');
    // Enable foreign keys
    await dbInstance.execAsync('PRAGMA foreign_keys = ON;');
  }
  return dbInstance;
}

// Initialize tables if they don't exist
export async function initDatabase(): Promise<void> {
  const db = await getDatabase();
  
  // Create tables
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS snippets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      code TEXT NOT NULL,
      language TEXT NOT NULL,
      tags TEXT NOT NULL,
      is_favorite INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS snippet_attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      snippet_id INTEGER NOT NULL,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_type TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (snippet_id) REFERENCES snippets (id) ON DELETE CASCADE
    );
  `);
}

// Get snippets with optional filters
export async function getSnippets(options?: {
  searchQuery?: string;
  languageFilter?: string;
  isFavoriteOnly?: boolean;
}): Promise<Snippet[]> {
  const db = await getDatabase();
  let query = 'SELECT * FROM snippets WHERE 1=1';
  const params: any[] = [];

  if (options?.searchQuery) {
    query += ' AND (title LIKE ? OR code LIKE ? OR tags LIKE ?)';
    const searchWildcard = `%${options.searchQuery}%`;
    params.push(searchWildcard, searchWildcard, searchWildcard);
  }

  if (options?.languageFilter && options.languageFilter !== 'All') {
    query += ' AND language = ?';
    params.push(options.languageFilter);
  }

  if (options?.isFavoriteOnly) {
    query += ' AND is_favorite = 1';
  }

  query += ' ORDER BY created_at DESC';

  return await db.getAllAsync<Snippet>(query, params);
}

// Get a single snippet by ID
export async function getSnippetById(id: number): Promise<Snippet | null> {
  const db = await getDatabase();
  return await db.getFirstAsync<Snippet>('SELECT * FROM snippets WHERE id = ?', [id]);
}

// Create a new snippet
export async function createSnippet(
  title: string,
  code: string,
  language: string,
  tags: string,
  isFavorite: boolean = false
): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const isFav = isFavorite ? 1 : 0;
  
  const result = await db.runAsync(
    'INSERT INTO snippets (title, code, language, tags, is_favorite, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [title, code, language, tags, isFav, now, now]
  );
  
  return result.lastInsertRowId;
}

// Update an existing snippet
export async function updateSnippet(
  id: number,
  title: string,
  code: string,
  language: string,
  tags: string,
  isFavorite: boolean
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const isFav = isFavorite ? 1 : 0;

  await db.runAsync(
    'UPDATE snippets SET title = ?, code = ?, language = ?, tags = ?, is_favorite = ?, updated_at = ? WHERE id = ?',
    [title, code, language, tags, isFav, now, id]
  );
}

// Delete a snippet
export async function deleteSnippet(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM snippets WHERE id = ?', [id]);
}

// Toggle favorite status
export async function toggleSnippetFavorite(id: number, currentStatus: boolean): Promise<boolean> {
  const db = await getDatabase();
  const newStatus = currentStatus ? 0 : 1;
  await db.runAsync('UPDATE snippets SET is_favorite = ? WHERE id = ?', [newStatus, id]);
  return newStatus === 1;
}

// Add an attachment to a snippet
export async function addAttachment(
  snippetId: number,
  fileName: string,
  filePath: string,
  fileType: 'image' | 'file'
): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  
  const result = await db.runAsync(
    'INSERT INTO snippet_attachments (snippet_id, file_name, file_path, file_type, created_at) VALUES (?, ?, ?, ?, ?)',
    [snippetId, fileName, filePath, fileType, now]
  );
  
  return result.lastInsertRowId;
}

// Get attachments for a snippet
export async function getAttachments(snippetId: number): Promise<SnippetAttachment[]> {
  const db = await getDatabase();
  return await db.getAllAsync<SnippetAttachment>(
    'SELECT * FROM snippet_attachments WHERE snippet_id = ? ORDER BY created_at DESC',
    [snippetId]
  );
}

// Delete an attachment
export async function deleteAttachment(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM snippet_attachments WHERE id = ?', [id]);
}
