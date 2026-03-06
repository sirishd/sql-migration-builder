const TARGETS = {
  SQL_VM: { id: 'sql_vm', label: 'SQL Server on Azure VM (IaaS)', family: 'vm', tier: null, isPaaS: false },
  SQL_MI_GP: { id: 'sql_mi_gp', label: 'Azure SQL Managed Instance — General Purpose', family: 'mi', tier: 'gp', isPaaS: true },
  SQL_MI_BC: { id: 'sql_mi_bc', label: 'Azure SQL Managed Instance — Business Critical', family: 'mi', tier: 'bc', isPaaS: true },
  SQL_DB_GP: { id: 'sql_db_gp', label: 'Azure SQL Database — General Purpose (Provisioned)', family: 'db', tier: 'gp', isPaaS: true },
  SQL_DB_SERVERLESS: { id: 'sql_db_serverless', label: 'Azure SQL Database — General Purpose (Serverless)', family: 'db', tier: 'serverless', isPaaS: true },
  SQL_DB_BC: { id: 'sql_db_bc', label: 'Azure SQL Database — Business Critical', family: 'db', tier: 'bc', isPaaS: true },
  SQL_DB_HYPERSCALE: { id: 'sql_db_hyperscale', label: 'Azure SQL Database — Hyperscale', family: 'db', tier: 'hyperscale', isPaaS: true },
}

function getTargetByTierUpgrade(current, toTier) {
  if (current.family === 'mi') {
    return toTier === 'bc' ? TARGETS.SQL_MI_BC : TARGETS.SQL_MI_GP
  }
  if (current.family === 'db') {
    if (toTier === 'bc') return TARGETS.SQL_DB_BC
    if (toTier === 'hyperscale') return TARGETS.SQL_DB_HYPERSCALE
    return TARGETS.SQL_DB_GP
  }
  return current
}

// Pass 1: App-type rules
function applyAppTypeRules(workload, pool) {
  const { appType, environment, workloadPattern, largestDbGB, sqlFeatures, haDr } = workload
  const edition = pool.edition

  switch (appType) {
    case 'custom_modern':
      if (environment === 'Dev/Test') return {
        target: TARGETS.SQL_DB_SERVERLESS,
        reason: 'Modern custom app in Dev/Test — Serverless auto-pauses during idle periods.',
        confidence: 'high',
      }
      if (edition === 'Enterprise' && workloadPattern === 'OLTP') return {
        target: TARGETS.SQL_DB_BC,
        reason: 'Modern custom app on Enterprise edition with OLTP workload benefits from Business Critical performance.',
        confidence: 'high',
      }
      return {
        target: TARGETS.SQL_DB_GP,
        reason: 'Modern custom apps can leverage fully managed PaaS with minimal refactoring.',
        confidence: 'high',
      }

    case 'custom_traditional':
      if (edition === 'Enterprise' || ['Always On AG', 'FCI'].includes(haDr)) return {
        target: TARGETS.SQL_MI_BC,
        reason: 'Traditional app relies on instance-scoped features (cross-DB queries, CLR, Agent Jobs). Enterprise edition or HA/DR needs align with Business Critical tier.',
        confidence: 'high',
      }
      return {
        target: TARGETS.SQL_MI_GP,
        reason: 'Traditional apps rely on instance-scoped features that align with Managed Instance\'s near-100% SQL Server compatibility.',
        confidence: 'high',
      }

    case 'isv_certified_azure':
      return {
        target: TARGETS.SQL_MI_GP,
        reason: 'ISV has Azure certification. Confirm with vendor whether SQL DB or SQL MI is supported, then adjust.',
        confidence: 'medium',
        flags: ['VERIFY — Check vendor Azure deployment guide for specific tier recommendation.'],
      }

    case 'isv_no_azure_cert':
      return {
        target: TARGETS.SQL_VM,
        reason: 'ISV does not certify Azure PaaS. Lift-and-shift to SQL VM preserves exact SQL Server compatibility and avoids vendor support issues.',
        confidence: 'high',
      }

    case 'isv_unknown':
      return {
        target: TARGETS.SQL_VM,
        reason: 'Azure certification is unverified. SQL VM provides safest compatibility. Recommend verifying with ISV vendor — PaaS migration may be possible and would reduce costs.',
        confidence: 'medium',
        flags: ['ACTION — Verify ISV Azure support before finalizing target.'],
      }

    case 'legacy':
      return {
        target: TARGETS.SQL_VM,
        reason: 'Legacy application on end-of-support SQL Server. SQL VM provides version fidelity and free Extended Security Updates on Azure.',
        confidence: 'high',
      }

    case 'datawarehouse':
      return {
        target: TARGETS.SQL_DB_HYPERSCALE,
        reason: 'Hyperscale provides rapid scale, read replicas for reporting offload, and up to 100TB capacity.',
        confidence: 'high',
        notes: ['Consider Azure Synapse Analytics for dedicated DW workloads (not modeled in TCO).'],
      }

    case 'reporting':
      if (sqlFeatures?.includes('SSRS')) return {
        target: TARGETS.SQL_VM,
        reason: 'SSRS requires OS-level installation — SQL VM is required.',
        confidence: 'high',
      }
      return {
        target: TARGETS.SQL_MI_GP,
        reason: 'Managed Instance supports reporting workloads with read replicas for offload.',
        confidence: 'high',
      }

    case 'devtest':
      return {
        target: TARGETS.SQL_DB_SERVERLESS,
        reason: 'Serverless auto-pauses during idle periods, eliminating cost when dev/test environments are inactive.',
        confidence: 'high',
      }

    case 'shared_platform':
      if (edition === 'Enterprise' && ['Always On AG', 'FCI'].includes(haDr)) return {
        target: TARGETS.SQL_MI_BC,
        reason: 'Multi-app shared instances with cross-database queries and Enterprise HA needs align with MI Business Critical.',
        confidence: 'high',
      }
      return {
        target: TARGETS.SQL_MI_GP,
        reason: 'Multi-app shared instances with cross-database queries map directly to Managed Instance\'s instance-scoped model.',
        confidence: 'high',
      }

    default:
      return {
        target: TARGETS.SQL_MI_GP,
        reason: 'Default recommendation — Managed Instance provides broadest SQL Server compatibility.',
        confidence: 'medium',
      }
  }
}

// Pass 2: Technical override rules
function applyOverrides(recommendation, workload) {
  const { target, reason, confidence, flags = [], notes = [] } = recommendation
  let current = target
  let currentConfidence = confidence
  const overrideReasons = []
  const allFlags = [...flags]
  const allNotes = [...notes]
  let overridden = false

  const { sqlFeatures = [], crossDbQueries, largestDbGB, haDr, cores, ramGB } = workload

  // Override 1: Force IaaS for SSIS, SSAS, SSRS, Service Broker, FileStream, Replication
  const iaasForcingFeatures = ['SSIS', 'SSAS', 'SSRS', 'Service Broker', 'FileStream', 'Replication']
  const matchedFeatures = sqlFeatures.filter(f => iaasForcingFeatures.includes(f))
  if (matchedFeatures.length > 0 && current.id !== 'sql_vm') {
    current = TARGETS.SQL_VM
    overrideReasons.push(`SQL feature dependency (${matchedFeatures.join(', ')}) requires OS-level access. Overriding to SQL VM.`)
    currentConfidence = 'medium'
    overridden = true
  }

  // Override 2: Force IaaS for Linked Servers (only if target is SQL DB)
  if (!overridden && sqlFeatures.includes('Linked Servers')) {
    if (current.family === 'db') {
      current = TARGETS.SQL_VM
      overrideReasons.push('Linked Servers not supported in SQL Database. SQL VM required.')
      currentConfidence = 'medium'
      overridden = true
    } else if (current.family === 'mi') {
      allNotes.push('SQL MI has limited Linked Server support. Verify specific Linked Server scenarios are compatible.')
    }
  }

  // Override 3: Upgrade to Hyperscale for large databases
  if (largestDbGB > 4000 && current.family === 'db' && current.id !== 'sql_db_hyperscale') {
    current = TARGETS.SQL_DB_HYPERSCALE
    overrideReasons.push(`Database size (${largestDbGB}GB) exceeds tier limits. Hyperscale supports up to 100TB.`)
  }
  if (largestDbGB > 4000 && current.family === 'mi') {
    current = TARGETS.SQL_DB_HYPERSCALE
    overrideReasons.push(`Database size (${largestDbGB}GB) exceeds MI limits. Hyperscale supports up to 100TB.`)
  }

  // Override 4: Upgrade tier for HA/DR
  if (['Always On AG', 'FCI'].includes(haDr) && current.tier === 'gp') {
    current = getTargetByTierUpgrade(current, 'bc')
    overrideReasons.push('HA/DR requirement aligns with Business Critical tier\'s built-in Always On availability groups.')
  }

  // Override 5: Upgrade for scale
  if ((cores > 64 || ramGB > 512) && current.family === 'db' && current.id !== 'sql_db_hyperscale') {
    current = TARGETS.SQL_MI_GP
    overrideReasons.push('Scale requirements exceed SQL Database limits. Managed Instance or Hyperscale required.')
    if (['Always On AG', 'FCI'].includes(haDr)) {
      current = TARGETS.SQL_MI_BC
    }
  }

  // Override 6: CLR handling
  if (!overridden && sqlFeatures.includes('CLR') && current.family === 'db') {
    const tier = current.tier === 'bc' ? 'bc' : 'gp'
    current = tier === 'bc' ? TARGETS.SQL_MI_BC : TARGETS.SQL_MI_GP
    overrideReasons.push('CLR assemblies require SQL Managed Instance or SQL VM.')
    allNotes.push('SQL MI supports safe CLR. If UNSAFE CLR is needed, SQL VM is required.')
  }

  // Override 7: Cross-database queries
  if (crossDbQueries && current.family === 'db') {
    const tier = current.tier === 'bc' ? 'bc' : 'gp'
    current = tier === 'bc' ? TARGETS.SQL_MI_BC : TARGETS.SQL_MI_GP
    overrideReasons.push('Cross-database queries not supported in SQL Database. SQL MI supports instance-scoped cross-DB access.')
  }

  // Determine final confidence
  if (overrideReasons.length >= 2) currentConfidence = 'low'
  else if (overrideReasons.length === 1 && current.family !== target.family) currentConfidence = 'medium'

  return {
    target: current,
    originalTarget: target,
    appTypeReason: reason,
    overrideReasons,
    confidence: currentConfidence,
    flags: allFlags,
    notes: allNotes,
    wasOverridden: current.id !== target.id,
  }
}

export function recommendLandingZones(workloads, pools) {
  const poolMap = {}
  pools.forEach(p => { poolMap[p.id] = p })

  return workloads.map(workload => {
    const pool = poolMap[workload.poolId] || pools[0]
    const pass1 = applyAppTypeRules(workload, pool)
    const result = applyOverrides(pass1, workload)

    // Calculate right-sized vCores
    const peakCpu = workload.peakCpu || 40
    const rawVCores = Math.max(4, Math.ceil(workload.cores * (peakCpu / 100) * 1.2))
    const availableVCores = [4, 6, 8, 10, 12, 14, 16, 24, 32, 40, 48, 56, 64, 80, 96, 128]
    const vCores = availableVCores.find(v => v >= rawVCores) || 128

    return {
      workloadId: workload.id,
      workloadName: workload.name,
      appType: workload.appType,
      poolEdition: pool.edition,
      currentConfig: `${pool.edition} ${workload.cores}c/${workload.ramGB}GB`,
      ...result,
      vCores,
      manualOverride: null,
    }
  })
}

export { TARGETS }
