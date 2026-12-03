/** Axis and line-geometry helpers. Pure functions, so the chart stays declarative. */

export function niceScale(min, max) {
  const low = Math.min(0, min);
  const high = max === low ? low + 1 : max;
  const step = niceStep((high - low) / 4);
  const top = Math.ceil(high / step) * step;
  const bottom = Math.floor(low / step) * step;
  const ticks = [];

  for (let value = bottom; value <= top + step / 2; value += step) {
    ticks.push(Number(value.toFixed(6)));
  }

  return { min: bottom, max: top, ticks };
}

function niceStep(rough) {
  const magnitude = 10 ** Math.floor(Math.log10(rough || 1));
  const normalised = (rough || 1) / magnitude;
  const factor = normalised <= 1 ? 1 : normalised <= 2 ? 2 : normalised <= 5 ? 5 : 10;
  return factor * magnitude;
}

/**
 * Split the points into unbroken stretches, so a day with no reading leaves a
 * gap in the line rather than a straight segment across it.
 */
export function continuousRuns(points) {
  const runs = [];
  let current = [];

  points.forEach((point, index) => {
    if (point.value === null) {
      if (current.length) runs.push(current);
      current = [];
      return;
    }
    current.push({ index, value: point.value });
  });

  if (current.length) runs.push(current);
  return runs;
}

export function axisDateIndexes(count) {
  if (count <= 2) return [...Array(count).keys()];
  const middle = Math.floor(count / 2);
  return [...new Set([0, middle, count - 1])];
}

export function nearestIndex(offsetX, count, left, plotWidth) {
  if (count === 1) return 0;
  const fraction = (offsetX - left) / plotWidth;
  return Math.min(count - 1, Math.max(0, Math.round(fraction * (count - 1))));
}
