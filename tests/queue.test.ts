import assert from 'node:assert/strict';
import test from 'node:test';
import { addJobs, claimNext, completeJob, failJob, summarize } from '../src/queue.ts';
import { emptyQueue } from '../src/store.ts';

const day = new Date('2025-02-01T10:00:00Z');

test('addJobs queues new paths and skips active duplicates', () => {
  const first = addJobs(emptyQueue(day), ['img/a.jpg', 'img/b.jpg', 'img/a.jpg'], day);
  assert.equal(first.added.length, 2);
  assert.equal(first.skipped.length, 1);
  assert.equal(first.queue.jobs[0].status, 'queued');

  const second = addJobs(first.queue, ['img/a.jpg', 'img/c.jpg'], day);
  assert.deepEqual(second.added, ['img/c.jpg']);
  assert.deepEqual(second.skipped, ['img/a.jpg']);
});

test('claimNext moves the oldest queued job to running', () => {
  const queued = addJobs(emptyQueue(day), ['one.jpg', 'two.jpg'], day).queue;
  const claimed = claimNext(queued, day);
  assert.ok(claimed.job);
  assert.equal(claimed.job.path, 'one.jpg');
  assert.equal(claimed.job.status, 'running');
  assert.equal(claimed.job.attempts, 1);
  assert.equal(claimed.queue.jobs[1].status, 'queued');
});

test('completeJob and failJob update status and error text', () => {
  const queued = addJobs(emptyQueue(day), ['one.jpg', 'two.jpg'], day).queue;
  const first = claimNext(queued, day);
  assert.ok(first.job);
  const done = completeJob(first.queue, first.job.id, day);
  assert.equal(done.job?.status, 'done');

  const second = claimNext(done.queue, day);
  assert.ok(second.job);
  const failed = failJob(second.queue, second.job.id, 'no text found', day);
  assert.equal(failed.job?.status, 'failed');
  assert.equal(failed.job?.error, 'no text found');
});

test('summarize counts every status', () => {
  const queued = addJobs(emptyQueue(day), ['one.jpg', 'two.jpg', 'three.jpg'], day).queue;
  const running = claimNext(queued, day).queue;
  const failed = failJob(running, running.jobs[1].id, 'bad image', day).queue;
  assert.deepEqual(summarize(failed), { queued: 1, running: 1, done: 0, failed: 1 });
});
