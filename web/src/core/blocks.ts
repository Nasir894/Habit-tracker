import { addDays, toMinutes, weekdayOf } from "./dates";
import type { Block, ISODate } from "./types";

export function isBlockOn(block: Block, date: ISODate): boolean {
  return block.date ? block.date === date : block.days.includes(weekdayOf(date));
}

export function blockMinutes(block: Pick<Block, "start" | "end">): number {
  const start = toMinutes(block.start);
  const end = toMinutes(block.end);
  return end > start ? end - start : end + 1440 - start;
}

export function blocksOn(blocks: Block[], date: ISODate): Block[] {
  return blocks
    .filter((b) => isBlockOn(b, date))
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start) || blockMinutes(b) - blockMinutes(a));
}

export interface Segment {
  block: Block;
  /** The day the block starts on. Differs from the shown day after midnight. */
  date: ISODate;
  /** Minutes since midnight of the shown day. */
  from: number;
  to: number;
  /** Side-by-side position when blocks overlap. */
  lane: number;
  lanes: number;
}

/** What to draw for one day, including the tail of a block that began the evening before. */
export function daySegments(blocks: Block[], date: ISODate): Segment[] {
  const yesterday = addDays(date, -1);
  const segments: Segment[] = [];
  for (const block of blocks) {
    const from = toMinutes(block.start);
    const to = from + blockMinutes(block);
    if (isBlockOn(block, date)) {
      segments.push({ block, date, from, to: Math.min(to, 1440), lane: 0, lanes: 1 });
    }
    if (to > 1440 && isBlockOn(block, yesterday)) {
      segments.push({ block, date: yesterday, from: 0, to: to - 1440, lane: 0, lanes: 1 });
    }
  }
  segments.sort((a, b) => a.from - b.from || b.to - a.to);

  let group: Segment[] = [];
  let groupEnd = -1;
  let laneEnds: number[] = [];
  const closeGroup = () => {
    for (const s of group) s.lanes = laneEnds.length;
    group = [];
    laneEnds = [];
  };
  for (const segment of segments) {
    if (segment.from >= groupEnd) closeGroup();
    const free = laneEnds.findIndex((end) => end <= segment.from);
    segment.lane = free === -1 ? laneEnds.length : free;
    laneEnds[segment.lane] = segment.to;
    group.push(segment);
    groupEnd = Math.max(groupEnd, segment.to);
  }
  closeGroup();
  return segments;
}
