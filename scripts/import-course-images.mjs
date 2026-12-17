import { mkdir, writeFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const assets = [["robotics","https://base44.app/api/apps/693621b68f6c4ba305ab4330/files/mp/public/693621b68f6c4ba305ab4330/038e49a4a_248802.jpg"],["html-css","https://base44.app/api/apps/693621b68f6c4ba305ab4330/files/mp/public/693621b68f6c4ba305ab4330/64ad62843_248804.jpg"],["maintenance","https://base44.app/api/apps/693621b68f6c4ba305ab4330/files/mp/public/693621b68f6c4ba305ab4330/203344cc2_248805.jpg"],["video-editing","https://base44.app/api/apps/693621b68f6c4ba305ab4330/files/mp/public/693621b68f6c4ba305ab4330/a0283875d_248801.jpg"],["graphic-design","https://base44.app/api/apps/693621b68f6c4ba305ab4330/files/mp/public/693621b68f6c4ba305ab4330/319874f87_248798.jpg"],["motion-graphics","https://base44.app/api/apps/693621b68f6c4ba305ab4330/files/mp/public/693621b68f6c4ba305ab4330/dbf7a8b27_248799.jpg"],["python-programming","https://base44.app/api/apps/693621b68f6c4ba305ab4330/files/mp/public/693621b68f6c4ba305ab4330/3298a99fe_248800.jpg"],["advanced-programming","https://base44.app/api/apps/693621b68f6c4ba305ab4330/files/mp/public/693621b68f6c4ba305ab4330/0f20633bd_248781.jpg"],["computer-programming","https://base44.app/api/apps/693621b68f6c4ba305ab4330/files/mp/public/693621b68f6c4ba305ab4330/41d88d669_248780.jpg"],["integrated-digital-services","https://base44.app/api/apps/693621b68f6c4ba305ab4330/files/mp/public/693621b68f6c4ba305ab4330/93542aaef_248806.jpg"]];
const destination = join(process.cwd(), 'public', 'course-images');
await mkdir(destination, { recursive: true });
for (const [name, url] of assets) {
  const path = join(destination, name + '.jpg');
  try {
    const existing = await stat(path);
    if (existing.size > 1024) {
      process.stdout.write('Using stored course image: ' + name + '\n');
      continue;
    }
  } catch { /* First import. */ }
  const response = await fetch(url, { headers: { 'User-Agent': 'NavstarDigitalHub-AssetImporter/1.0' } });
  if (!response.ok) throw new Error('Could not import ' + name + ': HTTP ' + response.status);
  const type = response.headers.get('content-type') || '';
  if (!type.toLowerCase().startsWith('image/')) throw new Error('Unexpected content type for ' + name + ': ' + type);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 1024 || bytes.length > 12 * 1024 * 1024) throw new Error('Invalid image size for ' + name + ': ' + bytes.length);
  await writeFile(path, bytes);
  process.stdout.write('Imported ' + name + ' (' + bytes.length + ' bytes)\n');
}
