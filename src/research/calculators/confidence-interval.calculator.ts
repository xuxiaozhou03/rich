import { ResearchConfigDefaults } from "../config/index.js";

export const wilsonInterval = (
  successes: number,
  total: number,
): [number, number] | null => {
  if (total <= 0) {
    return null;
  }
  const z = ResearchConfigDefaults.wilsonZ;
  const zSquared = z ** 2;
  const proportion = successes / total;
  const denominator = 1 + zSquared / total;
  const center =
    (proportion + zSquared / (2 * total)) / denominator;
  const margin =
    (z *
      Math.sqrt(
        (proportion * (1 - proportion)) / total +
          zSquared / (4 * total * total),
      )) /
    denominator;
  return [Math.max(0, center - margin), Math.min(1, center + margin)];
};
