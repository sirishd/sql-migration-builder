export function evaluateEligibility(rule, state) {
  const { customer, pools, workloads, recommendations, tcoResults } = state
  const totalCores = pools.reduce((s, p) => s + (p.totalCores || 0), 0)
  const totalWorkloads = workloads.length

  switch (rule) {
    case 'always':
      return true
    case 'has_production_workloads':
      return workloads.some(w => w.environment === 'Production')
    case 'workloads_gte_20_or_cores_gte_200':
      return totalWorkloads >= 20 || totalCores >= 200
    case 'ahb_eligible_and_active_sa':
      return customer.ahbEligible && customer.saActive
    case 'has_eol_versions':
      return pools.some(p => p.versions?.some(v => ['2008', '2008 R2', '2012', '2014'].includes(v)))
    case 'pricing_model_not_payg':
      return customer.pricingModel !== 'Pay-as-you-go'
    default:
      return false
  }
}

export function getMigrationTimeline(workloadCount) {
  if (workloadCount <= 5) return {
    phases: [
      { name: 'Assessment & Planning', start: 1, end: 2 },
      { name: 'ISV Verification', start: 1, end: 3, conditional: 'isv' },
      { name: 'Proof of Concept', start: 2, end: 4 },
      { name: 'Wave 1: Dev/Test', start: 3, end: 5 },
      { name: 'Wave 2: Non-Critical Prod', start: 5, end: 8 },
      { name: 'Wave 3: Critical Prod', start: 7, end: 10 },
      { name: 'Optimization & Right-Sizing', start: 9, end: 12 },
      { name: 'Decommission On-Prem', start: 10, end: 12 },
    ],
    totalWeeks: 12,
  }
  if (workloadCount <= 20) return {
    phases: [
      { name: 'Assessment & Planning', start: 1, end: 4 },
      { name: 'ISV Verification', start: 1, end: 4, conditional: 'isv' },
      { name: 'Proof of Concept', start: 3, end: 6 },
      { name: 'Wave 1: Dev/Test', start: 5, end: 8 },
      { name: 'Wave 2: Non-Critical Prod', start: 7, end: 12 },
      { name: 'Wave 3: Critical Prod', start: 10, end: 16 },
      { name: 'Optimization & Right-Sizing', start: 14, end: 20 },
      { name: 'Decommission On-Prem', start: 18, end: 22 },
    ],
    totalWeeks: 22,
  }
  if (workloadCount <= 50) return {
    phases: [
      { name: 'Assessment & Planning', start: 1, end: 4 },
      { name: 'ISV Verification', start: 1, end: 6, conditional: 'isv' },
      { name: 'Proof of Concept', start: 3, end: 6 },
      { name: 'Wave 1: Dev/Test', start: 5, end: 10 },
      { name: 'Wave 2: Non-Critical Prod', start: 9, end: 16 },
      { name: 'Wave 3: Critical Prod', start: 14, end: 22 },
      { name: 'Optimization & Right-Sizing', start: 20, end: 26 },
      { name: 'Decommission On-Prem', start: 24, end: 28 },
    ],
    totalWeeks: 28,
  }
  return {
    phases: [
      { name: 'Assessment & Planning', start: 1, end: 6 },
      { name: 'ISV Verification', start: 1, end: 6, conditional: 'isv' },
      { name: 'Proof of Concept', start: 5, end: 8 },
      { name: 'Wave 1: Dev/Test', start: 7, end: 12 },
      { name: 'Wave 2: Non-Critical Prod', start: 11, end: 20 },
      { name: 'Wave 3: Critical Prod', start: 18, end: 28 },
      { name: 'Optimization & Right-Sizing', start: 26, end: 32 },
      { name: 'Decommission On-Prem', start: 30, end: 36 },
    ],
    totalWeeks: 36,
  }
}
