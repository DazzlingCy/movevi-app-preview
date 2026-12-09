import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

for (const mode of ['desk-break', 'weekend-at-home', 'incline-training']) {
  test(`${mode}: the phone sprite keeps the loop timing at a smaller payload`, () => {
    const folder = join('public', 'images', 'run-scenes', 'atlases', mode);
    const mobile = JSON.parse(readFileSync(join(folder, 'mobile.json'), 'utf8'));
    const desktop = JSON.parse(readFileSync(join(folder, 'timeline.json'), 'utf8'));
    const sprite = readFileSync(join(folder, 'mobile.webp'));

    assert.equal(sprite.toString('ascii', 8, 12), 'WEBP');
    assert.ok(sprite.length < 230_000, 'expect one small mobile sprite');
    assert.ok(mobile.durations.length > 1);
    assert.equal(mobile.durations.length, Math.ceil(desktop.durations.length / 2));
    assert.equal(mobile.durations.reduce((sum, duration) => sum + duration, 0),
      desktop.durations.reduce((sum, duration) => sum + duration, 0));
  });
}
