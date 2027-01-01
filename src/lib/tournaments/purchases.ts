import { isLateRegOpen } from './clock'
import type { Level } from './levels'

/** Chips a player buys on top of the stack of their entry. */
export const PURCHASE_KINDS = ['rebuy', 'addOn'] as const
export type PurchaseKind = (typeof PURCHASE_KINDS)[number]

type Offer = {
  maxRebuys: number
  rebuyCents: number
  rebuyChips: number
  addOnCents: number
  /** 0 when the tournament has no add-on. */
  addOnChips: number
}

/** What one costs and gives right now. */
export function purchasePrice(kind: PurchaseKind, offer: Offer) {
  return kind === 'rebuy'
    ? { cents: offer.rebuyCents, chips: offer.rebuyChips }
    : { cents: offer.addOnCents, chips: offer.addOnChips }
}

/**
 * Rebuys follow late sign-up. Add-ons stay open one level longer, so there is
 * time to collect them even when no break follows.
 */
export function purchasesOpen(
  levels: Level[],
  clockLevel: number,
  lateRegLevels: number,
): Record<PurchaseKind, boolean> {
  return {
    rebuy: isLateRegOpen(levels, clockLevel, lateRegLevels),
    addOn: isLateRegOpen(levels, clockLevel, lateRegLevels + 1),
  }
}

/** Why a player cannot buy this now, or null when they can. */
export function purchaseProblem(
  kind: PurchaseKind,
  offer: Offer,
  player: { state: string; rebuys: number; addOns: number },
  open: Record<PurchaseKind, boolean>,
) {
  if (player.state !== 'playing') return 'This player is not in play'
  if (kind === 'rebuy') {
    if (offer.maxRebuys === 0) return 'This tournament has no rebuys'
    if (!open.rebuy) return 'Rebuys are closed'
    if (player.rebuys >= offer.maxRebuys) {
      return 'This player has no rebuys left'
    }
    return null
  }
  if (offer.addOnChips === 0) return 'This tournament has no add-on'
  if (!open.addOn) return 'Add-ons are closed'
  if (player.addOns > 0) return 'This player already took the add-on'
  return null
}
