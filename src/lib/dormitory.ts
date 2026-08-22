export function calcOccupancyRate(occupied: number, total: number): number {
  return Math.round(occupied / Math.max(total, 1) * 100);
}
