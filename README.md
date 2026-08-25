# capq-cli

Caption job queue for local image folders. It keeps every job in a JSON file, so you can stop the process and pick up where you left off.

## Quick start

```bash
node --experimental-strip-types src/cli.ts add ./img --store q.json
node --experimental-strip-types src/cli.ts list --store q.json
node --experimental-strip-types src/cli.ts next --store q.json
node --experimental-strip-types src/cli.ts done <job-id> --store q.json
```

The add command scans a directory for image files and creates one queued job per path.

## Commands

| Command | What it does |
| --- | --- |
| add <path...> | Add files or scan folders |
| list | Show every job and status |
| next | Move the first queued job to running |
| done <id> | Mark a job finished |
| fail <id> | Mark a job failed, optional --error |
| summary | Print counts by status |

## Flags

| Flag | Default | Notes |
| --- | --- | --- |
| --store <path> | q.json | JSON file used for queue state |
| --error <text> | none | Stored with a failed job |
| --help | none | Print the command list |

Exit codes: 0 success, 1 bad command or missing job, 2 missing argument.

## Sample

Input:
```bash
node --experimental-strip-types src/cli.ts add ./img --store q.json
```

Output:
```text
added 3, skipped 0
```

Then:
```bash
node --experimental-strip-types src/cli.ts next --store q.json
```

```text
running 4f1c2a9b img/beach.jpg
```

## Store format

The queue file is plain JSON. Each job has id, path, status, attempts, addedAt, updatedAt, and an optional error. Status values are queued, running, done, and failed.

## Tests

```bash
npm test
```
