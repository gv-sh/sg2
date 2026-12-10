/**
 * Story pictures as files on disk, next to the database:
 *
 *   data/images/master/<id>.png      the original from the image model, untouched
 *   data/images/<id>/full.webp       1536 wide, for the story page
 *   data/images/<id>/medium.webp     768 wide, for phones
 *   data/images/<id>/tile.webp       240 square, for the mosaic and grid tiles
 *   data/images/<id>/thumb.jpg       640 wide, the old thumbnail size
 *
 * The database keeps image_file = <id> once the files are written.
 */
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import config from './config.js';

export type ImageSize = 'full' | 'medium' | 'tile' | 'thumb';

const FILE: Record<ImageSize, string> = {
  full: 'full.webp',
  medium: 'medium.webp',
  tile: 'tile.webp',
  thumb: 'thumb.jpg'
};

export const CONTENT_TYPE: Record<ImageSize, string> = {
  full: 'image/webp',
  medium: 'image/webp',
  tile: 'image/webp',
  thumb: 'image/jpeg'
};

/** Ids are uuids or content-<number>-<number>; keep only safe characters for paths */
const safeId = (id: string) => String(id).replace(/[^A-Za-z0-9_-]/g, '');

export function imagesDir(): string {
  return path.join(path.dirname(path.resolve(config.getDatabasePath())), 'images');
}

export function sizePath(id: string, size: ImageSize): string {
  return path.join(imagesDir(), safeId(id), FILE[size]);
}

function masterPath(id: string, format: string): string {
  const ext = (format || 'png').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'png';
  return path.join(imagesDir(), 'master', `${safeId(id)}.${ext}`);
}

/** The untouched original, if it was kept */
export function findMaster(id: string): string | null {
  const dir = path.join(imagesDir(), 'master');
  for (const ext of ['png', 'webp', 'jpg', 'jpeg']) {
    const p = path.join(dir, `${safeId(id)}.${ext}`);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export function hasFiles(id: string): boolean {
  return (Object.keys(FILE) as ImageSize[]).every((s) => {
    try { return fs.statSync(sizePath(id, s)).size > 0; } catch { return false; }
  });
}

/**
 * Write the master and every size for one story. Files are written to a temporary
 * name and renamed into place, so a half-written file is never served.
 */
export async function writeImageFiles(id: string, buffer: Buffer, format = 'png'): Promise<void> {
  const dir = path.join(imagesDir(), safeId(id));
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(imagesDir(), 'master'), { recursive: true });

  const put = async (target: string, data: Buffer | Promise<Buffer>) => {
    const tmp = `${target}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, await data);
    fs.renameSync(tmp, target);
  };

  await put(masterPath(id, format), buffer);
  const base = () => sharp(buffer, { failOn: 'none' }).rotate();
  await put(sizePath(id, 'full'), base().resize({ width: 1536, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer());
  await put(sizePath(id, 'medium'), base().resize({ width: 768, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer());
  await put(sizePath(id, 'tile'), base().resize(240, 240, { fit: 'cover' }).webp({ quality: 70 }).toBuffer());
  await put(sizePath(id, 'thumb'), base().resize({ width: 640, withoutEnlargement: true }).jpeg({ quality: 75, mozjpeg: true }).toBuffer());

  if (!hasFiles(id)) throw new Error(`Image files for ${id} did not write completely`);
}

/** The original picture as a buffer: the master if kept, else the full size */
export function readOriginal(id: string): Buffer | null {
  const master = findMaster(id);
  if (master) return fs.readFileSync(master);
  const full = sizePath(id, 'full');
  return fs.existsSync(full) ? fs.readFileSync(full) : null;
}
