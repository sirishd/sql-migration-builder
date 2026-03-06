const currencyLocaleMap = {
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
  AUD: 'en-AU',
  CAD: 'en-CA',
  JPY: 'ja-JP',
  INR: 'en-IN',
  BRL: 'pt-BR',
}

export function formatCurrency(value, currency = 'USD', compact = false) {
  const locale = currencyLocaleMap[currency] || 'en-US'
  const opts = {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }
  if (compact && Math.abs(value) >= 1000000) {
    return new Intl.NumberFormat(locale, { ...opts, notation: 'compact', compactDisplay: 'short' }).format(value)
  }
  return new Intl.NumberFormat(locale, opts).format(value)
}

export function formatPercent(value) {
  return `${Math.round(value)}%`
}

export function formatNumber(value) {
  return new Intl.NumberFormat('en-US').format(Math.round(value))
}
