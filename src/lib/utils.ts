import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { getClientTotalValue } from './trip-calculations';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formata um valor numérico em Real Brasileiro (R$ 1.234,56).
 */
export function formatCurrency(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(safe);
}

/**
 * Formata dígitos de CPF como 000.000.000-00 quando houver 11 dígitos.
 */
export function formatCpf(cpf?: string): string {
  if (!cpf) return '';
  const digits = cpf.replace(/\D/g, '');
  if (digits.length === 11) {
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
  return cpf;
}

/**
 * Normaliza texto para buscas sem acento e case-insensitive.
 */
export function normalizeText(text?: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Gera link do WhatsApp (wa.me) com DDI 55 e mensagem opcional.
 */
export function createWhatsAppLink(phone?: string, message?: string): string {
  if (!phone) return '#';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '#';
  const withCountry = digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`;
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${withCountry}${query}`;
}

export { getClientTotalValue };
