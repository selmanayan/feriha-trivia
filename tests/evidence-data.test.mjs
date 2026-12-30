// Offline validation for evidence media data and assets.
//
// `key.answers[*].media` is optional. If a future question has no defensible
// media asset, simply omit the `media` field; these tests enforce the SCHEMA
// contract (shape, text limits, real local WebP assets, dimensions, source
// links, orphan files and leakage) only once media is present.
//
// No network access: video embeddability is a metadata boolean validated for
// type only, never by calling YouTube/Dailymotion/oEmbed.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const KB = 1024;
const LIMITS = {
  fullBytes: 400 * KB,
  thumbBytes: 90 * KB,
  posterBytes: 140 * KB,
};
const VISUAL_KINDS = new Set(['frame', 'document', 'location', 'portrait', 'comparison']);
const PROVIDERS = new Set(['youtube', 'dailymotion']);
const SHELL_FILES = [
  'index.html',
  'assets/js/app.js',
  'assets/js/data.js',
  'assets/js/store.js',
  'assets/js/atlas.js',
  'assets/css/styles.css',
];

/* ------------------------------ WebP parser ----------------------------- */

export function parseWebp(bytes) {
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (buf.length < 12) throw new Error('not a WebP: file too short');
  if (buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') {
    throw new Error('not a WebP: missing RIFF/WEBP signature');
  }
  const riffSize = buf.readUInt32LE(4);
  if (riffSize + 8 !== buf.length) {
    throw new Error(`invalid RIFF size ${riffSize} for ${buf.length}-byte file`);
  }
  let offset = 12;
  let canvas = null;
  const frames = [];
  while (offset < buf.length) {
    if (offset + 8 > buf.length) throw new Error('truncated WebP chunk header');
    const fourcc = buf.toString('latin1', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = start + size;
    if (end > buf.length) throw new Error(`truncated WebP chunk ${fourcc}`);
    const payload = buf.subarray(start, end);
    if (fourcc === 'VP8X') {
      if (payload.length < 10) throw new Error('truncated VP8X chunk');
      canvas = {
        width: 1 + payload.readUIntLE(4, 3),
        height: 1 + payload.readUIntLE(7, 3),
      };
    } else if (fourcc === 'VP8 ') {
      if (payload.length < 10) throw new Error('truncated VP8 chunk');
      if ((payload[0] & 1) !== 0) throw new Error('VP8 chunk is not a key frame');
      if (payload[3] !== 0x9d || payload[4] !== 0x01 || payload[5] !== 0x2a) {
        throw new Error('invalid VP8 start code');
      }
      frames.push({
        format: 'VP8',
        width: payload.readUInt16LE(6) & 0x3fff,
        height: payload.readUInt16LE(8) & 0x3fff,
      });
    } else if (fourcc === 'VP8L') {
      if (payload.length < 5) throw new Error('truncated VP8L chunk');
      if (payload[0] !== 0x2f) throw new Error('invalid VP8L signature');
      const bits = payload.readUInt32LE(1);
      if ((bits >>> 29) !== 0) throw new Error('unsupported VP8L version');
      frames.push({
        format: 'VP8L',
        width: (bits & 0x3fff) + 1,
        height: ((bits >>> 14) & 0x3fff) + 1,
      });
    }
    offset = end + (size & 1);
    if (offset > buf.length) throw new Error(`truncated padding after WebP chunk ${fourcc}`);
  }
  for (const frame of frames) {
    if (!(frame.width > 0 && frame.height > 0)) throw new Error('invalid WebP dimensions');
  }
  if (canvas) {
    if (!(canvas.width > 0 && canvas.height > 0)) throw new Error('invalid VP8X canvas dimensions');
    if (frames.length && frames.some((f) => f.width !== canvas.width || f.height !== canvas.height)) {
      throw new Error('VP8X canvas does not match image dimensions');
    }
    return { width: canvas.width, height: canvas.height, format: 'VP8X' };
  }
  if (!frames.length) throw new Error('no VP8/VP8L/VP8X image chunk found');
  const first = frames[0];
  if (frames.some((f) => f.width !== first.width || f.height !== first.height)) {
    throw new Error('conflicting WebP image dimensions');
  }
  return { width: first.width, height: first.height, format: first.format };
}

/* --------------------------- media validation ---------------------------- */

const ID_RE = /^q([0-9]{2})-([a-z0-9]+(?:-[a-z0-9]+)*)(?![\s\S])/;
const PHOTO_FILE_RE = /^assets\/evidence\/(q[0-9]{2})\/(q[0-9]{2})-([a-z0-9]+(?:-[a-z0-9]+)*)-(1400|480)\.webp(?![\s\S])/;
const POSTER_FILE_RE = /^assets\/evidence\/(q[0-9]{2})\/(q[0-9]{2})-([a-z0-9]+(?:-[a-z0-9]+)*)-poster-640\.webp(?![\s\S])/;
const EVIDENCE_FILE_RE = /^assets\/evidence\/(q[0-9]{2})\/(q[0-9]{2})-([a-z0-9]+(?:-[a-z0-9]+)*)-(1400|480|poster-640)\.webp(?![\s\S])/;
const YT_ID_RE = /^[A-Za-z0-9_-]{11}(?![\s\S])/;
const DM_ID_RE = /^[A-Za-z0-9]{6,10}(?![\s\S])/;

const COMMON_FIELDS = ['type', 'id', 'caption', 'credit', 'sourceLabel', 'sourceUrl'];
const PHOTO_FIELDS = [...COMMON_FIELDS, 'src', 'thumb', 'width', 'height', 'visualKind', 'alt'];
const VIDEO_FIELDS = [
  ...COMMON_FIELDS,
  'provider',
  'videoId',
  'title',
  'channel',
  'start',
  'end',
  'poster',
  'posterWidth',
  'posterHeight',
  'embed',
];

const qFolder = (qid) => `q${String(qid).padStart(2, '0')}`;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function checkText(errors, label, value, min, max) {
  if (typeof value !== 'string') {
    errors.push(`${label}: must be a string`);
    return;
  }
  if (value !== value.trim()) errors.push(`${label}: must not have leading or trailing whitespace`);
  if (/[\u0000-\u001f\u007f]/.test(value)) errors.push(`${label}: must be single-line without control characters`);
  if (/[<>]/.test(value)) errors.push(`${label}: must not contain raw HTML angle brackets`);
  if (value.length < min || value.length > max) {
    errors.push(`${label}: length ${value.length} outside ${min}–${max}`);
  }
  if (/\uFFFD|\u00c3|\u00e2\u20ac|\b(?:undefined|NaN)\b/.test(value)) {
    errors.push(`${label}: contains garbled or template text`);
  }
}

function checkHttpsUrl(errors, label, value) {
  if (typeof value !== 'string') {
    errors.push(`${label}: must be a non-empty absolute https URL`);
    return null;
  }
  if (!value.trim()) {
    errors.push(`${label}: must not be empty`);
    return null;
  }
  if (value !== value.trim()) errors.push(`${label}: must not have surrounding whitespace`);
  if (/[\s<>"]/.test(value)) {
    errors.push(`${label}: must not contain whitespace, quotes or angle brackets`);
    return null;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !url.hostname) throw new Error('not https');
    if (url.username || url.password) throw new Error('credentials');
    return url;
  } catch {
    errors.push(`${label}: must be an absolute https URL (got ${JSON.stringify(value)})`);
    return null;
  }
}

function checkPhotoPath(errors, label, value, qid, id, suffix) {
  if (typeof value !== 'string' || !value) {
    errors.push(`${label}: missing path`);
    return false;
  }
  if (value !== value.trim()) {
    errors.push(`${label}: path must not have surrounding whitespace`);
    return false;
  }
  const match = PHOTO_FILE_RE.exec(value);
  if (!match) {
    errors.push(`${label}: path must match assets/evidence/qNN/qNN-<slug>-${suffix}.webp (got ${JSON.stringify(value)})`);
    return false;
  }
  let ok = true;
  const folder = qFolder(qid);
  if (match[1] !== folder) {
    errors.push(`${label}: path must live in assets/evidence/${folder}/ (got ${value})`);
    ok = false;
  }
  if (match[2] !== match[1]) {
    errors.push(`${label}: filename prefix qNN must match its folder (got ${value})`);
    ok = false;
  }
  if (match[4] !== suffix) {
    errors.push(`${label}: path must end with -${suffix}.webp (got ${value})`);
    ok = false;
  }
  if (ID_RE.test(id) && value !== `assets/evidence/${folder}/${id}-${suffix}.webp`) {
    errors.push(`${label}: path slug must match item id ${id} (got ${value})`);
    ok = false;
  }
  return ok;
}

function checkPosterPath(errors, label, value, qid, id) {
  if (typeof value !== 'string' || !value) {
    errors.push(`${label}: missing path`);
    return false;
  }
  if (value !== value.trim()) {
    errors.push(`${label}: path must not have surrounding whitespace`);
    return false;
  }
  const match = POSTER_FILE_RE.exec(value);
  if (!match) {
    errors.push(`${label}: path must match assets/evidence/qNN/qNN-<slug>-poster-640.webp (got ${JSON.stringify(value)})`);
    return false;
  }
  let ok = true;
  const folder = qFolder(qid);
  if (match[1] !== folder) {
    errors.push(`${label}: path must live in assets/evidence/${folder}/ (got ${value})`);
    ok = false;
  }
  if (match[2] !== match[1]) {
    errors.push(`${label}: filename prefix qNN must match its folder (got ${value})`);
    ok = false;
  }
  if (ID_RE.test(id) && value !== `assets/evidence/${folder}/${id}-poster-640.webp`) {
    errors.push(`${label}: path slug must match item id ${id} (got ${value})`);
    ok = false;
  }
  return ok;
}

function readWebpAsset({ root: baseRoot, relPath, maxBytes, label, errors }) {
  const full = join(baseRoot, relPath);
  if (!existsSync(full)) {
    errors.push(`${label}: missing file ${relPath}`);
    return null;
  }
  let st;
  try {
    st = statSync(full);
  } catch (err) {
    errors.push(`${label}: cannot stat ${relPath}: ${err.message}`);
    return null;
  }
  if (!st.isFile()) {
    errors.push(`${label}: ${relPath} is not a regular file`);
    return null;
  }
  let bytes;
  try {
    bytes = readFileSync(full);
  } catch (err) {
    errors.push(`${label}: cannot read ${relPath}: ${err.message}`);
    return null;
  }
  if (bytes.length > maxBytes) {
    errors.push(`${label}: ${relPath} is ${bytes.length} bytes (max ${maxBytes})`);
  }
  try {
    const parsed = parseWebp(bytes);
    return { ...parsed, bytes: bytes.length };
  } catch (err) {
    errors.push(`${label}: ${relPath} is not a real WebP (${err.message})`);
    return null;
  }
}

function validateVideoSourceUrl(errors, label, item, url) {
  if (item.provider === 'youtube') {
    if (url.hostname !== 'www.youtube.com') {
      errors.push(`${label}: YouTube sourceUrl host must be www.youtube.com (got ${url.hostname})`);
    }
    if (url.pathname !== '/watch') {
      errors.push(`${label}: YouTube sourceUrl path must be /watch (got ${url.pathname})`);
    }
    const v = url.searchParams.getAll('v');
    if (v.length !== 1) {
      errors.push(`${label}: YouTube sourceUrl must contain exactly one v=<videoId> parameter`);
    } else if (typeof item.videoId === 'string' && v[0] !== item.videoId) {
      errors.push(`${label}: YouTube sourceUrl v=${v[0]} does not match videoId ${item.videoId}`);
    }
    const t = url.searchParams.getAll('t');
    if (Number.isInteger(item.start) && item.start >= 0) {
      if (item.start > 0) {
        const expected = `${item.start}s`;
        if (t.length !== 1 || t[0] !== expected) {
          errors.push(`${label}: YouTube sourceUrl must use t=${expected} when start is ${item.start}`);
        }
      } else if (t.length > 0) {
        errors.push(`${label}: YouTube sourceUrl must omit t when start is 0`);
      }
    }
  } else if (item.provider === 'dailymotion') {
    if (url.hostname !== 'www.dailymotion.com') {
      errors.push(`${label}: Dailymotion sourceUrl host must be www.dailymotion.com (got ${url.hostname})`);
    }
    const expectedPath = `/video/${item.videoId}`;
    if (url.pathname !== expectedPath) {
      errors.push(`${label}: Dailymotion sourceUrl path must be ${expectedPath} (got ${url.pathname})`);
    }
    const starts = url.searchParams.getAll('start');
    if (starts.length > 1) {
      errors.push(`${label}: Dailymotion sourceUrl must not repeat start`);
    }
    if (starts.length === 1 && Number.isInteger(item.start) && item.start >= 0 && starts[0] !== String(item.start)) {
      errors.push(`${label}: Dailymotion sourceUrl start=${starts[0]} does not match start ${item.start}`);
    }
  }
}

export function validateMediaItem({ qid, item, root: baseRoot }) {
  const errors = [];
  const qNN = String(qid).padStart(2, '0');
  const base = `Q${qNN}`;
  if (!isPlainObject(item)) return [`${base}: media entry must be a plain object`];

  const rawId = typeof item.id === 'string' ? item.id.trim() : '';
  const label = `${base}${rawId ? ` ${rawId}` : ''}`;

  if (item.type !== 'photo' && item.type !== 'video') {
    errors.push(`${label}: type must be "photo" or "video" (got ${JSON.stringify(item.type)})`);
    return errors;
  }

  const allowed = item.type === 'photo' ? PHOTO_FIELDS : VIDEO_FIELDS;
  for (const key of Object.keys(item)) {
    if (!allowed.includes(key)) errors.push(`${label}: unexpected field "${key}"`);
  }

  if (typeof item.id !== 'string') {
    errors.push(`${label}: id must be a string matching q${qNN}-<lowercase-kebab>`);
  } else {
    if (item.id !== item.id.trim()) errors.push(`${label}: id must not have surrounding whitespace`);
    const match = ID_RE.exec(item.id);
    if (!match) {
      errors.push(`${label}: id ${JSON.stringify(item.id)} must match qNN-<lowercase-kebab>`);
    } else if (match[1] !== qNN) {
      errors.push(`${label}: id prefix q${match[1]} must match question q${qNN}`);
    }
  }

  checkText(errors, `${label} caption`, item.caption, 30, 280);
  checkText(errors, `${label} credit`, item.credit, 3, 120);
  checkText(errors, `${label} sourceLabel`, item.sourceLabel, 3, 80);
  const sourceUrl = checkHttpsUrl(errors, `${label} sourceUrl`, item.sourceUrl);

  if (item.type === 'photo') {
    if (!VISUAL_KINDS.has(item.visualKind)) {
      errors.push(`${label}: visualKind must be one of ${[...VISUAL_KINDS].join(', ')}`);
    }
    if (
      item.visualKind === 'comparison'
      && typeof item.caption === 'string'
      && !item.caption.toLocaleLowerCase('tr-TR').includes('karşılaştırma')
    ) {
      errors.push(`${label}: comparison caption must mention "karşılaştırma"`);
    }
    checkText(errors, `${label} alt`, item.alt, 20, 240);
    if (typeof item.alt === 'string') {
      const lowerAlt = item.alt.trim().toLocaleLowerCase('tr-TR');
      if (/^(fotoğraf|görsel)\s*:/.test(lowerAlt)) {
        errors.push(`${label}: alt must not start with "Fotoğraf:" or "Görsel:"`);
      }
    }

    const srcOk = checkPhotoPath(errors, `${label} src`, item.src, qid, item.id, '1400');
    const thumbOk = checkPhotoPath(errors, `${label} thumb`, item.thumb, qid, item.id, '480');
    const widthOk = Number.isInteger(item.width) && item.width > 0;
    const heightOk = Number.isInteger(item.height) && item.height > 0;
    if (!widthOk) errors.push(`${label}: width must be a positive integer`);
    if (!heightOk) errors.push(`${label}: height must be a positive integer`);
    if (widthOk && heightOk && Math.max(item.width, item.height) > 1400) {
      errors.push(`${label}: long edge ${Math.max(item.width, item.height)} exceeds 1400 px`);
    }

    let full = null;
    if (srcOk && typeof item.src === 'string') {
      full = readWebpAsset({
        root: baseRoot,
        relPath: item.src,
        maxBytes: LIMITS.fullBytes,
        label: `${label} src`,
        errors,
      });
    }
    if (full) {
      if (Math.max(full.width, full.height) > 1400) {
        errors.push(`${label} src: actual long edge ${Math.max(full.width, full.height)} exceeds 1400 px`);
      }
      if (widthOk && item.width !== full.width) {
        errors.push(`${label}: width ${item.width} does not match WebP width ${full.width}`);
      }
      if (heightOk && item.height !== full.height) {
        errors.push(`${label}: height ${item.height} does not match WebP height ${full.height}`);
      }
    }

    let thumb = null;
    if (thumbOk && typeof item.thumb === 'string') {
      thumb = readWebpAsset({
        root: baseRoot,
        relPath: item.thumb,
        maxBytes: LIMITS.thumbBytes,
        label: `${label} thumb`,
        errors,
      });
    }
    if (thumb) {
      if (thumb.width > 480) errors.push(`${label} thumb: actual width ${thumb.width} exceeds 480 px`);
      const fullDims = full || (widthOk && heightOk ? { width: item.width, height: item.height } : null);
      if (fullDims) {
        const expectedHeight = (thumb.width * fullDims.height) / fullDims.width;
        if (Math.abs(thumb.height - expectedHeight) > 1) {
          errors.push(
            `${label} thumb: aspect ratio ${thumb.width}x${thumb.height} does not match full ${fullDims.width}x${fullDims.height} within 1 px`,
          );
        }
      }
    }
  }

  if (item.type === 'video') {
    if (!PROVIDERS.has(item.provider)) {
      errors.push(`${label}: provider must be "youtube" or "dailymotion"`);
    }
    if (typeof item.videoId !== 'string') {
      errors.push(`${label}: videoId must be a string`);
    } else if (item.provider === 'youtube' && !YT_ID_RE.test(item.videoId)) {
      errors.push(`${label}: YouTube videoId must be 11 chars [A-Za-z0-9_-]`);
    } else if (item.provider === 'dailymotion' && !DM_ID_RE.test(item.videoId)) {
      errors.push(`${label}: Dailymotion videoId must be 6–10 chars [A-Za-z0-9]`);
    }

    checkText(errors, `${label} title`, item.title, 10, 140);
    checkText(errors, `${label} channel`, item.channel, 2, 80);

    const startOk = Number.isInteger(item.start) && item.start >= 0;
    if (!startOk) errors.push(`${label}: start must be an integer >= 0`);
    if (item.end !== undefined) {
      const endOk = Number.isInteger(item.end);
      if (!endOk) errors.push(`${label}: end must be an integer when present`);
      if (endOk && startOk) {
        if (!(item.end > item.start)) {
          errors.push(`${label}: end (${item.end}) must be greater than start (${item.start})`);
        }
        if (item.end > item.start + 300) {
          errors.push(`${label}: end (${item.end}) must be <= start + 300 (${item.start + 300})`);
        }
      }
    }
    if (typeof item.embed !== 'boolean') errors.push(`${label}: embed must be a boolean`);

    const posterOk = checkPosterPath(errors, `${label} poster`, item.poster, qid, item.id);
    if (item.posterWidth !== 640) errors.push(`${label}: posterWidth must be 640`);
    if (item.posterHeight !== 360) errors.push(`${label}: posterHeight must be 360`);
    if (posterOk) {
      const poster = readWebpAsset({
        root: baseRoot,
        relPath: item.poster,
        maxBytes: LIMITS.posterBytes,
        label: `${label} poster`,
        errors,
      });
      if (poster && (poster.width !== 640 || poster.height !== 360)) {
        errors.push(`${label} poster: actual WebP dimensions ${poster.width}x${poster.height} must be 640x360`);
      }
    }

    if (sourceUrl) validateVideoSourceUrl(errors, label, item, sourceUrl);
  }

  return errors;
}

export function validateEvidenceTree({ root: baseRoot, referencedAssets, allowedFolders } = {}) {
  const errors = [];
  const refs = new Set(referencedAssets instanceof Map ? referencedAssets.keys() : referencedAssets || []);
  const evidenceDir = join(baseRoot, 'assets', 'evidence');
  if (!existsSync(evidenceDir)) {
    for (const ref of refs) errors.push(`referenced asset missing (assets/evidence directory absent): ${ref}`);
    return errors;
  }
  if (!statSync(evidenceDir).isDirectory()) {
    errors.push('assets/evidence exists but is not a directory');
    return errors;
  }
  const files = new Set();
  function walk(absDir, relDir) {
    for (const entry of readdirSync(absDir, { withFileTypes: true })) {
      const rel = `${relDir}/${entry.name}`;
      const abs = join(absDir, entry.name);
      if (entry.isDirectory()) {
        if (relDir !== 'assets/evidence' || !/^q[0-9]{2}$/.test(entry.name)) {
          errors.push(`unexpected directory under assets/evidence: ${rel}`);
        } else if (allowedFolders && !allowedFolders.has(entry.name)) {
          errors.push(`question folder does not match any question id: ${rel}`);
        }
        walk(abs, rel);
      } else if (entry.isFile()) {
        files.add(rel);
      } else {
        errors.push(`unexpected non-regular file under assets/evidence: ${rel}`);
      }
    }
  }
  walk(evidenceDir, 'assets/evidence');

  for (const file of files) {
    if (!refs.has(file)) errors.push(`orphan asset not referenced by key.json media: ${file}`);
    const match = EVIDENCE_FILE_RE.exec(file);
    if (!match) {
      errors.push(`unexpected file under assets/evidence (only expected qNN-<slug>-{1400,480,poster-640}.webp): ${file}`);
    } else if (match[1] !== match[2]) {
      errors.push(`asset filename prefix does not match its question folder: ${file}`);
    }
  }
  for (const ref of refs) {
    if (!files.has(ref)) errors.push(`referenced asset missing from assets/evidence: ${ref}`);
  }
  return errors;
}

export function validateMediaData({ key, root: baseRoot, exam }) {
  const errors = [];
  const answers = key?.answers;
  if (!isPlainObject(answers)) return ['key.answers must be an object'];
  const allowedFolders = new Set(
    Object.keys(answers)
      .filter((k) => /^[0-9]+$/.test(k))
      .map((k) => qFolder(Number(k))),
  );
  const seenIds = new Map();
  const referencedAssets = new Map();

  for (const [answerKey, answer] of Object.entries(answers)) {
    const qid = Number(answerKey);
    const qNN = String(qid).padStart(2, '0');
    const prefix = `Q${qNN}`;
    if (!Number.isInteger(qid) || qid < 1) {
      errors.push(`answer key ${JSON.stringify(answerKey)} must be a positive question id`);
      continue;
    }
    if (!isPlainObject(answer)) continue;
    if (!Object.prototype.hasOwnProperty.call(answer, 'media')) continue;

    const media = answer.media;
    if (!Array.isArray(media)) {
      errors.push(`${prefix}: media must be an array when present`);
      continue;
    }
    if (media.length < 1 || media.length > 4) {
      errors.push(`${prefix}: media must contain 1–4 items when present (got ${media.length})`);
    }
    for (let i = 0; i < media.length; i += 1) {
      const item = media[i];
      errors.push(...validateMediaItem({ qid, item, root: baseRoot }));
      if (!isPlainObject(item)) continue;
      if (typeof item.id === 'string') {
        if (seenIds.has(item.id)) {
          errors.push(`${prefix}: duplicate media id ${JSON.stringify(item.id)} (already used in ${seenIds.get(item.id)})`);
        } else {
          seenIds.set(item.id, prefix);
        }
      }
      for (const field of ['src', 'thumb', 'poster']) {
        const value = item[field];
        if (typeof value !== 'string' || !value) continue;
        if (referencedAssets.has(value)) {
          errors.push(`${prefix} ${item.id || `#${i}`}: asset path referenced more than once: ${value}`);
        } else {
          referencedAssets.set(value, `${prefix} ${item.id || `#${i}`}`);
        }
      }
    }
  }

  if (exam !== undefined && exam !== null) {
    errors.push(...validateCaptionPrefixes({ exam, key }));
  }
  errors.push(...validateEvidenceTree({ root: baseRoot, referencedAssets, allowedFolders }));
  return errors;
}

export function collectMediaEntries(key) {
  const entries = [];
  for (const [answerKey, answer] of Object.entries(key?.answers || {})) {
    if (!isPlainObject(answer) || !Array.isArray(answer.media)) continue;
    for (const item of answer.media) {
      if (isPlainObject(item)) entries.push({ qid: Number(answerKey), item });
    }
  }
  return entries;
}

function partPrefixProblem(inner, partCount) {
  if (!inner) return 'empty selector';
  const maxCode = 96 + partCount;
  const maxLetter = String.fromCharCode(maxCode);
  const seen = new Set();
  for (const raw of inner.split(',')) {
    const token = raw.trim();
    if (!token) return 'empty selector';
    const single = /^([a-z])$/.exec(token);
    const range = /^([a-z])\s*([–-])\s*([a-z])$/.exec(token);
    let letters;
    if (single) {
      letters = [single[1]];
    } else if (range) {
      const start = range[1].charCodeAt(0);
      const end = range[3].charCodeAt(0);
      if (start > end) return `reversed range "${token}"`;
      letters = [];
      for (let code = start; code <= end; code += 1) letters.push(String.fromCharCode(code));
    } else {
      return `unknown selector "${token}"`;
    }
    for (const letter of letters) {
      if (letter.charCodeAt(0) > maxCode) return `part letter ${letter} out of range a–${maxLetter}`;
      if (seen.has(letter)) return `duplicate part letter ${letter}`;
      seen.add(letter);
    }
  }
  return null;
}

export function validateCaptionPrefixes({ exam, key } = {}) {
  const errors = [];
  const questions = exam?.questions;
  if (!Array.isArray(questions)) return ['exam.questions must be an array to validate caption prefixes'];
  for (const question of questions) {
    if (!isPlainObject(question)) continue;
    const parts = Array.isArray(question.parts) ? question.parts : [];
    if (!parts.length) continue;
    const answer = isPlainObject(key?.answers) ? key.answers[String(question.id)] : undefined;
    const media = Array.isArray(answer?.media) ? answer.media : [];
    if (!media.length) continue;
    const qNN = String(question.id).padStart(2, '0');
    for (const item of media) {
      if (!isPlainObject(item)) continue;
      const label = `Q${qNN}${typeof item.id === 'string' && item.id ? ` ${item.id}` : ''}`;
      const caption = typeof item.caption === 'string' ? item.caption : '';
      const match = /^\(([^)]*)\)/.exec(caption);
      if (!match) {
        errors.push(`${label}: caption missing part prefix "(a)", "(a, b)", "(a–c)" or "(Bağlam)"`);
        continue;
      }
      const inner = match[1];
      if (inner === 'Bağlam') continue;
      const problem = partPrefixProblem(inner, parts.length);
      if (problem) errors.push(`${label}: caption has invalid part prefix "(${inner})": ${problem}`);
    }
  }
  return errors;
}

export function validateEvidenceJsLeakage({ source, entries = [] } = {}) {
  const errors = [];
  if (typeof source !== 'string') return ['assets/js/evidence.js source must be provided as text'];
  const concretePath = /assets\\?\/evidence\\?\/q[0-9]{2}(?![0-9])/.exec(source);
  if (concretePath) {
    errors.push(`assets/js/evidence.js must not hard-code a concrete evidence path (found ${JSON.stringify(concretePath[0])})`);
  }
  for (const { item } of entries) {
    if (!isPlainObject(item)) continue;
    for (const field of ['id', 'videoId', 'sourceUrl', 'caption', 'alt']) {
      const value = item[field];
      if (typeof value !== 'string' || value.length < 3) continue;
      const escapedValue = JSON.stringify(value).slice(1, -1);
      if (source.includes(value) || (escapedValue !== value && source.includes(escapedValue))) {
        errors.push(`assets/js/evidence.js leaks ${field} from ${item.id || '(unnamed)'}: ${JSON.stringify(value)}`);
      }
    }
  }
  return errors;
}

export function validateLeakage({ examRaw, shellSources = {}, entries = [] }) {
  const errors = [];
  if (typeof examRaw !== 'string') {
    errors.push('data/exam.json source must be provided as text');
  } else {
    if (examRaw.includes('"media"')) errors.push('data/exam.json must not contain a "media" field');
    if (examRaw.includes('assets/evidence')) errors.push('data/exam.json must not contain assets/evidence paths');
    const needles = [];
    for (const { item } of entries) {
      for (const field of ['id', 'videoId', 'sourceUrl', 'caption']) {
        const value = item[field];
        if (typeof value === 'string' && value.length >= 3) {
          needles.push({ field, value, id: item.id || '(unnamed)' });
        }
      }
    }
    for (const { field, value, id } of needles) {
      const escapedValue = JSON.stringify(value).slice(1, -1);
      if (examRaw.includes(value) || (escapedValue !== value && examRaw.includes(escapedValue))) {
        errors.push(`data/exam.json leaks ${field} from ${id}: ${JSON.stringify(value)}`);
      }
    }
  }

  const ids = [];
  for (const { item } of entries) {
    if (typeof item.id === 'string' && item.id && !ids.includes(item.id)) ids.push(item.id);
  }
  for (const file of SHELL_FILES) {
    if (!Object.prototype.hasOwnProperty.call(shellSources, file)) {
      errors.push(`runtime shell source missing for leakage scan: ${file}`);
      continue;
    }
    const body = shellSources[file];
    if (typeof body !== 'string') {
      errors.push(`${file} source must be text`);
      continue;
    }
    if (body.includes('assets/evidence')) errors.push(`${file} must not hard-code assets/evidence`);
    for (const id of ids) {
      if (body.includes(id)) errors.push(`${file} must not hard-code media id ${id}`);
    }
  }
  return errors;
}

/* ------------------------------- fixtures -------------------------------- */

// Real libwebp-encoded 2x2 WebPs (created once with `cwebp` from tiny RGBA
// images) so the parser is checked against bytes it did not synthesise.
const REAL_WEBP = {
  vp8: 'UklGRjoAAABXRUJQVlA4IC4AAADQAQCdASoCAAIAAUAmJYwCdAEO9sV+AAD+9f+5d+TMSiPhWBJWrN0sMJgdgAAA',
  vp8l: 'UklGRiAAAABXRUJQVlA4TBQAAAAvAUAAEA8wPIMyUP8DjAdUIKL/AQ==',
  vp8x: 'UklGRlAAAABXRUJQVlA4WAoAAAAQAAAAAQAAAQAAQUxQSAUAAAAAgP+A/wBWUDggJAAAAFABAJ0BKgIAAgABQCYlAE6AKAAA/vgjb1rz9yMAODZIprsAAA==',
};

function riffChunk(fourcc, payload) {
  const header = Buffer.alloc(8);
  header.write(fourcc, 0, 4, 'latin1');
  header.writeUInt32LE(payload.length, 4);
  const pad = payload.length & 1 ? Buffer.from([0]) : Buffer.alloc(0);
  return Buffer.concat([header, payload, pad]);
}

function vp8Payload(width, height, padBytes = 0) {
  const payload = Buffer.alloc(10 + padBytes);
  payload[0] = 0x10; // key frame (frame_type bit 0 === 0)
  payload[3] = 0x9d;
  payload[4] = 0x01;
  payload[5] = 0x2a;
  payload.writeUInt16LE(width & 0x3fff, 6);
  payload.writeUInt16LE(height & 0x3fff, 8);
  return payload;
}

function vp8lPayload(width, height, padBytes = 0) {
  const payload = Buffer.alloc(5 + padBytes);
  payload[0] = 0x2f;
  const bits = (((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14)) >>> 0;
  payload.writeUInt32LE(bits, 1);
  return payload;
}

function synthWebp({ width, height, format = 'VP8', padBytes = 0 }) {
  let chunks;
  if (format === 'VP8') {
    chunks = [riffChunk('VP8 ', vp8Payload(width, height, padBytes))];
  } else if (format === 'VP8L') {
    chunks = [riffChunk('VP8L', vp8lPayload(width, height, padBytes))];
  } else if (format === 'VP8X') {
    const x = Buffer.alloc(10);
    x.writeUIntLE(width - 1, 4, 3);
    x.writeUIntLE(height - 1, 7, 3);
    chunks = [riffChunk('VP8X', x), riffChunk('VP8 ', vp8Payload(width, height, padBytes))];
  } else {
    throw new Error(`unknown synthetic WebP format ${format}`);
  }
  const body = Buffer.concat([Buffer.from('WEBP', 'latin1'), ...chunks]);
  const header = Buffer.alloc(8);
  header.write('RIFF', 0, 4, 'latin1');
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}

function synthWebpOfSize(options, size) {
  const base = synthWebp(options);
  if (base.length > size) throw new Error(`base WebP ${base.length} exceeds target ${size}`);
  let padBytes = size - base.length;
  let out = synthWebp({ ...options, padBytes });
  if (out.length !== size) {
    padBytes += size - out.length;
    out = synthWebp({ ...options, padBytes });
  }
  assert.equal(out.length, size, 'synthetic WebP fixture must hit exact byte size');
  return out;
}

function writeAsset(baseRoot, relPath, bytes) {
  const full = join(baseRoot, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, bytes);
}

function tempRoot(t, prefix = 'feriha-evidence-test-') {
  const base = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  return base;
}

function validPhotoItem({ qid = 1, slug = 'aksoy-apartmani' } = {}) {
  const folder = qFolder(qid);
  const id = `${folder}-${slug}`;
  return {
    type: 'photo',
    id,
    caption: 'Aksoy Apartmanı’nın Etiler’deki girişi; karşısında Çamlık Parkı görünür.',
    credit: 'Resmî tanıtım karesi',
    sourceLabel: 'Resmî kaynak · 2011',
    sourceUrl: 'https://example.com/aksoy',
    src: `assets/evidence/${folder}/${id}-1400.webp`,
    thumb: `assets/evidence/${folder}/${id}-480.webp`,
    width: 1400,
    height: 900,
    visualKind: 'frame',
    alt: 'Aksoy Apartmanı’nın giriş kapısı ve karşısındaki park',
  };
}

function validVideoItem({
  qid = 1,
  slug = 'sahne-video',
  provider = 'youtube',
  videoId = 'dQw4w9WgXcQ',
  embed = false,
  start = 95,
  end = 155,
} = {}) {
  const folder = qFolder(qid);
  const id = `${folder}-${slug}`;
  const sourceUrl = provider === 'youtube'
    ? `https://www.youtube.com/watch?v=${videoId}${start > 0 ? `&t=${start}s` : ''}`
    : `https://www.dailymotion.com/video/${videoId}${start > 0 ? `?start=${start}` : ''}`;
  const item = {
    type: 'video',
    id,
    caption: '(a) Rıza, apartmanın önünde parkı işaret ediyor.',
    credit: provider === 'youtube' ? 'Resmî YouTube kanalı' : 'Resmî Dailymotion kanalı',
    sourceLabel: provider === 'youtube' ? 'YouTube · 1. bölüm' : 'Dailymotion · 1. bölüm',
    sourceUrl,
    provider,
    videoId,
    title: 'Rıza apartmanın önünde parkı gösteriyor',
    channel: 'Resmî Kanal',
    start,
    poster: `assets/evidence/${folder}/${id}-poster-640.webp`,
    posterWidth: 640,
    posterHeight: 360,
    embed,
  };
  if (end !== undefined) item.end = end;
  return item;
}

function buildValidKey() {
  return {
    answers: {
      '1': {
        correctId: 'd',
        answer: ['Aksoy Apartmanı'],
        evidence: ['Örnek kanıt metni.'],
        media: [
          validPhotoItem({ qid: 1 }),
          validVideoItem({
            qid: 1,
            slug: 'sahne-video',
            provider: 'youtube',
            videoId: 'dQw4w9WgXcQ',
            embed: false,
            start: 95,
            end: 155,
          }),
        ],
      },
      '2': {
        correctId: 'a',
        answer: ['Mor'],
        evidence: ['Örnek kanıt metni.'],
        media: [
          validVideoItem({
            qid: 2,
            slug: 'dailymotion-kanit',
            provider: 'dailymotion',
            videoId: 'x7abc12',
            embed: true,
            start: 42,
            end: 90,
          }),
        ],
      },
    },
  };
}

function writeValidFixtureAssets(baseRoot) {
  // Use all three WebP chunk formats across the fixture assets.
  writeAsset(baseRoot, 'assets/evidence/q01/q01-aksoy-apartmani-1400.webp', synthWebp({ width: 1400, height: 900, format: 'VP8' }));
  writeAsset(baseRoot, 'assets/evidence/q01/q01-aksoy-apartmani-480.webp', synthWebp({ width: 480, height: 308, format: 'VP8L' }));
  writeAsset(baseRoot, 'assets/evidence/q01/q01-sahne-video-poster-640.webp', synthWebp({ width: 640, height: 360, format: 'VP8X' }));
  writeAsset(baseRoot, 'assets/evidence/q02/q02-dailymotion-kanit-poster-640.webp', synthWebp({ width: 640, height: 360, format: 'VP8' }));
}

function makeFixture(t, { mutateKey, mutateFiles } = {}) {
  const base = tempRoot(t);
  const key = buildValidKey();
  writeValidFixtureAssets(base);
  if (mutateFiles) mutateFiles(base, key);
  if (mutateKey) mutateKey(key);
  return { root: base, key };
}

function expectValidationErrors(t, mutateKey, pattern, message, { mutateFiles } = {}) {
  const { root: base, key } = makeFixture(t, { mutateKey, mutateFiles });
  const errors = validateMediaData({ key, root: base });
  assert.ok(
    errors.some((error) => pattern.test(error)),
    `${message}: expected error matching ${pattern}, got ${JSON.stringify(errors)}`,
  );
}

function expectValidationPasses(t, mutateKey, message, { mutateFiles } = {}) {
  const { root: base, key } = makeFixture(t, { mutateKey, mutateFiles });
  const errors = validateMediaData({ key, root: base });
  assert.deepEqual(errors, [], message);
}

const photoOf = (key, qid = '1', index = 0) => key.answers[qid].media[index];
const videoOf = (key, qid = '1', index = 1) => key.answers[qid].media[index];

/* -------------------------------- tests ---------------------------------- */

test('parseWebp reads real libwebp VP8, VP8L and VP8X samples', () => {
  const expectations = [
    ['vp8', 'VP8'],
    ['vp8l', 'VP8L'],
    ['vp8x', 'VP8X'],
  ];
  for (const [key, format] of expectations) {
    const parsed = parseWebp(Buffer.from(REAL_WEBP[key], 'base64'));
    assert.equal(parsed.width, 2, `${format} width`);
    assert.equal(parsed.height, 2, `${format} height`);
    assert.equal(parsed.format, format, `${format} chunk type`);
  }
});

test('parseWebp reads synthetic VP8, VP8L and VP8X dimensions', () => {
  const cases = [
    [{ width: 1400, height: 900, format: 'VP8' }, 'VP8'],
    [{ width: 480, height: 308, format: 'VP8L' }, 'VP8L'],
    [{ width: 640, height: 360, format: 'VP8X' }, 'VP8X'],
    [{ width: 900, height: 1400, format: 'VP8' }, 'VP8'],
    [{ width: 1, height: 1, format: 'VP8L' }, 'VP8L'],
    [{ width: 1400, height: 1400, format: 'VP8X' }, 'VP8X'],
  ];
  for (const [options, format] of cases) {
    const parsed = parseWebp(synthWebp(options));
    assert.equal(parsed.width, options.width, `${format} ${options.width}x${options.height}`);
    assert.equal(parsed.height, options.height, `${format} ${options.width}x${options.height}`);
    assert.equal(parsed.format, format);
  }
});

test('parseWebp rejects non-WebP, truncated and corrupt chunks', () => {
  const valid = synthWebp({ width: 640, height: 360, format: 'VP8' });
  const badInputs = [
    ['empty', Buffer.alloc(0), /too short/i],
    ['PNG-ish', Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'), /RIFF\/WEBP|too short/i],
    ['truncated header', valid.subarray(0, 10), /too short|RIFF/i],
    ['wrong RIFF size', (() => { const b = Buffer.from(valid); b.writeUInt32LE(b.length, 4); return b; })(), /RIFF size/i],
    ['no image chunk', (() => { const body = Buffer.concat([Buffer.from('WEBP'), riffChunk('JUNK', Buffer.from('abcd'))]); const b = Buffer.alloc(8); b.write('RIFF', 0, 4, 'latin1'); b.writeUInt32LE(body.length, 4); return Buffer.concat([b, body]); })(), /no VP8/i],
    ['bad VP8 start code', (() => { const b = Buffer.from(valid); b[23] = 0x00; return b; })(), /VP8 start code/i],
    ['bad VP8L signature', (() => { const p = Buffer.from(vp8lPayload(10, 10)); p[0] = 0x00; const body = Buffer.concat([Buffer.from('WEBP'), riffChunk('VP8L', p)]); const b = Buffer.alloc(8); b.write('RIFF', 0, 4, 'latin1'); b.writeUInt32LE(body.length, 4); return Buffer.concat([b, body]); })(), /VP8L signature/i],
    ['truncated chunk payload', (() => { const b = Buffer.from(valid); b.writeUInt32LE(9999, 16); return b; })(), /truncated|RIFF size/i],
  ];
  for (const [name, bytes, pattern] of badInputs) {
    assert.throws(() => parseWebp(bytes), pattern, `${name} should be rejected`);
  }
});

test('valid populated media fixture passes every data and asset check', (t) => {
  expectValidationPasses(t, undefined, 'valid photo + YouTube link-out + Dailymotion embed fixture');
});

test('real libwebp files validate end to end from a temp directory', (t) => {
  const base = tempRoot(t, 'feriha-evidence-real-');
  const key = {
    answers: {
      '1': {
        media: [{ ...validPhotoItem({ qid: 1, slug: 'gercek-webp' }), width: 2, height: 2 }],
      },
    },
  };
  const item = key.answers['1'].media[0];
  writeAsset(base, item.src, Buffer.from(REAL_WEBP.vp8, 'base64'));
  writeAsset(base, item.thumb, Buffer.from(REAL_WEBP.vp8l, 'base64'));
  assert.deepEqual(validateMediaData({ key, root: base }), []);
});

test('media is optional; when present it must be a non-empty array of 1–4 plain objects', (t) => {
  const base = tempRoot(t);
  const keyWithoutMedia = { answers: { '1': { correctId: 'a', answer: ['x'], evidence: ['x'] } } };
  assert.deepEqual(validateMediaData({ key: keyWithoutMedia, root: base }), [], 'absent media is allowed');
  mkdirSync(join(base, 'assets', 'evidence'), { recursive: true });
  assert.deepEqual(validateMediaData({ key: keyWithoutMedia, root: base }), [], 'empty evidence dir with no media is allowed');

  for (const [name, media, pattern] of [
    ['empty array', [], /1–4/],
    ['null', null, /must be an array/],
    ['string', 'nope', /must be an array/],
    ['object', {}, /must be an array/],
    ['5 items', Array.from({ length: 5 }, () => validPhotoItem()), /1–4/],
  ]) {
    expectValidationErrors(t, (key) => {
      key.answers['1'].media = media;
    }, pattern, name);
  }
  for (const [name, entry] of [['null entry', null], ['array entry', []], ['string entry', 'photo']]) {
    expectValidationErrors(t, (key) => {
      key.answers['1'].media = [entry];
    }, /plain object/, name);
  }
});

test('media ids are globally unique and follow qNN-<lowercase-kebab> for their question', (t) => {
  expectValidationErrors(t, (key) => {
    key.answers['2'].media[0].id = photoOf(key).id;
  }, /duplicate media id/, 'duplicate id across questions');
  expectValidationErrors(t, (key) => {
    key.answers['1'].media.push({ ...photoOf(key) });
  }, /duplicate media id/, 'duplicate id within an answer');
  expectValidationErrors(t, (key) => {
    photoOf(key).id = 'q02-aksoy-apartmani';
  }, /must match question q01/, 'wrong question prefix');

  const badIds = [
    'q01-Aksoy-apartmani',
    'q01-aksoy_apartmani',
    'q01-aksoy--apartmani',
    'q01-aksoy-apartmani-',
    'q01-çamlık-parkı',
    'q1-aksoy-apartmani',
    'q01',
    '',
  ];
  for (const bad of badIds) {
    expectValidationErrors(t, (key) => {
      photoOf(key).id = bad;
    }, /lowercase-kebab/, `invalid id ${JSON.stringify(bad)}`);
  }
  expectValidationErrors(t, (key) => {
    photoOf(key).id = 123;
  }, /id must be a string/, 'non-string id');
  expectValidationErrors(t, (key) => {
    photoOf(key).id = ' q01-aksoy-apartmani ';
  }, /surrounding whitespace/, 'padded id');
});

test('common fields enforce SCHEMA lengths, clean strings and absolute https sourceUrl', (t) => {
  const cases = [
    ['caption too short', (key) => { photoOf(key).caption = 'a'.repeat(29); }, /caption.*outside 30–280/],
    ['caption too long', (key) => { photoOf(key).caption = 'a'.repeat(281); }, /caption.*outside 30–280/],
    ['caption non-string', (key) => { photoOf(key).caption = 42; }, /caption: must be a string/],
    ['caption padded', (key) => { photoOf(key).caption = ` ${photoOf(key).caption}`; }, /caption: must not have leading/],
    ['caption newline', (key) => { photoOf(key).caption = `${photoOf(key).caption}\nİkinci satır`; }, /caption: must be single-line/],
    ['caption raw HTML', (key) => { photoOf(key).caption = `${photoOf(key).caption} <b>kalın</b>`; }, /caption: must not contain raw HTML/],
    ['caption template garble', (key) => { photoOf(key).caption = 'undefined değeri burada açıklanıyor ve yeterince uzun.'; }, /caption: contains garbled/],
    ['credit too short', (key) => { photoOf(key).credit = 'ab'; }, /credit.*outside 3–120/],
    ['credit too long', (key) => { photoOf(key).credit = 'a'.repeat(121); }, /credit.*outside 3–120/],
    ['sourceLabel too short', (key) => { photoOf(key).sourceLabel = 'ab'; }, /sourceLabel.*outside 3–80/],
    ['sourceLabel too long', (key) => { photoOf(key).sourceLabel = 'a'.repeat(81); }, /sourceLabel.*outside 3–80/],
    ['sourceUrl http', (key) => { photoOf(key).sourceUrl = 'http://example.com/aksoy'; }, /absolute https URL/],
    ['sourceUrl relative', (key) => { photoOf(key).sourceUrl = 'example.com/aksoy'; }, /absolute https URL/],
    ['sourceUrl javascript', (key) => { photoOf(key).sourceUrl = 'javascript:alert(1)'; }, /absolute https URL/],
    ['sourceUrl empty', (key) => { photoOf(key).sourceUrl = '   '; }, /sourceUrl: must not be empty/],
    ['sourceUrl credentials', (key) => { photoOf(key).sourceUrl = 'https://user:pass@example.com/aksoy'; }, /absolute https URL/],
    ['sourceUrl whitespace inside', (key) => { photoOf(key).sourceUrl = 'https://example.com/a b'; }, /whitespace/],
    ['unknown extra field', (key) => { photoOf(key).extra = 'x'; }, /unexpected field "extra"/],
    ['missing credit', (key) => { delete photoOf(key).credit; }, /credit: must be a string/],
    ['missing sourceUrl', (key) => { delete photoOf(key).sourceUrl; }, /sourceUrl: must be a non-empty/],
    ['invalid type', (key) => { photoOf(key).type = 'audio'; }, /type must be "photo" or "video"/],
  ];
  for (const [name, mutate, pattern] of cases) expectValidationErrors(t, mutate, pattern, name);

  expectValidationPasses(t, (key) => {
    photoOf(key).caption = 'a'.repeat(30);
    photoOf(key).credit = 'abc';
    photoOf(key).sourceLabel = 'abc';
    photoOf(key).alt = 'a'.repeat(20);
  }, 'lower text boundaries accepted');
  expectValidationPasses(t, (key) => {
    photoOf(key).caption = 'a'.repeat(280);
    photoOf(key).credit = 'a'.repeat(120);
    photoOf(key).sourceLabel = 'a'.repeat(80);
    photoOf(key).alt = 'a'.repeat(240);
  }, 'upper text boundaries accepted');
});

test('photo paths must be exact question-folder WebP names derived from the item id', (t) => {
  const cases = [
    ['wrong folder', (key) => { photoOf(key).src = 'assets/evidence/q02/q01-aksoy-apartmani-1400.webp'; }, /must live in assets\/evidence\/q01/],
    ['wrong suffix on src', (key) => { photoOf(key).src = 'assets/evidence/q01/q01-aksoy-apartmani-1401.webp'; }, /path must match/],
    ['wrong suffix on thumb', (key) => { photoOf(key).thumb = 'assets/evidence/q01/q01-aksoy-apartmani-1400.webp'; }, /must end with -480\.webp/],
    ['slug mismatch', (key) => { photoOf(key).src = 'assets/evidence/q01/q01-other-slug-1400.webp'; }, /slug must match item id/],
    ['thumb slug mismatch', (key) => { photoOf(key).thumb = 'assets/evidence/q01/q01-other-slug-480.webp'; }, /slug must match item id/],
    ['remote src', (key) => { photoOf(key).src = 'https://example.com/q01-1400.webp'; }, /path must match/],
    ['wrong extension', (key) => { photoOf(key).thumb = 'assets/evidence/q01/q01-aksoy-apartmani-480.png'; }, /path must match/],
    ['single digit folder', (key) => { photoOf(key).src = 'assets/evidence/q1/q01-aksoy-apartmani-1400.webp'; }, /path must match/],
    ['uppercase slug', (key) => { photoOf(key).src = 'assets/evidence/q01/q01-Aksoy-apartmani-1400.webp'; }, /path must match/],
    ['padded path', (key) => { photoOf(key).src = ' assets/evidence/q01/q01-aksoy-apartmani-1400.webp'; }, /surrounding whitespace/],
    ['trailing newline path', (key) => { photoOf(key).src = 'assets/evidence/q01/q01-aksoy-apartmani-1400.webp\n'; }, /whitespace/],
    ['empty thumb', (key) => { photoOf(key).thumb = ''; }, /thumb: missing path/],
  ];
  for (const [name, mutate, pattern] of cases) expectValidationErrors(t, mutate, pattern, name);
});

test('photo files must exist, be real WebP containers and respect byte caps', (t) => {
  expectValidationErrors(t, undefined, /missing file/, 'missing full file', {
    mutateFiles: (base) => rmSync(join(base, 'assets/evidence/q01/q01-aksoy-apartmani-1400.webp')),
  });
  expectValidationErrors(t, undefined, /missing file/, 'missing thumb file', {
    mutateFiles: (base) => rmSync(join(base, 'assets/evidence/q01/q01-aksoy-apartmani-480.webp')),
  });
  expectValidationErrors(t, undefined, /not a real WebP/, 'text masquerading as WebP', {
    mutateFiles: (base) => writeAsset(base, 'assets/evidence/q01/q01-aksoy-apartmani-1400.webp', Buffer.from('not an image')),
  });
  expectValidationErrors(t, undefined, /not a real WebP/, 'JPEG masquerading as WebP', {
    mutateFiles: (base) => writeAsset(base, 'assets/evidence/q01/q01-aksoy-apartmani-1400.webp', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0])),
  });
  expectValidationErrors(t, undefined, /max 409600/, 'full image over 400 KB', {
    mutateFiles: (base) => writeAsset(base, 'assets/evidence/q01/q01-aksoy-apartmani-1400.webp', synthWebp({ width: 1400, height: 900, padBytes: LIMITS.fullBytes })),
  });
  expectValidationErrors(t, undefined, /max 92160/, 'thumb over 90 KB', {
    mutateFiles: (base) => writeAsset(base, 'assets/evidence/q01/q01-aksoy-apartmani-480.webp', synthWebp({ width: 480, height: 308, padBytes: LIMITS.thumbBytes })),
  });
  expectValidationPasses(t, undefined, 'exact byte caps are accepted', {
    mutateFiles: (base) => {
      writeAsset(base, 'assets/evidence/q01/q01-aksoy-apartmani-1400.webp', synthWebpOfSize({ width: 1400, height: 900, format: 'VP8' }, LIMITS.fullBytes));
      writeAsset(base, 'assets/evidence/q01/q01-aksoy-apartmani-480.webp', synthWebpOfSize({ width: 480, height: 308, format: 'VP8L' }, LIMITS.thumbBytes));
    },
  });
});

test('photo dimensions are parsed from WebP and checked against metadata, long edge, thumb width and aspect ratio', (t) => {
  const cases = [
    ['width mismatch', (key) => { photoOf(key).width = 1399; }, /width 1399 does not match WebP width 1400/],
    ['height mismatch', (key) => { photoOf(key).height = 899; }, /height 899 does not match WebP height 900/],
    ['non-integer width', (key) => { photoOf(key).width = 1400.5; }, /width must be a positive integer/],
    ['zero height', (key) => { photoOf(key).height = 0; }, /height must be a positive integer/],
    ['string width', (key) => { photoOf(key).width = '1400'; }, /width must be a positive integer/],
    ['negative height', (key) => { photoOf(key).height = -1; }, /height must be a positive integer/],
  ];
  for (const [name, mutate, pattern] of cases) expectValidationErrors(t, mutate, pattern, name);

  expectValidationErrors(t, (key) => {
    photoOf(key).width = 1401;
    photoOf(key).height = 900;
  }, /long edge 1401 exceeds 1400/, 'long edge over 1400 px', {
    mutateFiles: (base) => writeAsset(base, 'assets/evidence/q01/q01-aksoy-apartmani-1400.webp', synthWebp({ width: 1401, height: 900 })),
  });
  expectValidationErrors(t, undefined, /actual width 481 exceeds 480/, 'thumb over 480 px wide', {
    mutateFiles: (base) => writeAsset(base, 'assets/evidence/q01/q01-aksoy-apartmani-480.webp', synthWebp({ width: 481, height: 309, format: 'VP8L' })),
  });
  expectValidationErrors(t, undefined, /aspect ratio/, 'thumb aspect ratio mismatch', {
    mutateFiles: (base) => writeAsset(base, 'assets/evidence/q01/q01-aksoy-apartmani-480.webp', synthWebp({ width: 480, height: 320, format: 'VP8L' })),
  });
  expectValidationPasses(t, undefined, 'thumb aspect ratio within 1 px is accepted', {
    mutateFiles: (base) => writeAsset(base, 'assets/evidence/q01/q01-aksoy-apartmani-480.webp', synthWebp({ width: 480, height: 309, format: 'VP8L' })),
  });
  expectValidationPasses(t, (key) => {
    photoOf(key).width = 900;
    photoOf(key).height = 1400;
  }, 'portrait photo with 1400 tall long edge is accepted', {
    mutateFiles: (base) => {
      writeAsset(base, 'assets/evidence/q01/q01-aksoy-apartmani-1400.webp', synthWebp({ width: 900, height: 1400, format: 'VP8' }));
      writeAsset(base, 'assets/evidence/q01/q01-aksoy-apartmani-480.webp', synthWebp({ width: 308, height: 479, format: 'VP8L' }));
    },
  });
});

test('photo visualKind is an enum and alt enforces length plus banned prefixes', (t) => {
  for (const kind of ['frame', 'document', 'location', 'portrait', 'comparison']) {
    expectValidationPasses(t, (key) => {
      photoOf(key).visualKind = kind;
      if (kind === 'comparison') {
        photoOf(key).caption = 'Karşılaştırma: Aksoy Apartmanı girişi ve park.';
      }
    }, `visualKind ${kind}`);
  }
  expectValidationErrors(t, (key) => { photoOf(key).visualKind = 'photo'; }, /visualKind must be one of/, 'invalid visualKind');
  expectValidationErrors(t, (key) => { photoOf(key).visualKind = ''; }, /visualKind must be one of/, 'empty visualKind');

  const cases = [
    ['alt too short', (key) => { photoOf(key).alt = 'a'.repeat(19); }, /alt.*outside 20–240/],
    ['alt too long', (key) => { photoOf(key).alt = 'a'.repeat(241); }, /alt.*outside 20–240/],
    ['alt non-string', (key) => { photoOf(key).alt = null; }, /alt: must be a string/],
    ['alt Fotoğraf prefix', (key) => { photoOf(key).alt = 'Fotoğraf: Aksoy Apartmanı girişi'; }, /must not start with/],
    ['alt Görsel prefix', (key) => { photoOf(key).alt = 'Görsel: Aksoy Apartmanı girişi'; }, /must not start with/],
    ['alt lowercase prefix', (key) => { photoOf(key).alt = 'fotoğraf: Aksoy Apartmanı girişi'; }, /must not start with/],
    ['alt GÖRSEL uppercase prefix', (key) => { photoOf(key).alt = 'GÖRSEL: Aksoy Apartmanı girişi'; }, /must not start with/],
  ];
  for (const [name, mutate, pattern] of cases) expectValidationErrors(t, mutate, pattern, name);
  expectValidationPasses(t, (key) => {
    photoOf(key).alt = 'Fotoğrafçıların çektiği Aksoy Apartmanı girişi';
  }, 'alt may mention fotoğrafçı without banned prefix');
});

test('comparison photos must mention karşılaştırma in their caption', (t) => {
  expectValidationErrors(t, (key) => {
    photoOf(key).visualKind = 'comparison';
  }, /comparison caption must mention "karşılaştırma"/, 'comparison caption without the word');
  expectValidationPasses(t, (key) => {
    photoOf(key).visualKind = 'comparison';
    photoOf(key).caption = 'Karşılaştırma: iki kare yan yana.';
  }, 'comparison caption with capitalized Karşılaştırma');
  expectValidationPasses(t, (key) => {
    photoOf(key).visualKind = 'comparison';
    photoOf(key).caption = 'İki karenin karşılaştırma derlemesi burada görülür.';
  }, 'comparison caption with lowercase karşılaştırma');
});

test('caption prefixes on multi-part questions must name proven parts or Bağlam', () => {
  const examFor = (partCount) => ({
    questions: [
      { id: 1, parts: Array.from({ length: partCount }, (_, i) => ({ label: `Parça ${i + 1}` })) },
      { id: 2, parts: [] },
    ],
  });
  const keyWith = (captions, qid = '1') => ({
    answers: {
      [qid]: { media: captions.map((caption, i) => ({ id: `q0${qid}-item-${i}`, caption })) },
    },
  });
  const prefixErrors = (partCount, caption) => validateCaptionPrefixes({
    exam: examFor(partCount),
    key: keyWith([caption]),
  });

  for (const caption of [
    '(a) Birinci parçayı kanıtlar.',
    '(a, b) İki parçayı birlikte kanıtlar.',
    '(a–c) Üç parçayı aralıkla kanıtlar.',
    '(a-c) Üç parçayı tire aralığıyla kanıtlar.',
    '(a–d) Dört parçayı kapsar.',
    '(b, d) İkinci ve dördüncü parçayı kanıtlar.',
    '(Bağlam) Sorunun bağlamını gösterir.',
  ]) {
    assert.deepEqual(prefixErrors(4, caption), [], `valid prefix: ${caption}`);
  }
  assert.deepEqual(prefixErrors(2, '(a, b) İki parçayı birlikte kanıtlar.'), [], 'two-part list');
  assert.deepEqual(prefixErrors(2, '(b) Yalnızca ikinci parçayı kanıtlar.'), [], 'two-part single');

  const missing = prefixErrors(2, 'Parça öneki olmayan bir açıklama.');
  assert.ok(missing.some((e) => /missing part prefix/.test(e)), JSON.stringify(missing));
  const notAtStart = prefixErrors(4, 'Açıklama (a) ortada kalıyor.');
  assert.ok(notAtStart.some((e) => /missing part prefix/.test(e)), JSON.stringify(notAtStart));

  const invalidCases = [
    ['out of range', 2, '(c) İki parçalı soruda üçüncü harf.', /out of range/],
    ['unknown letter', 4, '(e) Dört parçalı soruda bilinmeyen harf.', /out of range/],
    ['unknown token', 4, '(A) Büyük harf geçersizdir.', /unknown selector/],
    ['reversed range', 4, '(c–a) Ters aralık geçersizdir.', /reversed range/],
    ['duplicate list', 4, '(a, a) Yinelenen harf geçersizdir.', /duplicate part letter/],
    ['duplicate range', 4, '(a–c, b) Aralıkla yinelenen harf.', /duplicate part letter/],
    ['empty selector', 4, '(a,) Boş seçici geçersizdir.', /empty selector/],
    ['lowercase context', 4, '(bağlam) Yanlış yazım.', /unknown selector/],
  ];
  for (const [name, parts, caption, pattern] of invalidCases) {
    const errors = prefixErrors(parts, caption);
    assert.ok(
      errors.some((e) => /invalid part prefix/.test(e) && pattern.test(e)),
      `${name}: ${JSON.stringify(errors)}`,
    );
  }

  assert.deepEqual(validateCaptionPrefixes({
    exam: examFor(2),
    key: keyWith(['Parça öneki olmayan açıklama.'], '2'),
  }), [], 'non-part question needs no prefix');
  assert.deepEqual(validateCaptionPrefixes({
    exam: { questions: [{ id: 1, parts: [{ label: 'Bir' }] }] },
    key: { answers: {} },
  }), [], 'question without media needs no prefix');
});

test('validateMediaData enforces caption prefixes only when exam is supplied', (t) => {
  const { root: base, key } = makeFixture(t);
  const exam = { questions: [{ id: 1, parts: [{ label: 'Apartman' }, { label: 'Park' }] }] };
  assert.deepEqual(validateMediaData({ key, root: base }), [], 'prefix rule skipped without exam');
  const errors = validateMediaData({ key, root: base, exam });
  assert.ok(
    errors.some((e) => /Q01 q01-aksoy-apartmani: caption missing part prefix/.test(e)),
    JSON.stringify(errors),
  );
  photoOf(key).caption = '(a, b) Aksoy Apartmanı’nın Etiler’deki girişi; karşısında Çamlık Parkı görünür.';
  assert.deepEqual(validateMediaData({ key, root: base, exam }), []);
});

test('video provider and videoId formats are enforced per provider', (t) => {
  for (const provider of ['vimeo', 'YouTube', '']) {
    expectValidationErrors(t, (key) => {
      videoOf(key).provider = provider;
    }, /provider must be "youtube" or "dailymotion"/, `provider ${provider}`);
  }
  for (const videoId of ['dQw4w9WgXc', 'dQw4w9WgXcQX', 'dQw4w9WgXc!', 'dQw4w9W gXcQ', 'short', 'dQw4w9WgXcQ\n']) {
    expectValidationErrors(t, (key) => {
      videoOf(key).videoId = videoId;
    }, /YouTube videoId must be 11 chars/, `YouTube id ${JSON.stringify(videoId)}`);
  }
  expectValidationErrors(t, (key) => {
    videoOf(key).videoId = 123;
  }, /videoId must be a string/, 'non-string videoId');
  for (const videoId of ['abc12', 'abc12345678', 'abc-123', 'abc_123', 'x7abc12\n']) {
    expectValidationErrors(t, (key) => {
      videoOf(key, '2', 0).videoId = videoId;
    }, /Dailymotion videoId must be 6–10 chars/, `Dailymotion id ${JSON.stringify(videoId)}`);
  }
  expectValidationPasses(t, (key) => {
    const item = videoOf(key);
    item.videoId = 'aB3_-6789XY';
    item.sourceUrl = 'https://www.youtube.com/watch?v=aB3_-6789XY&t=95s';
  }, 'YouTube id boundary with letters, digits, _ and -');
  expectValidationPasses(t, (key) => {
    const item = videoOf(key, '2', 0);
    item.videoId = 'abc123';
    item.sourceUrl = 'https://www.dailymotion.com/video/abc123?start=42';
  }, 'Dailymotion 6-char id');
  expectValidationPasses(t, (key) => {
    const item = videoOf(key, '2', 0);
    item.videoId = 'Abc1234567';
    item.sourceUrl = 'https://www.dailymotion.com/video/Abc1234567?start=42';
  }, 'Dailymotion 10-char id');
});

test('video title, channel, timing and embed boolean follow SCHEMA boundaries', (t) => {
  const cases = [
    ['title too short', (key) => { videoOf(key).title = 'a'.repeat(9); }, /title.*outside 10–140/],
    ['title too long', (key) => { videoOf(key).title = 'a'.repeat(141); }, /title.*outside 10–140/],
    ['channel too short', (key) => { videoOf(key).channel = 'a'; }, /channel.*outside 2–80/],
    ['channel too long', (key) => { videoOf(key).channel = 'a'.repeat(81); }, /channel.*outside 2–80/],
    ['missing start', (key) => { delete videoOf(key).start; }, /start must be an integer >= 0/],
    ['negative start', (key) => { videoOf(key).start = -1; }, /start must be an integer >= 0/],
    ['float start', (key) => { videoOf(key).start = 1.5; }, /start must be an integer >= 0/],
    ['string start', (key) => { videoOf(key).start = '95'; }, /start must be an integer >= 0/],
    ['end equals start', (key) => { videoOf(key).end = 95; }, /end \(95\) must be greater than start \(95\)/],
    ['end before start', (key) => { videoOf(key).end = 94; }, /must be greater than start/],
    ['end beyond 300s window', (key) => { videoOf(key).end = 396; }, /must be <= start \+ 300 \(395\)/],
    ['end float', (key) => { videoOf(key).end = 155.5; }, /end must be an integer/],
    ['end string', (key) => { videoOf(key).end = '155'; }, /end must be an integer/],
    ['end null', (key) => { videoOf(key).end = null; }, /end must be an integer/],
    ['embed string', (key) => { videoOf(key).embed = 'false'; }, /embed must be a boolean/],
    ['embed number', (key) => { videoOf(key).embed = 1; }, /embed must be a boolean/],
    ['embed missing', (key) => { delete videoOf(key).embed; }, /embed must be a boolean/],
  ];
  for (const [name, mutate, pattern] of cases) expectValidationErrors(t, mutate, pattern, name);

  expectValidationPasses(t, (key) => {
    const video = videoOf(key);
    video.title = 'a'.repeat(10);
    video.channel = 'ab';
  }, 'lower title/channel boundaries accepted');
  expectValidationPasses(t, (key) => {
    const video = videoOf(key);
    video.title = 'a'.repeat(140);
    video.channel = 'a'.repeat(80);
  }, 'upper title/channel boundaries accepted');
  expectValidationPasses(t, (key) => {
    videoOf(key).end = 395;
  }, 'end at start + 300 accepted');
  expectValidationPasses(t, (key) => {
    delete videoOf(key).end;
  }, 'optional end omitted accepted');
  expectValidationPasses(t, (key) => {
    videoOf(key).embed = true;
    videoOf(key, '2', 0).embed = false;
  }, 'both embeddable and non-embeddable flags validate without network checks');
});

test('video poster path, 640x360 WebP pixels, metadata and 140 KB cap are enforced', (t) => {
  const cases = [
    ['poster wrong slug', (key) => { videoOf(key).poster = 'assets/evidence/q01/q01-other-poster-640.webp'; }, /slug must match item id/],
    ['poster wrong suffix', (key) => { videoOf(key).poster = 'assets/evidence/q01/q01-sahne-video-poster-800.webp'; }, /path must match/],
    ['poster wrong folder', (key) => { videoOf(key).poster = 'assets/evidence/q02/q01-sahne-video-poster-640.webp'; }, /must live in assets\/evidence\/q01/],
    ['posterWidth wrong', (key) => { videoOf(key).posterWidth = 641; }, /posterWidth must be 640/],
    ['posterWidth string', (key) => { videoOf(key).posterWidth = '640'; }, /posterWidth must be 640/],
    ['posterHeight wrong', (key) => { videoOf(key).posterHeight = 359; }, /posterHeight must be 360/],
    ['posterWidth missing', (key) => { delete videoOf(key).posterWidth; }, /posterWidth must be 640/],
  ];
  for (const [name, mutate, pattern] of cases) expectValidationErrors(t, mutate, pattern, name);

  expectValidationErrors(t, undefined, /missing file/, 'missing poster file', {
    mutateFiles: (base) => rmSync(join(base, 'assets/evidence/q01/q01-sahne-video-poster-640.webp')),
  });
  expectValidationErrors(t, undefined, /not a real WebP/, 'non-WebP poster', {
    mutateFiles: (base) => writeAsset(base, 'assets/evidence/q01/q01-sahne-video-poster-640.webp', Buffer.from('RIFFxxxxWEBP')),
  });
  expectValidationErrors(t, undefined, /actual WebP dimensions 639x360 must be 640x360/, 'poster pixel width wrong', {
    mutateFiles: (base) => writeAsset(base, 'assets/evidence/q01/q01-sahne-video-poster-640.webp', synthWebp({ width: 639, height: 360, format: 'VP8X' })),
  });
  expectValidationErrors(t, undefined, /actual WebP dimensions 640x361 must be 640x360/, 'poster pixel height wrong', {
    mutateFiles: (base) => writeAsset(base, 'assets/evidence/q01/q01-sahne-video-poster-640.webp', synthWebp({ width: 640, height: 361, format: 'VP8' })),
  });
  expectValidationErrors(t, undefined, /max 143360/, 'poster over 140 KB', {
    mutateFiles: (base) => writeAsset(base, 'assets/evidence/q01/q01-sahne-video-poster-640.webp', synthWebp({ width: 640, height: 360, padBytes: LIMITS.posterBytes })),
  });
  expectValidationPasses(t, undefined, 'poster at exact 140 KB cap accepted', {
    mutateFiles: (base) => writeAsset(
      base,
      'assets/evidence/q01/q01-sahne-video-poster-640.webp',
      synthWebpOfSize({ width: 640, height: 360, format: 'VP8X' }, LIMITS.posterBytes),
    ),
  });
});

test('video sourceUrl must match provider host/path/videoId and YouTube start timestamp', (t) => {
  const ytCases = [
    ['empty', '', /sourceUrl: must not be empty/],
    ['http scheme', 'http://www.youtube.com/watch?v=dQw4w9WgXcQ&t=95s', /absolute https URL/],
    ['short host', 'https://youtu.be/dQw4w9WgXcQ?t=95', /host must be www.youtube.com/],
    ['embed path', 'https://www.youtube.com/embed/dQw4w9WgXcQ?start=95', /path must be \/watch/],
    ['missing t', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', /must use t=95s/],
    ['wrong t', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=96s', /must use t=95s/],
    ['bare t seconds', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=95', /must use t=95s/],
    ['hms t', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m35s', /must use t=95s/],
    ['wrong v', 'https://www.youtube.com/watch?v=wrongId1234&t=95s', /does not match videoId/],
    ['missing v', 'https://www.youtube.com/watch?t=95s', /exactly one v=/],
    ['duplicate v', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&v=dQw4w9WgXcQ&t=95s', /exactly one v=/],
    ['duplicate t', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=95s&t=95s', /must use t=95s/],
  ];
  for (const [name, sourceUrl, pattern] of ytCases) {
    expectValidationErrors(t, (key) => {
      videoOf(key).sourceUrl = sourceUrl;
    }, pattern, `YouTube ${name}`);
  }

  expectValidationPasses(t, (key) => {
    const video = videoOf(key);
    video.start = 0;
    video.end = 60;
    video.sourceUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  }, 'YouTube start 0 omits t');
  expectValidationErrors(t, (key) => {
    const video = videoOf(key);
    video.start = 0;
    delete video.end;
    video.sourceUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=0s';
  }, /must omit t when start is 0/, 'YouTube start 0 rejects t=0s');
  expectValidationErrors(t, (key) => {
    const video = videoOf(key);
    video.start = 0;
    delete video.end;
    video.sourceUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5s';
  }, /must omit t when start is 0/, 'YouTube start 0 rejects t=5s');

  const dmCases = [
    ['empty', '', /sourceUrl: must not be empty/],
    ['http scheme', 'http://www.dailymotion.com/video/x7abc12?start=42', /absolute https URL/],
    ['youtube host', 'https://www.youtube.com/watch?v=x7abc12', /host must be www.dailymotion.com/],
    ['wrong path id', 'https://www.dailymotion.com/video/x7abc13', /path must be \/video\/x7abc12/],
    ['embed path', 'https://www.dailymotion.com/embed/video/x7abc12', /path must be \/video\/x7abc12/],
    ['start mismatch', 'https://www.dailymotion.com/video/x7abc12?start=43', /start=43 does not match start 42/],
    ['start non-numeric', 'https://www.dailymotion.com/video/x7abc12?start=abc', /does not match start 42/],
    ['duplicate start', 'https://www.dailymotion.com/video/x7abc12?start=42&start=42', /must not repeat start/],
  ];
  for (const [name, sourceUrl, pattern] of dmCases) {
    expectValidationErrors(t, (key) => {
      videoOf(key, '2', 0).sourceUrl = sourceUrl;
    }, pattern, `Dailymotion ${name}`);
  }
  expectValidationPasses(t, (key) => {
    videoOf(key, '2', 0).sourceUrl = 'https://www.dailymotion.com/video/x7abc12';
  }, 'Dailymotion sourceUrl without optional start accepted');
  expectValidationErrors(t, (key) => {
    videoOf(key, '2', 0).sourceUrl = 'https://www.dailymotion.com/video/X7abc12?start=42';
  }, /path must be \/video\/x7abc12/, 'Dailymotion path is case-sensitive');
});

test('assets/evidence tree must match key.json media references exactly', (t) => {
  const treeCases = [
    ['orphan WebP in q01', (base) => writeAsset(base, 'assets/evidence/q01/q01-fazladan-480.webp', synthWebp({ width: 480, height: 308, format: 'VP8L' })), /orphan asset/],
    ['orphan poster in q02', (base) => writeAsset(base, 'assets/evidence/q02/q02-fazladan-poster-640.webp', synthWebp({ width: 640, height: 360 })), /orphan asset/],
    ['file at evidence root', (base) => writeAsset(base, 'assets/evidence/notlar.txt', Buffer.from('nota')), /unexpected file|orphan asset/],
    ['non-WebP file in qNN', (base) => writeAsset(base, 'assets/evidence/q01/q01-aksoy-apartmani-1400.png', synthWebp({ width: 1400, height: 900 })), /unexpected file/],
    ['hidden junk file', (base) => writeAsset(base, 'assets/evidence/q01/.DS_Store', Buffer.from('junk')), /orphan asset/],
    ['unexpected filename', (base) => writeAsset(base, 'assets/evidence/q01/cover.webp', synthWebp({ width: 480, height: 308 })), /unexpected file/],
    ['wrong folder prefix', (base) => writeAsset(base, 'assets/evidence/q01/q02-foo-480.webp', synthWebp({ width: 480, height: 308 })), /filename prefix|unexpected file/],
    ['nested directory', (base) => writeAsset(base, 'assets/evidence/q01/extra/q01-x-480.webp', synthWebp({ width: 480, height: 308 })), /unexpected directory|unexpected file/],
    ['unexpected top folder', (base) => writeAsset(base, 'assets/evidence/misc/x.webp', synthWebp({ width: 480, height: 308 })), /unexpected directory/],
    ['unexpected question folder', (base) => writeAsset(base, 'assets/evidence/q99/q99-x-480.webp', synthWebp({ width: 480, height: 308 })), /does not match any question id/],
  ];
  for (const [name, mutateFiles, pattern] of treeCases) {
    expectValidationErrors(t, undefined, pattern, name, { mutateFiles });
  }

  expectValidationErrors(t, undefined, /missing file|referenced asset missing/, 'referenced thumb deleted', {
    mutateFiles: (base) => rmSync(join(base, 'assets/evidence/q01/q01-aksoy-apartmani-480.webp')),
  });
  expectValidationErrors(t, undefined, /directory absent|missing file/, 'evidence directory missing while media exists', {
    mutateFiles: (base) => rmSync(join(base, 'assets', 'evidence'), { recursive: true, force: true }),
  });

  const base = tempRoot(t);
  mkdirSync(join(base, 'assets', 'evidence'), { recursive: true });
  const emptyKey = { answers: { '1': { correctId: 'a', answer: ['x'], evidence: ['x'] } } };
  assert.deepEqual(validateMediaData({ key: emptyKey, root: base }), []);
});

test('leakage checks catch media fields, ids, source data and hard-coded shell references', (t) => {
  const { key } = makeFixture(t);
  const entries = collectMediaEntries(key);
  assert.equal(entries.length, 3);
  const cleanExam = JSON.stringify({ questions: [{ id: 1, prompt: 'Temiz sınav metni' }] });
  const cleanShell = Object.fromEntries(SHELL_FILES.map((file) => [file, '<!doctype html><!-- temiz -->']));
  assert.deepEqual(validateLeakage({ examRaw: cleanExam, shellSources: cleanShell, entries }), []);
  assert.ok(!SHELL_FILES.includes('assets/js/evidence.js'), 'evidence.js is intentionally not part of the generic shell scan');

  assert.ok(validateLeakage({ examRaw: '{"media":[]}', shellSources: cleanShell, entries }).some((e) => /"media"/.test(e)));
  assert.ok(validateLeakage({ examRaw: '{"x":"assets/evidence/q01/a.webp"}', shellSources: cleanShell, entries }).some((e) => /assets\/evidence/.test(e)));
  for (const { item } of entries) {
    for (const field of ['id', 'videoId', 'sourceUrl', 'caption']) {
      const value = item[field];
      if (typeof value !== 'string') continue;
      const leaked = validateLeakage({ examRaw: JSON.stringify({ leaked: value }), shellSources: cleanShell, entries });
      assert.ok(leaked.some((e) => e.includes(`leaks ${field}`)), `exam leak ${field} from ${item.id}: ${JSON.stringify(leaked)}`);
    }
  }
  const quotedEntries = [{ item: { ...entries[0].item, caption: 'Aksoy Apartmanı "giriş" detayı burada anlatılıyor.' } }];
  const quotedExam = JSON.stringify({ leaked: quotedEntries[0].item.caption });
  assert.ok(
    validateLeakage({ examRaw: quotedExam, shellSources: cleanShell, entries: quotedEntries }).some((e) => e.includes('leaks caption')),
    'leaks an escaped caption',
  );
  for (const file of SHELL_FILES) {
    const withPath = { ...cleanShell, [file]: 'const x = "assets/evidence/q01/x.webp";' };
    assert.ok(
      validateLeakage({ examRaw: cleanExam, shellSources: withPath, entries }).some((e) => e.includes(file) && e.includes('assets/evidence')),
      `${file} path leak`,
    );
    const withId = { ...cleanShell, [file]: 'const id = "q01-aksoy-apartmani";' };
    assert.ok(
      validateLeakage({ examRaw: cleanExam, shellSources: withId, entries }).some((e) => e.includes(file) && e.includes('q01-aksoy-apartmani')),
      `${file} id leak`,
    );
  }
});

test('evidence.js leakage scan covers ids, videoIds, sources, captions, alts and concrete paths', (t) => {
  const { key } = makeFixture(t);
  const entries = collectMediaEntries(key);
  const cleanSource = 'const LOCAL_ASSET_RE = /^assets\\/evidence\\/(?:[A-Za-z0-9][A-Za-z0-9._-]*\\/)*[A-Za-z0-9][A-Za-z0-9._-]*\\.(?:webp|png|jpe?g|avif)(?![\\s\\S])/i;';
  assert.deepEqual(
    validateEvidenceJsLeakage({ source: cleanSource, entries }),
    [],
    'generic assets/evidence/ validation prefix is allowed',
  );
  for (const { item } of entries) {
    for (const field of ['id', 'videoId', 'sourceUrl', 'caption', 'alt']) {
      const value = item[field];
      if (typeof value !== 'string' || value.length < 3) continue;
      const leaked = validateEvidenceJsLeakage({ source: `const leaked = ${JSON.stringify(value)};`, entries });
      assert.ok(
        leaked.some((e) => e.includes(`leaks ${field}`)),
        `evidence.js leak ${field} from ${item.id}: ${JSON.stringify(leaked)}`,
      );
    }
  }
  for (const concrete of [
    'const src = "assets/evidence/q01/q01-aksoy-apartmani-480.webp";',
    'const rx = /^assets\\/evidence\\/q01\\/x\\.webp$/;',
  ]) {
    const errors = validateEvidenceJsLeakage({ source: concrete, entries });
    assert.ok(
      errors.some((e) => /concrete evidence path/.test(e)),
      `concrete path in ${concrete}: ${JSON.stringify(errors)}`,
    );
  }
});

test('real data/key.json evidence media and assets pass offline validation (empty media is valid)', () => {
  const key = JSON.parse(readFileSync(join(root, 'data/key.json'), 'utf8'));
  const exam = JSON.parse(readFileSync(join(root, 'data/exam.json'), 'utf8'));
  assert.deepEqual(validateMediaData({ key, root, exam }), []);
  assert.deepEqual(validateCaptionPrefixes({ exam, key }), [], 'caption prefixes are validated explicitly');
});

test('real data/exam.json and runtime shell files do not leak evidence media', () => {
  const key = JSON.parse(readFileSync(join(root, 'data/key.json'), 'utf8'));
  const examRaw = readFileSync(join(root, 'data/exam.json'), 'utf8');
  const shellSources = Object.fromEntries(
    SHELL_FILES.map((file) => [file, readFileSync(join(root, file), 'utf8')]),
  );
  assert.deepEqual(validateLeakage({ examRaw, shellSources, entries: collectMediaEntries(key) }), []);
});

test('real assets/js/evidence.js hard-codes no media ids, videoIds, sources, captions, alts or concrete paths', () => {
  const key = JSON.parse(readFileSync(join(root, 'data/key.json'), 'utf8'));
  const source = readFileSync(join(root, 'assets/js/evidence.js'), 'utf8');
  assert.deepEqual(validateEvidenceJsLeakage({ source, entries: collectMediaEntries(key) }), []);
});
