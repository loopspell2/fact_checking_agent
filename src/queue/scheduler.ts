/**
 * Fair per-group FIFO scheduler using round-robin dequeue so no group starves.
 */
export interface RoundRobinScheduler<T> {
  enqueue(groupKey: string, item: T): void;
  dequeue(): T | undefined;
  isEmpty(): boolean;
  size(): number;
  activeGroupCount(): number;
}

/**
 * Creates a round-robin scheduler over per-group FIFO queues.
 */
export function createRoundRobinScheduler<T>(): RoundRobinScheduler<T> {
  const queues = new Map<string, T[]>();
  const groupOrder: string[] = [];
  let cursor = 0;
  let totalSize = 0;

  return {
    enqueue(groupKey: string, item: T): void {
      let groupQueue = queues.get(groupKey);
      if (!groupQueue) {
        groupQueue = [];
        queues.set(groupKey, groupQueue);
        groupOrder.push(groupKey);
      }
      groupQueue.push(item);
      totalSize += 1;
    },

    dequeue(): T | undefined {
      if (groupOrder.length === 0) {
        return undefined;
      }

      if (cursor >= groupOrder.length) {
        cursor = 0;
      }

      const groupKey = groupOrder[cursor];
      if (groupKey === undefined) {
        return undefined;
      }

      const groupQueue = queues.get(groupKey);
      if (!groupQueue || groupQueue.length === 0) {
        queues.delete(groupKey);
        groupOrder.splice(cursor, 1);
        if (cursor >= groupOrder.length) {
          cursor = 0;
        }
        return this.dequeue();
      }

      const item = groupQueue.shift();
      totalSize -= 1;

      if (groupQueue.length === 0) {
        queues.delete(groupKey);
        groupOrder.splice(cursor, 1);
        if (cursor >= groupOrder.length) {
          cursor = 0;
        }
      } else {
        cursor = (cursor + 1) % groupOrder.length;
      }

      return item;
    },

    isEmpty(): boolean {
      return totalSize === 0;
    },

    size(): number {
      return totalSize;
    },

    activeGroupCount(): number {
      return groupOrder.length;
    },
  };
}
