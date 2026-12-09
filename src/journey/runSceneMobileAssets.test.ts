import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { runSceneAthleteImage } from './runSceneArtwork';

for (const mode of ['desk-break', 'weekend-at-home', 'incline-training'] as const) {
  test(`${mode}: the original mobile animation retains its full resolution and cadence`, () => {
    const folder = join('public', 'images', 'run-scenes');
    const timeline = JSON.parse(readFileSync(join(folder, 'atlases', mode, 'timeline.json'), 'utf8'));
    const imagePath = runSceneAthleteImage(mode);
    const animation = readFileSync(join('public', imagePath));
    assert.ok(readFileSync(join('public', runSceneAthleteImage(mode, true))).length < 20_000);

    assert.equal(animation.toString('ascii', 8, 12), 'WEBP');
    assert.equal(animation.toString('ascii', 12, 16), 'VP8X');
    assert.equal(animation[20] & 0x02, 0x02, 'WebP is animated');
    assert.equal(animation.readUIntLE(24, 3) + 1, 318);
    assert.equal(animation.readUIntLE(27, 3) + 1, 354);
    const durations: number[] = [];
    for (let offset = 12; offset + 8 <= animation.length;) {
      const type = animation.toString('ascii', offset, offset + 4);
      const size = animation.readUInt32LE(offset + 4);
      assert.ok(offset + 8 + size <= animation.length);
      if (type === 'ANMF') {
        assert.ok(size >= 16);
        durations.push(animation.readUIntLE(offset + 20, 3));
      }
      offset += 8 + size + (size % 2);
    }
    assert.deepEqual(durations, timeline.durations);
  });
}
