import type {
  ResearchCandidateData,
} from "./sample.filter.js";
import { ResearchConfigDefaults } from "../config/index.js";

export const filterNonOverlapping = <
  T extends ResearchCandidateData,
>(
  candidates: T[],
  tradingIndicesByCode: Map<string, Map<string, number>>,
): T[] => {
  const groups = new Map<string, T[]>();
  for (const candidate of candidates) {
    const key = `${candidate.event.code}:${candidate.event.patternId}`;
    const group = groups.get(key);
    if (group) {
      group.push(candidate);
    } else {
      groups.set(key, [candidate]);
    }
  }

  const retained: T[] = [];
  for (const group of groups.values()) {
    group.sort((left, right) =>
      left.event.triggerDate.localeCompare(right.event.triggerDate),
    );
    let previousRetained: T | null = null;
    for (const candidate of group) {
      if (!previousRetained) {
        retained.push(candidate);
        previousRetained = candidate;
        continue;
      }
      const indices = tradingIndicesByCode.get(candidate.event.code);
      const previousIndex = indices?.get(
        previousRetained.event.triggerDate,
      );
      const currentIndex = indices?.get(candidate.event.triggerDate);
      if (previousIndex === undefined || currentIndex === undefined) {
        continue;
      }
      if (
        currentIndex - previousIndex >
        ResearchConfigDefaults.overlapWindow
      ) {
        retained.push(candidate);
        previousRetained = candidate;
      }
    }
  }
  return retained;
};
