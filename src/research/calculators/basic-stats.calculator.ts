export const mean = (values: number[]): number | null =>
  values.length === 0
    ? null
    : values.reduce((sum, value) => sum + value, 0) / values.length;

export const median = (values: number[]): number | null =>
  quantile(values, 0.5);

export const sampleStandardDeviation = (
  values: number[],
): number | null => {
  if (values.length < 2) {
    return null;
  }
  const average = mean(values)!;
  const variance =
    values.reduce((sum, value) => sum + (value - average) ** 2, 0) /
    (values.length - 1);
  return Math.sqrt(variance);
};

export const quantile = (
  input: number[],
  probability: number,
): number | null => {
  if (input.length === 0) {
    return null;
  }
  const values = [...input].sort((left, right) => left - right);
  const position = (values.length - 1) * probability;
  const lowerIndex = Math.floor(position);
  const upperIndex = Math.ceil(position);
  return (
    values[lowerIndex]! +
    (position - lowerIndex) *
      (values[upperIndex]! - values[lowerIndex]!)
  );
};

export const basicStats = (values: number[]) => ({
  mean: mean(values),
  median: median(values),
  std: sampleStandardDeviation(values),
  min: values.length > 0 ? Math.min(...values) : null,
  max: values.length > 0 ? Math.max(...values) : null,
  q25: quantile(values, 0.25),
  q75: quantile(values, 0.75),
});

export const sampleLevel = (
  count: number,
): "insufficient" | "low" | "medium" | "high" => {
  if (count < 10) {
    return "insufficient";
  }
  if (count < 30) {
    return "low";
  }
  if (count < 100) {
    return "medium";
  }
  return "high";
};
