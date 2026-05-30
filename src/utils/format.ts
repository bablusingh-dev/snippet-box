import { js as jsBeautify, css as cssBeautify, html as htmlBeautify } from 'js-beautify';

export function formatCodeOffline(code: string, language: string): string {
  const lang = language.toLowerCase();
  try {
    if (lang === 'javascript' || lang === 'typescript' || lang === 'json') {
      return jsBeautify(code, {
        indent_size: 2,
        space_in_empty_paren: true,
        brace_style: 'collapse',
      });
    } else if (lang === 'html') {
      return htmlBeautify(code, {
        indent_size: 2,
      });
    } else if (lang === 'css') {
      return cssBeautify(code, {
        indent_size: 2,
      });
    } else if (lang === 'python') {
      return formatPythonBasic(code);
    } else {
      // Basic formatting for other languages: trim trailing whitespace per line
      return code.split('\n').map(line => line.trimEnd()).join('\n');
    }
  } catch (e) {
    console.error('Offline format error:', e);
    return code;
  }
}

function formatPythonBasic(code: string): string {
  const lines = code.split('\n');
  const formatted: string[] = [];
  let indentLevel = 0;
  
  for (let line of lines) {
    let trimmed = line.trim();
    if (trimmed === '') {
      formatted.push('');
      continue;
    }
    
    // Decrement indent for dedent keywords if they are at the start of the line
    if (
      trimmed.startsWith('elif') || 
      trimmed.startsWith('else:') || 
      trimmed.startsWith('except') || 
      trimmed.startsWith('finally:')
    ) {
      indentLevel = Math.max(0, indentLevel - 1);
    }
    
    formatted.push('  '.repeat(indentLevel) + trimmed);
    
    // Increment indent if line ends with a colon
    if (trimmed.endsWith(':')) {
      indentLevel++;
    }
  }
  return formatted.join('\n');
}
