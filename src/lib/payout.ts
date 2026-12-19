// Vedoy sets each item's seller share when it accepts the item, within these bounds (percent).
export const SHARE_MIN_PERCENT = 30;
export const SHARE_MAX_PERCENT = 80;

export function isAllowedShare(percent: number): boolean {
  return Number.isInteger(percent) && percent >= SHARE_MIN_PERCENT && percent <= SHARE_MAX_PERCENT;
}

/**
 * What the person who sent the item in gets when it sells, in whole kroner: their share of the
 * sale price minus the shipping Vedoy paid to get the item in. Never below zero.
 */
export function payoutFor(salePrice: number, sharePercent: number, shippingCost = 0): number {
  return Math.max(0, Math.round((salePrice * sharePercent) / 100) - shippingCost);
}
