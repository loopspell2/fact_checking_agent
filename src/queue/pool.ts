import { createCooldownGate } from "./cooldown.ts";
import { createRoundRobinScheduler } from "./scheduler.ts";

/** Options for configuring the bounded fair task queue. */
export interface TaskQueueOptions {
  concurrency?: number;
}

/** Live observability snapshot of queue state. */
export interface TaskQueueStats {
  concurrency: number;
  activeCount: number;
  queuedCount: number;
  activeGroups: number;
  cooldownRemainingMs: number;
}

/** Fair bounded worker pool with shared 429 cooldown backpressure. */
export interface TaskQueue {
  enqueue<T>(groupKey: string, taskFn: () => Promise<T>): Promise<T>;
  notifyRateLimit(cooldownMs: number): void;
  onIdle(): Promise<void>;
  getStats(): TaskQueueStats;
}

interface QueuedTask {
  run: () => Promise<void>;
}

/** Default worker concurrency matching 3-way parallelism in system_design.md. */
export const DEFAULT_BATCH_SIZE = 3;

/**
 * Creates a bounded worker pool that pulls tasks fairly across groups via round-robin
 * and honors shared cooldown pauses after rate-limit responses.
 */
export function createTaskQueue(options: TaskQueueOptions = {}): TaskQueue {
  const concurrency = options.concurrency ?? DEFAULT_BATCH_SIZE;
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error(
      `TaskQueue concurrency must be a positive integer, received: ${concurrency}`,
    );
  }

  const scheduler = createRoundRobinScheduler<QueuedTask>();
  const cooldown = createCooldownGate();
  const idleWaiters: Array<() => void> = [];
  let activeCount = 0;

  function resolveIdleIfDone(): void {
    if (activeCount === 0 && scheduler.isEmpty()) {
      while (idleWaiters.length > 0) {
        const resolve = idleWaiters.shift();
        resolve?.();
      }
    }
  }

  function pump(): void {
    while (activeCount < concurrency && !scheduler.isEmpty()) {
      const nextTask = scheduler.dequeue();
      if (!nextTask) {
        break;
      }

      activeCount += 1;
      void (async () => {
        try {
          await cooldown.waitIfPaused();
          await nextTask.run();
        } finally {
          activeCount -= 1;
          pump();
          resolveIdleIfDone();
        }
      })();
    }
  }

  return {
    enqueue<T>(groupKey: string, taskFn: () => Promise<T>): Promise<T> {
      return new Promise<T>((resolve, reject) => {
        scheduler.enqueue(groupKey, {
          run: async () => {
            try {
              const result = await taskFn();
              resolve(result);
            } catch (error) {
              reject(error);
            }
          },
        });
        pump();
      });
    },

    notifyRateLimit(cooldownMs: number): void {
      cooldown.notifyRateLimit(cooldownMs);
    },

    onIdle(): Promise<void> {
      if (activeCount === 0 && scheduler.isEmpty()) {
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        idleWaiters.push(resolve);
      });
    },

    getStats(): TaskQueueStats {
      return {
        concurrency,
        activeCount,
        queuedCount: scheduler.size(),
        activeGroups: scheduler.activeGroupCount(),
        cooldownRemainingMs: cooldown.getRemainingMs(),
      };
    },
  };
}
