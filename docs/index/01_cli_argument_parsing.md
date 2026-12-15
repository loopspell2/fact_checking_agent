# Subtask: CLI Argument Parsing & Validation

**Module:** `index.js`  
**Goal:** Provide a clean, predictable CLI interface for running the Fact-Checking Agent.

## What It Does
Parses and validates CLI flags:
- `--article <id>`: Run a built-in sample article from `articles.js` (default first sample).
- `--file <path>`: Read an English article from a local `.txt` / `.md` file.
- `--all`: Queue all built-in sample articles concurrently (to test fair scheduling / no starvation).
- `--k <number>`: Number of independent verification votes per claim (default `3`).
- `--batch-size <number>`: Max concurrent LLM calls in `queue.js` (default `3`).
- `--temp <number>`: Verification sampling temperature (`> 0`, default `0.5`).
- `--force`: Clear cached `DONE` state for the article(s) and re-run from scratch.
- `-h, --help`: Print usage help and exit.

## Why It Matters
- Mirrors `experiments/sycophancy/index.js` conventions and lets you easily test single runs, custom files, idempotency, and multi-article queuing.
