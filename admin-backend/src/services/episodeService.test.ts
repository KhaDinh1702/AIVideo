import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createEpisode,
  deleteEpisode,
  duplicateEpisode,
  getEpisode,
  listEpisodes,
  sanitizeEpisodeId,
  saveEpisode,
} from './episodeService.js';
import { parseRenderProgressPct } from './jobManager.js';

describe('episodeService', () => {
  let tmpRoot = '';
  let paths = { dataDir: '', publicDir: '', outDir: '', snapshotsDir: '' };

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vpl-admin-'));
    paths = {
      dataDir: path.join(tmpRoot, 'data'),
      publicDir: path.join(tmpRoot, 'public'),
      outDir: path.join(tmpRoot, 'out'),
      snapshotsDir: path.join(tmpRoot, 'out', 'snapshots'),
    };
    fs.mkdirSync(paths.dataDir, { recursive: true });
    fs.mkdirSync(paths.publicDir, { recursive: true });
    fs.mkdirSync(paths.snapshotsDir, { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it('sanitizes Vietnamese slugs and rejects empty IDs', () => {
    expect(sanitizeEpisodeId('LAB 002 Trà Đào Cam Sả')).toBe('lab-002-tra-dao-cam-sa');
    expect(() => sanitizeEpisodeId('   ')).toThrow();
  });

  it('creates recipe-agnostic episodes with dynamic specItems and costCompare', () => {
    const created = createEpisode(paths, {
      id: 'lab-002-tra-dao',
      labCode: 'LAB #002',
      title: 'Trà đào cam sả chuẩn quán',
      voiceId: 'Ngọc Huyền',
    });
    expect(created.id).toBe('lab-002-tra-dao');
    expect(Array.isArray(created.specItems)).toBe(true);
    expect(created.costCompare).toBeDefined();

    const loaded = getEpisode(paths, 'lab-002-tra-dao');
    loaded.title = 'Trà đào cam sả v2';
    saveEpisode(paths, 'lab-002-tra-dao', loaded);
    expect(getEpisode(paths, 'lab-002-tra-dao').title).toBe('Trà đào cam sả v2');

    const dup = duplicateEpisode(paths, 'lab-002-tra-dao', {
      id: 'lab-003-nuoc-mam',
      labCode: 'LAB #003',
      title: 'Nước mắm chua ngọt',
    });
    expect(dup.id).toBe('lab-003-nuoc-mam');
    expect(listEpisodes(paths)).toHaveLength(2);

    deleteEpisode(paths, 'lab-003-nuoc-mam');
    expect(listEpisodes(paths)).toHaveLength(1);
  });
});

describe('jobManager helpers', () => {
  it('parses render progress percentages cleanly', () => {
    expect(parseRenderProgressPct('[RENDER] Frame 90/1423 (6.3%) - 9.8s')).toBe(6.3);
    expect(parseRenderProgressPct('[RENDER] Frame 1157/1157 (100.0%) - 121.4s')).toBe(100);
    expect(parseRenderProgressPct('[SNAPSHOT] Saved 01-compare.png')).toBeNull();
  });
});
