const cache = new Map()

export function getCached(key) {
  return cache.get(key) || null
}

export function setCache(key, data) {
  cache.set(key, data)
}

export function clearCache() {
  cache.clear()
}

export function getCacheKey(serviceName, region, priceType, currency) {
  return `${serviceName}:${region}:${priceType}:${currency}`
}
