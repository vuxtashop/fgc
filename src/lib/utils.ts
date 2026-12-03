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
 * Extrai apenas os dígitos numéricos de uma string (para salvar limpo no banco de dados).
 */
export function onlyDigits(value?: string): string {
  if (!value) return '';
  return value.replace(/\D/g, '');
}

/**
 * Formata dígitos de CPF como 000.000.000-00 quando houver 11 dígitos.
 */
export function formatCpf(cpf?: string): string {
  if (!cpf) return '';
  const digits = onlyDigits(cpf);
  if (digits.length === 11) {
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
  return cpf;
}

/**
 * Formata data de nascimento para DD/MM/AAAA.
 * Aceita DDMMYYYY (apenas números no banco), DD/MM/YYYY ou YYYY-MM-DD.
 */
export function formatBirthDate(date?: string): string {
  if (!date) return '';
  const trimmed = date.trim();
  if (!trimmed) return '';

  // ISO YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }

  const digits = onlyDigits(trimmed);
  if (digits.length === 8) {
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
  }

  return trimmed;
}

/**
 * Formata telefone/WhatsApp para (XX) XXXXX-XXXX ou (XX) XXXX-XXXX.
 */
export function formatPhone(phone?: string): string {
  if (!phone) return '';
  let digits = onlyDigits(phone);
  if (!digits) return '';
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    digits = digits.slice(2);
  }
  if (digits.length === 11) {
    return digits.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  }
  if (digits.length === 10) {
    return digits.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  }
  return phone;
}

/**
 * Máscara progressiva de CPF para digitação em inputs (000.000.000-00).
 */
export function maskCpfInput(value: string): string {
  const digits = onlyDigits(value).slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

/**
 * Máscara progressiva de data de nascimento para digitação em inputs (DD/MM/AAAA).
 */
export function maskBirthDateInput(value: string): string {
  const digits = onlyDigits(value).slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/**
 * Máscara progressiva de telefone/WhatsApp para digitação em inputs.
 */
export function maskPhoneInput(value: string): string {
  const digits = onlyDigits(value).slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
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
  const digits = onlyDigits(phone);
  if (!digits) return '#';
  const withCountry = digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`;
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${withCountry}${query}`;
}

export { getClientTotalValue };
