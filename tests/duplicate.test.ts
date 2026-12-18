import assert from 'node:assert/strict';
import test from 'node:test';
import { addJobs } from '../src/queue.ts';
import { emptyQueue } from '../src/store.ts';

const day = new Date('2025-03-01T09:00:00Z');

test('active duplicate paths are skipped', () => {
  const first = addJobs(emptyQueue(day), ['img/a.jpg', 'img/b.jpg'], day);
  const second = addJobs(first.queue, ['img/b.jpg', 'img/c.jpg'], day);
  assert.deepEqual(second.added, ['img/c.jpg']);
  assert.deepEqual(second.skipped, ['img/b.jpg']);
});
