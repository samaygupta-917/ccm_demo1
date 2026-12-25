import fs from 'node:fs';
import path from 'node:path';

const read = (file) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');

/**
 * All CRM code as one script, for CrmShell to put in the page.
 * Files are joined in modules/manifest.json order: later files wrap or override earlier ones.
 */
export function crmCode() {
  return JSON.parse(read('modules/manifest.json')).map(read).join('\n');
}
