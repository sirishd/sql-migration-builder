import { useState } from 'react'
import InputCard from '../shared/InputCard'
import Tooltip from '../shared/Tooltip'
import appTypeRules from '../../config/app-type-rules.json'

const APP_TYPES = appTypeRules.appTypeTaxonomy
const WORKLOAD_PATTERNS = ['OLTP', 'OLAP/DW', 'Mixed', 'Reporting', 'Dev/Test']
const HA_DR_OPTIONS = ['None', 'Always On AG', 'FCI', 'Log Shipping', 'Mirroring']
const SQL_FEATURES = ['CLR', 'Linked Servers', 'SSIS', 'SSRS', 'SSAS', 'Service Broker', 'SQL Agent Jobs', 'FileStream', 'Full-Text Search', 'Replication']
const COMPLIANCE_OPTIONS = ['HIPAA', 'SOC2', 'PCI-DSS', 'FedRAMP', 'None']
const ENVIRONMENTS = ['Production', 'DR', 'Dev/Test', 'Staging']

const QUICK_TEMPLATES = [
  { label: 'ERP/LOB App', defaults: { appType: 'custom_traditional', workloadPattern: 'OLTP', cores: 16, ramGB: 64, storageTB: 2, haDr: 'Always On AG', crossDbQueries: true } },
  { label: 'ISV App (Lift & Shift)', defaults: { appType: 'isv_no_azure_cert', workloadPattern: 'OLTP', cores: 8, ramGB: 32, storageTB: 0.5 } },
  { label: 'Data Warehouse', defaults: { appType: 'datawarehouse', workloadPattern: 'OLAP/DW', cores: 32, ramGB: 256, storageTB: 10 } },
  { label: 'Dev/Test', defaults: { appType: 'devtest', workloadPattern: 'Mixed', cores: 4, ramGB: 16, storageTB: 0.1, environment: 'Dev/Test' } },
  { label: 'Reporting', defaults: { appType: 'reporting', workloadPattern: 'Reporting', cores: 8, ramGB: 32, storageTB: 1, sqlFeatures: ['SSRS'] } },
]

function createWorkload(poolId, overrides = {}) {
  return {
    id: `wl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    poolId,
    name: '',
    appType: '',
    isvProductName: '',
    cores: '',
    ramGB: '',
    storageTB: '',
    databaseCount: 10,
    largestDbGB: 100,
    workloadPattern: 'OLTP',
    haDr: 'None',
    crossDbQueries: false,
    peakCpu: 40,
    sqlFeatures: [],
    compliance: ['None'],
    environment: 'Production',
    ...overrides,
  }
}

function WorkloadForm({ workload, onChange, onRemove }) {
  const update = (field, value) => onChange(workload.id, { ...workload, [field]: value })
  const isISV = workload.appType?.startsWith('isv')

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
      <div className="flex justify-between items-center mb-4">
        <h5 className="font-medium text-gray-700">{workload.name || 'Unnamed Workload'}</h5>
        <button onClick={() => onRemove(workload.id)} className="text-red-500 hover:text-red-700 text-sm">Remove</button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Workload / App Name *</label>
          <input type="text" value={workload.name} onChange={e => update('name', e.target.value)}
            className={`w-full border rounded-md px-3 py-2 text-sm ${!workload.name ? 'border-red-300' : 'border-gray-300'}`} placeholder="e.g. ERP System" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Application Type *</label>
          <select value={workload.appType} onChange={e => update('appType', e.target.value)}
            className={`w-full border rounded-md px-3 py-2 text-sm ${!workload.appType ? 'border-red-300' : 'border-gray-300'}`}>
            <option value="">Select type...</option>
            {APP_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          {workload.appType && (
            <p className="text-xs text-gray-500 mt-1">{APP_TYPES.find(t => t.value === workload.appType)?.description}</p>
          )}
        </div>
        {isISV && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">ISV Product Name</label>
            <input type="text" value={workload.isvProductName} onChange={e => update('isvProductName', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" placeholder="e.g. SAP, Dynamics GP" />
          </div>
        )}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Cores Allocated *</label>
          <input type="number" min="2" max="128" value={workload.cores} onChange={e => update('cores', e.target.value)}
            className={`w-full border rounded-md px-3 py-2 text-sm ${!workload.cores ? 'border-red-300' : 'border-gray-300'}`} placeholder="2-128" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">RAM Allocated (GB) *</label>
          <input type="number" min="4" max="2048" value={workload.ramGB} onChange={e => update('ramGB', e.target.value)}
            className={`w-full border rounded-md px-3 py-2 text-sm ${!workload.ramGB ? 'border-red-300' : 'border-gray-300'}`} placeholder="4-2,048" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Storage Used (TB) *</label>
          <input type="number" min="0.01" max="500" step="0.01" value={workload.storageTB} onChange={e => update('storageTB', e.target.value)}
            className={`w-full border rounded-md px-3 py-2 text-sm ${!workload.storageTB ? 'border-red-300' : 'border-gray-300'}`} placeholder="0.01-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Database Count</label>
          <input type="number" min="1" max="5000" value={workload.databaseCount} onChange={e => update('databaseCount', Number(e.target.value))}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Largest DB Size (GB)</label>
          <input type="number" min="1" max="100000" value={workload.largestDbGB} onChange={e => update('largestDbGB', Number(e.target.value))}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Workload Pattern *</label>
          <select value={workload.workloadPattern} onChange={e => update('workloadPattern', e.target.value)}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
            {WORKLOAD_PATTERNS.map(w => <option key={w} value={w}>{w}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">HA/DR Configuration</label>
          <select value={workload.haDr} onChange={e => update('haDr', e.target.value)}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
            {HA_DR_OPTIONS.map(h => <option key={h} value={h}>{h}</option>)}
          </select>
        </div>
        <div className="flex items-center">
          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input type="checkbox" checked={workload.crossDbQueries} onChange={e => update('crossDbQueries', e.target.checked)}
              className="w-4 h-4 text-[#0078D4] rounded" />
            Cross-Database Queries
          </label>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Peak CPU Utilization: {workload.peakCpu}%
          </label>
          <input type="range" min="0" max="100" value={workload.peakCpu} onChange={e => update('peakCpu', Number(e.target.value))}
            className="w-full accent-[#0078D4]" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Environment *</label>
          <select value={workload.environment} onChange={e => update('environment', e.target.value)}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
            {ENVIRONMENTS.map(env => <option key={env} value={env}>{env}</option>)}
          </select>
        </div>
        <div className="lg:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">SQL Features Used</label>
          <div className="flex flex-wrap gap-1.5">
            {SQL_FEATURES.map(f => (
              <button key={f} type="button"
                onClick={() => {
                  const feats = workload.sqlFeatures.includes(f)
                    ? workload.sqlFeatures.filter(x => x !== f)
                    : [...workload.sqlFeatures, f]
                  update('sqlFeatures', feats)
                }}
                className={`px-2 py-1 text-xs rounded-md border font-medium transition-colors
                  ${workload.sqlFeatures.includes(f) ? 'bg-[#0078D4] text-white border-[#0078D4]' : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Compliance Requirements</label>
          <div className="flex flex-wrap gap-1.5">
            {COMPLIANCE_OPTIONS.map(c => (
              <button key={c} type="button"
                onClick={() => {
                  let comps
                  if (c === 'None') {
                    comps = ['None']
                  } else {
                    comps = workload.compliance.includes(c)
                      ? workload.compliance.filter(x => x !== c)
                      : [...workload.compliance.filter(x => x !== 'None'), c]
                    if (!comps.length) comps = ['None']
                  }
                  update('compliance', comps)
                }}
                className={`px-2 py-1 text-xs rounded-md border font-medium transition-colors
                  ${workload.compliance.includes(c) ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Step2_Workloads({ state, dispatch, onNext, onBack }) {
  const [workloadsByPool, setWorkloadsByPool] = useState(() => {
    if (state.workloads.length > 0) {
      const grouped = {}
      state.pools.forEach(p => { grouped[p.id] = [] })
      state.workloads.forEach(w => {
        if (grouped[w.poolId]) grouped[w.poolId].push(w)
      })
      return grouped
    }
    const init = {}
    state.pools.forEach(p => { init[p.id] = [createWorkload(p.id)] })
    return init
  })
  const [expandedPools, setExpandedPools] = useState(() => {
    const init = {}
    state.pools.forEach(p => { init[p.id] = true })
    return init
  })
  const [errors, setErrors] = useState([])

  const togglePool = (id) => setExpandedPools(prev => ({ ...prev, [id]: !prev[id] }))

  const addWorkload = (poolId, overrides = {}) => {
    setWorkloadsByPool(prev => ({
      ...prev,
      [poolId]: [...(prev[poolId] || []), createWorkload(poolId, overrides)],
    }))
  }

  const updateWorkload = (wlId, updated) => {
    setWorkloadsByPool(prev => {
      const next = {}
      for (const pid in prev) {
        next[pid] = prev[pid].map(w => (w.id === wlId ? updated : w))
      }
      return next
    })
  }

  const removeWorkload = (wlId) => {
    setWorkloadsByPool(prev => {
      const next = {}
      for (const pid in prev) {
        next[pid] = prev[pid].filter(w => w.id !== wlId)
      }
      return next
    })
  }

  const allWorkloads = Object.values(workloadsByPool).flat()

  const validate = () => {
    const errs = []
    if (allWorkloads.length === 0) errs.push('At least one workload is required')
    allWorkloads.forEach((w, i) => {
      const label = w.name || `Workload ${i + 1}`
      if (!w.name) errs.push(`${label}: Name is required`)
      if (!w.appType) errs.push(`${label}: Application type is required`)
      if (!w.cores) errs.push(`${label}: Cores is required`)
      if (!w.ramGB) errs.push(`${label}: RAM is required`)
      if (!w.storageTB) errs.push(`${label}: Storage is required`)
    })
    return errs
  }

  const handleNext = () => {
    const errs = validate()
    if (errs.length) { setErrors(errs); return }
    setErrors([])
    const clean = allWorkloads.map(w => ({
      ...w,
      cores: Number(w.cores),
      ramGB: Number(w.ramGB),
      storageTB: Number(w.storageTB),
      databaseCount: Number(w.databaseCount),
      largestDbGB: Number(w.largestDbGB),
      peakCpu: Number(w.peakCpu),
    }))
    dispatch({ type: 'SET_WORKLOADS', payload: clean })
    onNext()
  }

  return (
    <div className="space-y-6">
      {state.pools.map(pool => {
        const poolWorkloads = workloadsByPool[pool.id] || []
        const allocatedCores = poolWorkloads.reduce((s, w) => s + (Number(w.cores) || 0), 0)
        const unallocated = pool.totalCores - allocatedCores
        const overAllocated = allocatedCores > pool.totalCores

        return (
          <InputCard key={pool.id}>
            <button onClick={() => togglePool(pool.id)} className="w-full flex justify-between items-center text-left">
              <div>
                <h3 className="text-lg font-semibold text-gray-800">{pool.edition} Pool</h3>
                <p className="text-sm text-gray-500">{pool.totalCores} cores | {pool.serverCount} servers | {pool.totalStorageTB} TB</p>
              </div>
              <span className="text-gray-400 text-xl">{expandedPools[pool.id] ? '−' : '+'}</span>
            </button>

            {expandedPools[pool.id] && (
              <div className="mt-4 space-y-4">
                <div className={`text-sm px-3 py-2 rounded-md ${overAllocated ? 'bg-red-50 text-red-700' : unallocated > 0 ? 'bg-amber-50 text-amber-700' : 'bg-green-50 text-green-700'}`}>
                  <span className="font-mono">
                    {pool.edition} Pool — {pool.totalCores} cores total | Allocated: {allocatedCores} cores
                    {overAllocated && ` | Over-allocated by ${Math.abs(unallocated)} cores`}
                    {!overAllocated && unallocated > 0 && ` | Unallocated: ${unallocated} cores`}
                    {unallocated === 0 && !overAllocated && ` | Fully allocated`}
                  </span>
                  {!overAllocated && unallocated > pool.totalCores * 0.3 && (
                    <p className="mt-1 text-xs">Are there additional workloads on these servers?</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <span className="text-xs text-gray-500 self-center mr-1">Quick Add:</span>
                  {QUICK_TEMPLATES.map(t => (
                    <button key={t.label} onClick={() => addWorkload(pool.id, { ...t.defaults, name: t.label })}
                      className="px-2.5 py-1 text-xs font-medium bg-blue-50 text-[#0078D4] border border-blue-200 rounded-md hover:bg-blue-100 transition-colors">
                      {t.label}
                    </button>
                  ))}
                </div>

                {poolWorkloads.map(wl => (
                  <WorkloadForm key={wl.id} workload={wl} onChange={updateWorkload} onRemove={removeWorkload} />
                ))}

                <button onClick={() => addWorkload(pool.id)}
                  className="w-full px-4 py-2 text-sm font-medium text-[#0078D4] border border-dashed border-[#0078D4] rounded-lg hover:bg-blue-50 transition-colors">
                  + Add Workload to {pool.edition} Pool
                </button>
              </div>
            )}
          </InputCard>
        )
      })}

      {errors.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <ul className="text-sm text-red-700 space-y-1">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}

      <div className="flex justify-between">
        <button onClick={onBack} className="px-6 py-2.5 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors">
          &larr; Back
        </button>
        <button onClick={handleNext} className="px-6 py-2.5 bg-[#0078D4] text-white rounded-lg font-medium hover:bg-[#106EBE] transition-colors shadow-sm">
          Next: Recommendations &rarr;
        </button>
      </div>
    </div>
  )
}
