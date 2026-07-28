import { randomUUID } from 'node:crypto';
import type { Job, JobStatus, QueueFile } from './store.ts';

export type AddResult = {
  queue: QueueFile;
  added: string[];
  skipped: string[];
};

export function addJobs(queue: QueueFile, paths: string[], now = new Date()): AddResult {
  const stamp = now.toISOString();
  const active = new Set(
    queue.jobs
      .filter((job) => job.status === 'queued' || job.status === 'running')
      .map((job) => job.path),
  );
  const jobs = [...queue.jobs];
  const added: string[] = [];
  const skipped: string[] = [];

  for (const rawPath of paths) {
    const path = rawPath.trim();
    if (!path) continue;
    if (active.has(path)) {
      skipped.push(path);
      continue;
    }
    active.add(path);
    jobs.push({
      id: randomUUID().slice(0, 8),
      path,
      status: 'queued',
      attempts: 0,
      addedAt: stamp,
      updatedAt: stamp,
    });
    added.push(path);
  }

  return { queue: { ...queue, jobs, updatedAt: stamp }, added, skipped };
}

export function claimNext(queue: QueueFile, now = new Date()): { queue: QueueFile; job?: Job } {
  const index = queue.jobs.findIndex((job) => job.status === 'queued');
  if (index === -1) return { queue };

  const stamp = now.toISOString();
  const current = queue.jobs[index];
  const job: Job = {
    ...current,
    status: 'running',
    attempts: current.attempts + 1,
    updatedAt: stamp,
  };
  const jobs = queue.jobs.slice();
  jobs[index] = job;
  return { queue: { ...queue, jobs, updatedAt: stamp }, job };
}

function setStatus(
  queue: QueueFile,
  id: string,
  status: JobStatus,
  now: Date,
  error?: string,
): { queue: QueueFile; job?: Job } {
  const index = queue.jobs.findIndex((job) => job.id === id);
  if (index === -1) return { queue };

  const stamp = now.toISOString();
  const current = queue.jobs[index];
  const job: Job = { ...current, status, updatedAt: stamp };
  if (status === 'failed' && error) {
    job.error = error;
  }
  if (status === 'done') {
    delete job.error;
  }

  const jobs = queue.jobs.slice();
  jobs[index] = job;
  return { queue: { ...queue, jobs, updatedAt: stamp }, job };
}

export function completeJob(queue: QueueFile, id: string, now = new Date()) {
  return setStatus(queue, id, 'done', now);
}

export function failJob(queue: QueueFile, id: string, error: string, now = new Date()) {
  return setStatus(queue, id, 'failed', now, error);
}

export function summarize(queue: QueueFile): Record<JobStatus, number> {
  const counts: Record<JobStatus, number> = { queued: 0, running: 0, done: 0, failed: 0 };
  for (const job of queue.jobs) counts[job.status] += 1;
  return counts;
}
