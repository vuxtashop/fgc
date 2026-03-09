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
 * considering if they pay half price, any applicable discounts, and travel insurance.
 * @param client The client object, which may contain trip-specific details.
 * @param trip The trip object containing base price information.
 * @returns The final calculated value for the client.
 */
export function getClientTotalValue(client: TripClient, trip: Trip): number {
  const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
  const discountValue = client.discount || 0;
  const insuranceValue = client.hasInsurance ? (trip.insuranceValue || 0) : 0;
  // hotelValue is for personal control and not included in the final price for the client.
  return baseValue - discountValue + insuranceValue;
}
