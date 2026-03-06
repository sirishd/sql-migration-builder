import skuMappings from '../config/sku-mappings.json'

export function resolveVmSku(cores, ramGB) {
  const mapping = skuMappings.vmSizeMapping.find(
    m => cores >= m.minCores && cores <= m.maxCores && ramGB >= m.minRamGB && ramGB <= m.maxRamGB
  )
  if (mapping) return mapping.armSkuName

  // Fallback: find by cores only
  const byCore = skuMappings.vmSizeMapping.find(m => cores >= m.minCores && cores <= m.maxCores)
  if (byCore) return byCore.armSkuName

  // Last resort: largest SKU
  return skuMappings.vmSizeMapping[skuMappings.vmSizeMapping.length - 1].armSkuName
}

export function resolveDiskSku(storageTB) {
  const mapping = skuMappings.diskSizeMapping.find(m => storageTB <= m.maxTB)
  return mapping ? mapping.meterName : skuMappings.diskSizeMapping[skuMappings.diskSizeMapping.length - 1].meterName
}

export function resolveVCores(cores, peakCpu = 40) {
  const raw = Math.max(4, Math.ceil(cores * (peakCpu / 100) * 1.2))
  const available = skuMappings.vCoreMapping.availableVCores
  return available.find(v => v >= raw) || available[available.length - 1]
}

// Find a price item where all filter values are contained in the item's fields
function findPrice(items, filters) {
  return items.find(item => {
    return Object.entries(filters).every(([key, value]) => {
      if (value === undefined || value === null) return true
      const itemVal = item[key]
      if (itemVal === undefined || itemVal === null) return false
      if (typeof value === 'string') {
        return String(itemVal).toLowerCase().includes(value.toLowerCase())
      }
      return itemVal === value
    })
  })
}

// PaaS compute product name patterns that match Azure API and our fallback data
function getPaaSComputeProductName(serviceName, tier) {
  if (serviceName === 'SQL Managed Instance') {
    if (tier === 'bc') return 'Business Critical - Compute'
    return 'General Purpose - Compute'
  }
  // SQL Database
  if (tier === 'bc') return 'Business Critical - Compute'
  if (tier === 'hyperscale') return 'Hyperscale - Compute'
  if (tier === 'serverless') return 'Serverless - Compute'
  return 'General Purpose - Compute'
}

function getPaaSStorageProductName(serviceName, tier) {
  if (serviceName === 'SQL Managed Instance') {
    return 'General Purpose - Storage'
  }
  if (tier === 'bc') return 'Business Critical - Storage'
  if (tier === 'hyperscale') return 'Hyperscale - Storage'
  if (tier === 'serverless') return 'Serverless - Storage'
  return 'General Purpose - Storage'
}

export function resolveWorkloadPricing(workload, recommendation, pricingItems, customer) {
  const target = recommendation.manualOverride || recommendation.target
  const vCores = recommendation.vCores

  const result = {
    computeMonthly: 0,
    storageMonthly: 0,
    licenseMonthly: 0,
    reservationSavings: 0,
    ahbSavings: 0,
    vmSku: null,
    diskSku: null,
  }

  if (!pricingItems || pricingItems.length === 0) {
    // Use hardcoded estimates if no pricing data at all
    return resolveWithEstimates(workload, target, vCores, customer, result)
  }

  if (target.family === 'vm') {
    resolveVmPricing(workload, recommendation, pricingItems, customer, result)
  } else {
    resolvePaaSPricing(workload, recommendation, pricingItems, customer, target, vCores, result)
  }

  return result
}

function resolveVmPricing(workload, recommendation, pricingItems, customer, result) {
  const vmSku = resolveVmSku(workload.cores, workload.ramGB)
  result.vmSku = vmSku
  result.diskSku = resolveDiskSku(workload.storageTB)

  // VM base price — try by armSkuName first, then by product name
  let vmPrice = findPrice(pricingItems, {
    serviceName: 'Virtual Machines',
    armSkuName: vmSku,
    priceType: 'Consumption',
  })
  // Fallback: match by product name pattern (for fallback data without armSkuName per item)
  if (!vmPrice) {
    vmPrice = findPrice(pricingItems, {
      serviceName: 'Virtual Machines',
      productName: 'Windows',
      priceType: 'Consumption',
    })
  }

  if (vmPrice) {
    result.computeMonthly = vmPrice.retailPrice * 730
  } else {
    result.computeMonthly = workload.cores * 50
  }

  // SQL license cost for VMs
  const edition = recommendation.poolEdition
  const licenseName = edition === 'Enterprise' ? 'SQL Server Enterprise' : 'SQL Server Standard'
  const licPrice = findPrice(pricingItems, {
    serviceName: 'Virtual Machines',
    productName: licenseName,
    priceType: 'Consumption',
  })

  if (customer.ahbEligible && customer.saActive) {
    // AHB: we save the license cost
    if (licPrice) result.ahbSavings = licPrice.retailPrice * 730
    else result.ahbSavings = edition === 'Enterprise' ? workload.cores * 100 : workload.cores * 25
  } else {
    // No AHB: add license cost
    if (licPrice) result.licenseMonthly = licPrice.retailPrice * 730
    else result.licenseMonthly = edition === 'Enterprise' ? workload.cores * 100 : workload.cores * 25
    result.computeMonthly += result.licenseMonthly
  }

  // Disk pricing
  const diskPrice = findPrice(pricingItems, {
    serviceName: 'Storage',
    meterName: result.diskSku,
  })
  if (diskPrice) {
    const diskMaxTB = getDiskMaxTB(result.diskSku)
    const disksNeeded = Math.max(1, Math.ceil(workload.storageTB / diskMaxTB))
    result.storageMonthly = diskPrice.retailPrice * disksNeeded
  } else {
    result.storageMonthly = workload.storageTB * 100
  }

  // RI savings
  if (customer.pricingModel !== 'Pay-as-you-go') {
    const term = customer.pricingModel === '3-year RI' ? '3 Years' : '1 Year'
    const riPrice = findPrice(pricingItems, {
      serviceName: 'Virtual Machines',
      priceType: 'Reservation',
      reservationTerm: term,
    })
    if (riPrice && result.computeMonthly > 0) {
      const riMonthly = term === '3 Years' ? riPrice.retailPrice / 36 : riPrice.retailPrice / 12
      if (riMonthly < result.computeMonthly) {
        result.reservationSavings = result.computeMonthly - riMonthly
        result.computeMonthly = riMonthly
      }
    }
  }
}

function resolvePaaSPricing(workload, recommendation, pricingItems, customer, target, vCores, result) {
  const serviceMap = { mi: 'SQL Managed Instance', db: 'SQL Database' }
  const serviceName = serviceMap[target.family]
  const computeProduct = getPaaSComputeProductName(serviceName, target.tier)

  // Compute price
  const computePrice = findPrice(pricingItems, {
    serviceName,
    productName: computeProduct,
    priceType: 'Consumption',
    unitOfMeasure: '1 Hour',
  })

  if (computePrice) {
    if (target.tier === 'serverless') {
      result.computeMonthly = computePrice.retailPrice * vCores * 730 * 0.3
    } else {
      result.computeMonthly = computePrice.retailPrice * vCores * 730
    }
  } else {
    // Hardcoded fallback per vCore/month
    const estimates = {
      sql_mi_gp: 110, sql_mi_bc: 340,
      sql_db_gp: 90, sql_db_bc: 280,
      sql_db_hyperscale: 120, sql_db_serverless: 30,
    }
    result.computeMonthly = (estimates[target.id] || 110) * vCores
  }

  // AHB savings (license portion) — applied before RI so RI is on compute-only
  if (customer.ahbEligible && customer.saActive) {
    const licPrice = findPrice(pricingItems, {
      serviceName,
      productName: 'SQL License',
      priceType: 'Consumption',
    })
    if (licPrice) {
      result.ahbSavings = licPrice.retailPrice * vCores * 730
    } else {
      result.ahbSavings = result.computeMonthly * 0.3 // estimate 30% savings
    }
    result.computeMonthly -= result.ahbSavings
  }

  // Storage
  const storageProduct = getPaaSStorageProductName(serviceName, target.tier)
  const storagePrice = findPrice(pricingItems, {
    serviceName,
    productName: storageProduct,
    unitOfMeasure: '1 GB/Month',
  })
  // Fallback: any GB/Month from this service
  const storagePriceFallback = storagePrice || findPrice(pricingItems, {
    serviceName,
    unitOfMeasure: '1 GB/Month',
  })

  const storageGB = workload.storageTB * 1024
  if (storagePriceFallback) {
    result.storageMonthly = storagePriceFallback.retailPrice * storageGB
  } else {
    result.storageMonthly = storageGB * 0.25
  }

  // RI savings
  if (customer.pricingModel !== 'Pay-as-you-go' && target.tier !== 'serverless') {
    const term = customer.pricingModel === '3-year RI' ? '3 Years' : '1 Year'
    const riPrice = findPrice(pricingItems, {
      serviceName,
      productName: computeProduct,
      priceType: 'Reservation',
      reservationTerm: term,
    })
    if (riPrice) {
      const riPerVCoreMonthly = term === '3 Years' ? riPrice.retailPrice / 36 : riPrice.retailPrice / 12
      const consumptionPerVCoreMonthly = result.computeMonthly / vCores
      if (riPerVCoreMonthly < consumptionPerVCoreMonthly) {
        result.reservationSavings = (consumptionPerVCoreMonthly - riPerVCoreMonthly) * vCores
        result.computeMonthly = riPerVCoreMonthly * vCores
      }
    }
  }
}

function resolveWithEstimates(workload, target, vCores, customer, result) {
  const estimates = {
    sql_vm: { compute: 50, storage: 100 },      // per core, per TB
    sql_mi_gp: { compute: 110, storage: 0.25 },  // per vCore/mo, per GB/mo
    sql_mi_bc: { compute: 340, storage: 0.25 },
    sql_db_gp: { compute: 90, storage: 0.25 },
    sql_db_bc: { compute: 280, storage: 0.25 },
    sql_db_hyperscale: { compute: 120, storage: 0.25 },
    sql_db_serverless: { compute: 30, storage: 0.25 },
  }
  const est = estimates[target.id] || estimates.sql_mi_gp

  if (target.family === 'vm') {
    result.computeMonthly = workload.cores * est.compute
    result.storageMonthly = workload.storageTB * est.storage
  } else {
    result.computeMonthly = vCores * est.compute
    if (target.tier === 'serverless') result.computeMonthly *= 0.3
    result.storageMonthly = workload.storageTB * 1024 * est.storage
  }

  if (customer.ahbEligible && customer.saActive) {
    result.ahbSavings = result.computeMonthly * 0.3
    result.computeMonthly -= result.ahbSavings
  }
  if (customer.pricingModel !== 'Pay-as-you-go' && target.tier !== 'serverless') {
    const discount = customer.pricingModel === '3-year RI' ? 0.40 : 0.20
    result.reservationSavings = result.computeMonthly * discount
    result.computeMonthly *= (1 - discount)
  }

  return result
}

function getDiskMaxTB(meterName) {
  const disk = skuMappings.diskSizeMapping.find(d => d.meterName === meterName)
  return disk ? disk.maxTB : 1
}
