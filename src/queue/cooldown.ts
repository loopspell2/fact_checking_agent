/**
 * Shared backpressure gate that pauses workers when rate limits (429) occur.
 */
export interface CooldownGate {
  notifyRateLimit(cooldownMs: number): void;
  getRemainingMs(): number;
  waitIfPaused(): Promise<void>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Creates a shared cooldown gate for coordinating 429 backpressure across workers.
 */
export function createCooldownGate(): CooldownGate {
  let pausedUntil = 0;

  return {
    notifyRateLimit(cooldownMs: number): void {
      if (!Number.isFinite(cooldownMs) || cooldownMs <= 0) {
        return;
      }
      const target = Date.now() + cooldownMs;
      if (target > pausedUntil) {
        pausedUntil = target;
      }
    },

    getRemainingMs(): number {
      return Math.max(0, pausedUntil - Date.now());
    },

    async waitIfPaused(): Promise<void> {
      while (true) {
        const remaining = Math.max(0, pausedUntil - Date.now());
        if (remaining <= 0) {
          return;
        }
        await sleep(remaining);
      }
    },
  };
}
