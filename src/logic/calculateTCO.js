import { resolveWorkloadPricing } from '../services/skuResolver'

const LICENSE_COSTS = {
  Enterprise: 7128 / 4, // per core per year (amortized over 4yr)
  Standard: 1868 / 4,
  'CAL (per-user/device)': 230 / 4,
  Developer: 0,
  Express: 0,
  Web: 350 / 4,
}

const STORAGE_COSTS_PER_TB_YEAR = {
  HDD: 200,
  SSD: 400,
  'Premium SSD/NVMe': 800,
}

function calculateOnPremWorkload(workload, pool) {
  const cores = workload.cores
  const isProduction = workload.environment === 'Production'
  const hasHA = workload.haDr !== 'None'
  const hasCompliance = workload.compliance?.some(c => c !== 'None')
  const coreRatio = pool.totalCores > 0 ? cores / pool.totalCores : 1

  // Hardware
  const hardware = cores * 350 // per core amortized
  const storage = workload.storageTB * (STORAGE_COSTS_PER_TB_YEAR[pool.storageType] || 400)
  const networking = (hardware + storage) * 0.15
  const dataCenterPerServer = 1500
  const serverShareCores = pool.serverCount > 0 ? pool.totalCores / pool.serverCount : pool.totalCores
  const serverFraction = serverShareCores > 0 ? cores / serverShareCores : 1
  const dataCenter = dataCenterPerServer * serverFraction

  // Licensing
  const edition = pool.edition
  const licensePerCore = LICENSE_COSTS[edition] || 0
  const isCAL = edition === 'CAL (per-user/device)'
  let sqlLicenseCost
  if (isCAL) {
    sqlLicenseCost = (pool.calCount || 0) * (LICENSE_COSTS[edition]) * coreRatio
  } else {
    sqlLicenseCost = cores * licensePerCore
  }
  const windowsLicense = cores * (250 / 4) // per core amortized
  const osManagement = serverFraction * 500

  // Operations
  const dbaFte = isProduction ? 0.15 : 0.05
  const dbaLabor = dbaFte * 150000
  const haDrOverhead = hasHA ? (hardware + storage + sqlLicenseCost) * 0.4 : 0
  const backupInfra = workload.storageTB * 100
  const securityCompliance = hasCompliance ? 2000 : 0
  let downtimeCost = 0
  if (isProduction) {
    downtimeCost = hasHA ? 5000 * 1 : 5000 * 4
  }

  const annual = hardware + storage + networking + dataCenter +
    sqlLicenseCost + windowsLicense + osManagement +
    dbaLabor + haDrOverhead + backupInfra + securityCompliance + downtimeCost

  return {
    hardware,
    storage,
    networking,
    dataCenter,
    sqlLicenses: sqlLicenseCost,
    windowsLicenses: windowsLicense,
    osManagement,
    dbaLabor,
    haDrOverhead,
    backupInfra,
    securityCompliance,
    downtimeCost,
    annual,
    threeYear: annual * 3,
  }
}

function calculateAzureWorkload(workload, recommendation, pricing, customer) {
  const target = recommendation.manualOverride || recommendation.target
  const isProduction = workload.environment === 'Production'
  const hasHA = workload.haDr !== 'None'
  const hasCompliance = workload.compliance?.some(c => c !== 'None')

  const computeMonthly = pricing.computeMonthly || 0
  const storageMonthly = pricing.storageMonthly || 0

  // Additional costs
  const backupMonthly = workload.storageTB * 1024 * 0.10
  const monitoringMonthly = 200
  const networkingMonthly = 0.087 * (workload.storageTB * 1024 * 0.05)
  const defenderMonthly = 15

  // Operational savings vs on-prem
  const dbaFteBase = isProduction ? 0.15 : 0.05
  const dbaReduction = target.isPaaS ? 0.5 : 0.0
  const dbaLabor = dbaFteBase * (1 - dbaReduction) * 150000 / 12

  const downtimeReduction = 0.8
  let downtimeMonthly = 0
  if (isProduction) {
    const baseDowntime = hasHA ? 5000 * 1 : 5000 * 4
    downtimeMonthly = (baseDowntime * (1 - downtimeReduction)) / 12
  }

  const totalMonthly = computeMonthly + storageMonthly + backupMonthly + monitoringMonthly + networkingMonthly + defenderMonthly + dbaLabor + downtimeMonthly

  // Apply EA discount
  const eaDiscount = customer.eaDiscount || 0
  const azureServicesCost = computeMonthly + storageMonthly + backupMonthly + monitoringMonthly + networkingMonthly + defenderMonthly
  const eaDiscountAmount = azureServicesCost * (eaDiscount / 100)

  const adjustedMonthly = totalMonthly - eaDiscountAmount

  // Pre-discount compute for display: add back RI and AHB so savings lines properly subtract
  const reservationSavings = pricing.reservationSavings || 0
  const ahbSavings = pricing.ahbSavings || 0
  const computePreDiscount = computeMonthly + reservationSavings + ahbSavings

  return {
    compute: computePreDiscount * 12,
    storage: storageMonthly * 12,
    backup: backupMonthly * 12,
    monitoring: monitoringMonthly * 12,
    networking: networkingMonthly * 12,
    securityDefender: defenderMonthly * 12,
    dbaLabor: dbaLabor * 12,
    downtimeCost: downtimeMonthly * 12,
    reservationSavings: -reservationSavings * 12,
    ahbSavings: -ahbSavings * 12,
    eaDiscount: -eaDiscountAmount * 12,
    annual: adjustedMonthly * 12,
    threeYear: adjustedMonthly * 12 * 3,
    monthly: adjustedMonthly,
  }
}

export function calculateTCO(workloads, pools, recommendations, pricingData, customer) {
  const poolMap = {}
  pools.forEach(p => { poolMap[p.id] = p })

  const recMap = {}
  recommendations.forEach(r => { recMap[r.workloadId] = r })

  const perWorkload = []
  const onPremTotals = {
    hardware: 0, storage: 0, networking: 0, dataCenter: 0,
    sqlLicenses: 0, windowsLicenses: 0, osManagement: 0,
    dbaLabor: 0, haDrOverhead: 0, backupInfra: 0,
    securityCompliance: 0, downtimeCost: 0,
  }
  const azureTotals = {
    compute: 0, storage: 0, backup: 0, monitoring: 0,
    networking: 0, securityDefender: 0, dbaLabor: 0,
    downtimeCost: 0, reservationSavings: 0, ahbSavings: 0, eaDiscount: 0,
  }
  let onPrem3YrTotal = 0
  let azure3YrTotal = 0

  workloads.forEach(workload => {
    const pool = poolMap[workload.poolId] || pools[0]
    const rec = recMap[workload.id]
    if (!rec) return

    const onPrem = calculateOnPremWorkload(workload, pool)
    const pricing = resolveWorkloadPricing(workload, rec, pricingData?.items || [], customer)
    const azure = calculateAzureWorkload(workload, rec, pricing, customer)

    Object.keys(onPremTotals).forEach(k => { onPremTotals[k] += onPrem[k] * 3 })
    Object.keys(azureTotals).forEach(k => { azureTotals[k] += azure[k] * 3 })

    onPrem3YrTotal += onPrem.threeYear
    azure3YrTotal += azure.threeYear

    perWorkload.push({
      name: workload.name,
      appType: workload.appType,
      target: (rec.manualOverride || rec.target).label,
      onPrem3Yr: onPrem.threeYear,
      azure3Yr: azure.threeYear,
      savings: onPrem.threeYear - azure.threeYear,
    })
  })

  const savings3Yr = onPrem3YrTotal - azure3YrTotal
  const savingsPercent = onPrem3YrTotal > 0 ? (savings3Yr / onPrem3YrTotal) * 100 : 0

  // Year-by-year breakdown (Azure year 1 has migration premium)
  const onPremAnnual = onPrem3YrTotal / 3
  const azureAnnual = azure3YrTotal / 3
  const migrationPremium = azureAnnual * 0.15 // 15% year 1 premium for migration

  const yearly = {
    year1: { onPrem: onPremAnnual, azure: azureAnnual + migrationPremium },
    year2: { onPrem: onPremAnnual, azure: azureAnnual },
    year3: { onPrem: onPremAnnual, azure: azureAnnual },
  }

  // Monthly cumulative for payback calculation
  const monthly = []
  let cumOnPrem = 0
  let cumAzure = 0
  for (let m = 1; m <= 36; m++) {
    cumOnPrem += onPremAnnual / 12
    const monthlyAzure = m <= 3 ? (azureAnnual + migrationPremium) / 12 : azureAnnual / 12
    cumAzure += monthlyAzure
    monthly.push({ month: m, onPrem: cumOnPrem, azure: cumAzure })
  }

  const paybackMonth = monthly.findIndex(m => m.onPrem > m.azure) + 1

  // Professional services + ROI
  const totalTB = workloads.reduce((s, w) => s + w.storageTB, 0)
  const migrationInvestment = workloads.length * 5000 + totalTB * 2000
  const roi = migrationInvestment > 0 ? ((savings3Yr - migrationInvestment) / migrationInvestment) * 100 : 0

  return {
    summary: {
      onPrem3YrTotal,
      azure3YrTotal,
      savings3Yr,
      savingsPercent,
      pricingSource: pricingData?.source || 'fallback',
      pricingDate: pricingData?.date || 'N/A',
    },
    onPremBreakdown: onPremTotals,
    azureBreakdown: azureTotals,
    perWorkload,
    yearly,
    monthly,
    paybackMonth: paybackMonth || 36,
    migrationInvestment,
    roi,
  }
}
