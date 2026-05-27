import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, parseISO } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const VN_LOCALE = 'vi-VN'

export function formatCurrency(
  amount: number | null | undefined,
  currency: string = 'VND',
  locale: string = VN_LOCALE,
): string {
  if (amount == null || Number.isNaN(amount)) return ''
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'VND' ? 0 : 2,
  }).format(amount)
}

export function formatVND(amount: number | null | undefined): string {
  if (amount == null || Number.isNaN(amount)) return ''
  return `${new Intl.NumberFormat(VN_LOCALE).format(amount)} ₫`
}

export function formatNumber(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return ''
  return new Intl.NumberFormat(VN_LOCALE).format(value)
}

export function formatDate(date: Date | string | null | undefined, formatStr: string = 'dd/MM/yyyy'): string {
  if (!date) return ''
  try {
    const dateObj = typeof date === 'string' ? parseISO(date) : date
    return format(dateObj, formatStr)
  } catch {
    return ''
  }
}

export function formatDateTime(date: Date | string | null | undefined): string {
  return formatDate(date, 'dd/MM/yyyy HH:mm')
}
