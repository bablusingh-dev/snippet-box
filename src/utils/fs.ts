import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

export interface FileItem {
  name: string;
  uri: string;
  isDirectory: boolean;
  size?: number;
  modificationTime?: number;
}

// Subdirectories we want to use inside the application documents
export const APP_DIRECTORIES = {
  attachments: `${FileSystem.documentDirectory}attachments/`,
  exports: `${FileSystem.documentDirectory}exports/`,
  templates: `${FileSystem.documentDirectory}templates/`,
};

// Ensure all required app directories exist
export async function ensureDirectoriesExist(): Promise<void> {
  for (const dirPath of Object.values(APP_DIRECTORIES)) {
    const dirInfo = await FileSystem.getInfoAsync(dirPath);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(dirPath, { intermediates: true });
    }
  }
}

// Copy a file (e.g., from camera roll / picker) to the attachments folder
export async function saveAttachmentFile(sourceUri: string, originalName: string): Promise<{ uri: string; name: string }> {
  await ensureDirectoriesExist();
  const timestamp = Date.now();
  // Sanitize name: remove spaces, keep extension
  const sanitizedName = originalName.replace(/\s+/g, '_');
  const uniqueName = `${timestamp}_${sanitizedName}`;
  const targetUri = `${APP_DIRECTORIES.attachments}${uniqueName}`;

  await FileSystem.copyAsync({
    from: sourceUri,
    to: targetUri,
  });

  return { uri: targetUri, name: uniqueName };
}

// Export a snippet as a file in the exports folder
export async function exportSnippetFile(
  title: string,
  code: string,
  language: string,
  format: 'txt' | 'js' | 'json'
): Promise<FileItem> {
  await ensureDirectoriesExist();
  const sanitizedTitle = title.toLowerCase().replace(/[^a-z0-9]/gi, '_');
  const fileName = `${sanitizedTitle}.${format}`;
  const targetUri = `${APP_DIRECTORIES.exports}${fileName}`;

  let content = '';
  if (format === 'json') {
    content = JSON.stringify({ title, language, code, exportedAt: new Date().toISOString() }, null, 2);
  } else if (format === 'js') {
    content = `// Language: ${language}\n// Title: ${title}\n\n${code}`;
  } else {
    content = `Title: ${title}\nLanguage: ${language}\n\n${code}`;
  }

  await FileSystem.writeAsStringAsync(targetUri, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const fileInfo = await FileSystem.getInfoAsync(targetUri);
  return {
    name: fileName,
    uri: targetUri,
    isDirectory: false,
    size: (fileInfo as any).size,
    modificationTime: (fileInfo as any).modificationTime,
  };
}

// List all files and subdirectories in a directory
export async function listDirectory(dirUri: string): Promise<FileItem[]> {
  const dirInfo = await FileSystem.getInfoAsync(dirUri);
  if (!dirInfo.exists || !dirInfo.isDirectory) {
    return [];
  }

  const filenames = await FileSystem.readDirectoryAsync(dirUri);
  const items: FileItem[] = [];

  for (const name of filenames) {
    const itemUri = `${dirUri}${name}`;
    const itemInfo = await FileSystem.getInfoAsync(itemUri);
    if (itemInfo.exists) {
      items.push({
        name,
        uri: itemUri,
        isDirectory: itemInfo.isDirectory,
        size: itemInfo.isDirectory ? undefined : itemInfo.size,
        modificationTime: itemInfo.modificationTime,
      });
    }
  }

  return items.sort((a, b) => {
    // Directories first, then alphabetical
    if (a.isDirectory && !b.isDirectory) return -1;
    if (!a.isDirectory && b.isDirectory) return 1;
    return a.name.localeCompare(b.name);
  });
}

// Copy a file from one path to another
export async function copyFile(fromUri: string, toUri: string): Promise<void> {
  await FileSystem.copyAsync({ from: fromUri, to: toUri });
}

// Move/rename a file
export async function moveFile(fromUri: string, toUri: string): Promise<void> {
  await FileSystem.moveAsync({ from: fromUri, to: toUri });
}

// Delete a file or directory
export async function deleteFile(uri: string): Promise<void> {
  const info = await FileSystem.getInfoAsync(uri);
  if (info.exists) {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  }
}

// Share a file using native sharing dialog
export async function shareFile(uri: string, mimeType?: string): Promise<void> {
  const isAvailable = await Sharing.isAvailableAsync();
  if (!isAvailable) {
    throw new Error('Sharing is not available on this device');
  }
  await Sharing.shareAsync(uri, { mimeType, dialogTitle: 'Share Code Snippet File' });
}

// Read raw file content (e.g. code/text)
export async function readFileContent(uri: string): Promise<string> {
  return await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
}

// Preload some templates
export async function preloadTemplates(): Promise<void> {
  await ensureDirectoriesExist();
  
  const reactTemplate = `import React, { useState, useEffect } from 'react';

export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}`;

  const cssTemplate = `:root {
  --primary-color: #6366f1;
  --bg-color: #09090b;
  --card-bg: #18181b;
  --text-primary: #f4f4f5;
  --text-secondary: #a1a1aa;
}

.card {
  background-color: var(--card-bg);
  border: 1px solid #27272a;
  border-radius: 8px;
  padding: 16px;
  transition: transform 0.2s ease;
}

.card:hover {
  transform: translateY(-2px);
}`;

  const jsonTemplate = `{
  "name": "code-snippets-backup",
  "version": "1.0.0",
  "description": "Backup of snippets export",
  "settings": {
    "theme": "dark",
    "fontSize": 14
  }
}`;

  await FileSystem.writeAsStringAsync(`${APP_DIRECTORIES.templates}useDebounce.ts`, reactTemplate);
  await FileSystem.writeAsStringAsync(`${APP_DIRECTORIES.templates}themeVariables.css`, cssTemplate);
  await FileSystem.writeAsStringAsync(`${APP_DIRECTORIES.templates}backupConfig.json`, jsonTemplate);
}
