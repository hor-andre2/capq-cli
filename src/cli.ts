import { readdir, stat } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { addJobs, claimNext, completeJob, failJob, summarize } from './queue.ts';
import { readQueue, writeQueue } from './store.ts';

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

type Options = {
  command: string;
  args: string[];
  store: string;
  error?: string;
};

function parseOptions(argv: string[]): Options {
  let store = 'q.json';
  let error: string | undefined;
  const words: string[] = [];

  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--store') {
      store = argv[index + 1] ?? store;
      index += 1;
    } else if (value === '--error') {
      error = argv[index + 1] ?? 'unknown';
      index += 1;
    } else {
      words.push(value);
    }
  }

  return { command: words[0] ?? 'help', args: words.slice(1), store, error };
}

async function expandTarget(target: string): Promise<string[]> {
  const info = await stat(target);
  if (!info.isDirectory()) return [target];

  const entries = await readdir(target, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(target, entry.name))
    .filter((path) => IMAGE_EXTENSIONS.has(extname(path).toLowerCase()));
}

function printList(queue: Awaited<ReturnType<typeof readQueue>>): void {
  if (queue.jobs.length === 0) {
    console.log('no jobs yet');
    return;
  }
  for (const job of queue.jobs) {
    const suffix = job.error ? ` error=${job.error}` : '';
    console.log(`${job.id} ${job.status.padEnd(7)} ${job.path}${suffix}`);
  }
}

async function main(argv: string[]): Promise<void> {
  const options = parseOptions(argv);
  const queue = await readQueue(options.store);

  if (options.command === 'add') {
    if (options.args.length === 0) throw new Error('add needs at least one path');
    const targets = (await Promise.all(options.args.map(expandTarget))).flat();
    const result = addJobs(queue, targets);
    await writeQueue(options.store, result.queue);
    console.log(`added ${result.added.length}, skipped ${result.skipped.length}`);
    return;
  }

  if (options.command === 'list') {
    printList(queue);
    return;
  }

  if (options.command === 'next') {
    const result = claimNext(queue);
    await writeQueue(options.store, result.queue);
    console.log(result.job ? `running ${result.job.id} ${result.job.path}` : 'no queued jobs');
    return;
  }

  if (options.command === 'done' || options.command === 'fail') {
    const id = options.args[0];
    if (!id) throw new Error(`${options.command} needs a job id`);
    const result =
      options.command === 'done'
        ? completeJob(queue, id)
        : failJob(queue, id, options.error ?? 'caption failed');
    await writeQueue(options.store, result.queue);
    console.log(result.job ? `${result.job.id} ${result.job.status}` : `job not found: ${id}`);
    return;
  }

  if (options.command === 'summary') {
    const counts = summarize(queue);
    console.log(`queued=${counts.queued} running=${counts.running} done=${counts.done} failed=${counts.failed}`);
    return;
  }

  console.log('usage: capq <add|list|next|done|fail|summary> [paths] --store q.json');
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
