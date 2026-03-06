import { getCached, setCache, getCacheKey } from './pricingCache'
import fallbackData from '../config/pricing-fallback.json'

const API_BASE = 'https://prices.azure.com/api/retail/prices'
const API_VERSION = '2023-01-01-preview'
const TIMEOUT_MS = 5000

async function fetchAzurePrices(filters, currencyCode = 'USD') {
  const filterStr = filters.join(' and ')
  let url = `${API_BASE}?api-version=${API_VERSION}&currencyCode=${currencyCode}&$filter=${encodeURIComponent(filterStr)}`

  const allItems = []
  while (url) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS)
    try {
      const response = await fetch(url, { signal: controller.signal })
      clearTimeout(timeoutId)
      if (!response.ok) throw new Error(`API ${response.status}`)
      const data = await response.json()
      allItems.push(...data.Items)
      url = data.NextPageLink || null
    } catch (err) {
      clearTimeout(timeoutId)
      throw err
    }
  }
  return allItems
}

async function fetchWithCache(serviceName, region, priceType, currency, extraFilters = []) {
  const key = getCacheKey(serviceName, region, priceType, currency)
  const cached = getCached(key)
  if (cached) return cached

  const filters = [
    `serviceName eq '${serviceName}'`,
    `armRegionName eq '${region}'`,
    `priceType eq '${priceType}'`,
    ...extraFilters,
  ]

  const items = await fetchAzurePrices(filters, currency)
  setCache(key, items)
  return items
}

export async function fetchAllPricing(region, currency, vmSkus = []) {
  const fetches = [
    fetchWithCache('SQL Database', region, 'Consumption', currency),
    fetchWithCache('SQL Database', region, 'Reservation', currency),
    fetchWithCache('SQL Managed Instance', region, 'Consumption', currency),
    fetchWithCache('SQL Managed Instance', region, 'Reservation', currency),
    fetchWithCache('Storage', region, 'Consumption', currency, [`productName eq 'Premium SSD Managed Disks'`]),
  ]

  // Add VM-specific fetches
  const uniqueSkus = [...new Set(vmSkus)]
  for (const sku of uniqueSkus) {
    fetches.push(fetchWithCache('Virtual Machines', region, 'Consumption', currency, [`armSkuName eq '${sku}'`]))
    fetches.push(fetchWithCache('Virtual Machines', region, 'Reservation', currency, [`armSkuName eq '${sku}'`]))
  }

  try {
    const results = await Promise.all(fetches)
    const allItems = results.flat()
    return {
      items: allItems,
      source: 'live',
      date: new Date().toISOString(),
    }
  } catch (err) {
    console.warn('Azure Pricing API unavailable, using fallback:', err.message)
    return {
      items: fallbackData.Items,
      source: 'fallback',
      date: fallbackData.metadata.snapshotDate,
    }
  }
}

export function getFallbackPricing() {
  return {
    items: fallbackData.Items,
    source: 'fallback',
    date: fallbackData.metadata.snapshotDate,
  }
}
