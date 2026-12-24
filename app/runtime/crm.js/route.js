import fs from 'node:fs';
import path from 'node:path';

// Serves the CRM runtime at /runtime/crm.js by joining the files in modules/manifest.json.
// Order matters: later files wrap or override functions defined by earlier ones.
// Built once by `next build`; in `next dev` it is read again on every page refresh.
export const dynamic = 'force-static';

export function GET() {
  const root = process.cwd();
  const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
  const code = JSON.parse(read('modules/manifest.json')).map(read).join('\n');
  return new Response(code, {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
}
