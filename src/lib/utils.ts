
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import type { Trip, TripClient } from "./types"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Formats a number as Brazilian Real currency (R$ 1.234,56)
 */
export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

/**
 * Calculates the total value a client has to pay for a specific trip,
 * considering if they are a courtesy (free), pay half price and any applicable discounts.
 * Travel insurance is tracked separately via status and not included in the financial total.
 * @param client The client object, which may contain trip-specific details.
 * @param trip The trip object containing base price information.
 * @returns The final calculated value for the client.
 */
export function getClientTotalValue(client: TripClient, trip: Trip): number {
  if (client.isCourtesy) return 0;
  const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
  const discountValue = client.discount || 0;
  // Insurance cost is no longer computed in the financial total of the trip
  return baseValue - discountValue;
}
