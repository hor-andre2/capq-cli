import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export type JobStatus = 'queued' | 'running' | 'done' | 'failed';

export type Job = {
  id: string;
  path: string;
  status: JobStatus;
  attempts: number;
  addedAt: string;
  updatedAt: string;
  error?: string;
};

export type QueueFile = {
  version: 1;
  updatedAt: string;
  jobs: Job[];
};

export function emptyQueue(now = new Date()): QueueFile {
  return { version: 1, updatedAt: now.toISOString(), jobs: [] };
}

function isJob(value: unknown): value is Job {
  if (!value || typeof value !== 'object') return false;
  const job = value as Partial<Job>;
  return (
    typeof job.id === 'string' &&
    typeof job.path === 'string' &&
    ['queued', 'running', 'done', 'failed'].includes(job.status ?? '') &&
    typeof job.attempts === 'number' &&
    typeof job.addedAt === 'string' &&
    typeof job.updatedAt === 'string'
  );
}

export async function readQueue(filePath: string): Promise<QueueFile> {
  try {
    const raw = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<QueueFile>;
    if (parsed.version !== 1 || !Array.isArray(parsed.jobs) || !parsed.jobs.every(isJob)) {
      throw new Error(`invalid queue file: ${filePath}`);
    }
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      jobs: parsed.jobs,
    };
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'ENOENT') return emptyQueue();
    throw error;
  }
}

export async function writeQueue(filePath: string, queue: QueueFile): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const next: QueueFile = { ...queue, updatedAt: new Date().toISOString() };
  await writeFile(filePath, JSON.stringify(next, null, 2) + String.fromCharCode(10), 'utf8');
}
