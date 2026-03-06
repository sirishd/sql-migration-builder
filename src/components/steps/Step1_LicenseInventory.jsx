import { useState, useRef } from 'react'
import Papa from 'papaparse'
import InputCard from '../shared/InputCard'
import Tooltip from '../shared/Tooltip'

const AZURE_REGIONS = [
  { value: 'eastus', label: 'East US' },
  { value: 'eastus2', label: 'East US 2' },
  { value: 'westus', label: 'West US' },
  { value: 'westus2', label: 'West US 2' },
  { value: 'westus3', label: 'West US 3' },
  { value: 'centralus', label: 'Central US' },
  { value: 'northcentralus', label: 'North Central US' },
  { value: 'southcentralus', label: 'South Central US' },
  { value: 'westeurope', label: 'West Europe' },
  { value: 'northeurope', label: 'North Europe' },
  { value: 'uksouth', label: 'UK South' },
  { value: 'ukwest', label: 'UK West' },
  { value: 'francecentral', label: 'France Central' },
  { value: 'germanywestcentral', label: 'Germany West Central' },
  { value: 'swedencentral', label: 'Sweden Central' },
  { value: 'canadacentral', label: 'Canada Central' },
  { value: 'canadaeast', label: 'Canada East' },
  { value: 'australiaeast', label: 'Australia East' },
  { value: 'australiasoutheast', label: 'Australia Southeast' },
  { value: 'japaneast', label: 'Japan East' },
  { value: 'japanwest', label: 'Japan West' },
  { value: 'southeastasia', label: 'Southeast Asia' },
  { value: 'eastasia', label: 'East Asia' },
  { value: 'koreacentral', label: 'Korea Central' },
  { value: 'centralindia', label: 'Central India' },
  { value: 'brazilsouth', label: 'Brazil South' },
  { value: 'southafricanorth', label: 'South Africa North' },
  { value: 'uaenorth', label: 'UAE North' },
  { value: 'qatarcentral', label: 'Qatar Central' },
  { value: 'norwayeast', label: 'Norway East' },
]

const EDITIONS = ['Enterprise', 'Standard', 'Developer', 'Express', 'Web', 'CAL (per-user/device)']
const SQL_VERSIONS = ['2008', '2008 R2', '2012', '2014', '2016', '2017', '2019', '2022']
const SA_OPTIONS = ['Active SA', 'Expired SA', 'No SA']
const STORAGE_TYPES = ['HDD', 'SSD', 'Premium SSD/NVMe']
const CURRENCIES = ['USD', 'EUR', 'GBP', 'AUD', 'CAD', 'JPY', 'INR', 'BRL']
const PRICING_MODELS = ['Pay-as-you-go', '1-year RI', '3-year RI']

const PRESETS = {
  small: {
    label: 'Small Business',
    pools: [{ edition: 'Standard', totalCores: 16, serverCount: 2, totalRamGB: 64, totalStorageTB: 1, versions: ['2019'], saCoverage: 'Active SA', storageType: 'SSD' }],
  },
  mid: {
    label: 'Mid-Market',
    pools: [
      { edition: 'Enterprise', totalCores: 64, serverCount: 4, totalRamGB: 256, totalStorageTB: 8, versions: ['2019'], saCoverage: 'Active SA', storageType: 'SSD' },
      { edition: 'Standard', totalCores: 32, serverCount: 2, totalRamGB: 128, totalStorageTB: 4, versions: ['2019'], saCoverage: 'Active SA', storageType: 'SSD' },
    ],
  },
  enterprise: {
    label: 'Enterprise',
    pools: [
      { edition: 'Enterprise', totalCores: 256, serverCount: 16, totalRamGB: 1024, totalStorageTB: 32, versions: ['2019', '2022'], saCoverage: 'Active SA', storageType: 'Premium SSD/NVMe' },
      { edition: 'Standard', totalCores: 128, serverCount: 8, totalRamGB: 512, totalStorageTB: 16, versions: ['2019'], saCoverage: 'Active SA', storageType: 'SSD' },
      { edition: 'Developer', totalCores: 32, serverCount: 4, totalRamGB: 128, totalStorageTB: 4, versions: ['2022'], saCoverage: 'No SA', storageType: 'SSD' },
    ],
  },
}

function createPool(overrides = {}) {
  return {
    id: `pool_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    edition: '',
    totalCores: '',
    calCount: '',
    versions: ['2019'],
    saCoverage: 'Active SA',
    serverCount: '',
    totalRamGB: '',
    totalStorageTB: '',
    storageType: 'SSD',
    ...overrides,
  }
}

function PoolForm({ pool, onChange, onRemove, index }) {
  const isCAL = pool.edition === 'CAL (per-user/device)'

  const update = (field, value) => onChange(pool.id, { ...pool, [field]: value })

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg p-5 relative">
      <div className="flex justify-between items-center mb-4">
        <h4 className="font-semibold text-gray-700">License Pool {index + 1} {pool.edition && `— ${pool.edition}`}</h4>
        <button onClick={() => onRemove(pool.id)} className="text-red-500 hover:text-red-700 text-sm font-medium">Remove</button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">SQL Server Edition *</label>
          <select value={pool.edition} onChange={e => update('edition', e.target.value)}
            className={`w-full border rounded-md px-3 py-2 text-sm ${!pool.edition ? 'border-red-300' : 'border-gray-300'}`}>
            <option value="">Select edition...</option>
            {EDITIONS.map(e => <option key={e} value={e}>{e}</option>)}
          </select>
        </div>

        {isCAL ? (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                CAL Count *
                <Tooltip text="Number of Client Access Licenses"><span className="ml-1 text-gray-400 cursor-help">?</span></Tooltip>
              </label>
              <input type="number" min="0" max="50000" value={pool.calCount} onChange={e => update('calCount', e.target.value)}
                className={`w-full border rounded-md px-3 py-2 text-sm ${!pool.calCount ? 'border-red-300' : 'border-gray-300'}`} placeholder="0-50,000" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Approx. Server Cores
                <Tooltip text="CAL-licensed servers still use hardware cores"><span className="ml-1 text-gray-400 cursor-help">?</span></Tooltip>
              </label>
              <input type="number" min="0" max="10000" value={pool.totalCores} onChange={e => update('totalCores', e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" placeholder="Optional" />
            </div>
          </>
        ) : (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Total Licensed Cores *</label>
            <input type="number" min="0" max="10000" value={pool.totalCores} onChange={e => update('totalCores', e.target.value)}
              className={`w-full border rounded-md px-3 py-2 text-sm ${!pool.totalCores ? 'border-red-300' : 'border-gray-300'}`} placeholder="0-10,000" />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">SQL Server Version(s) *</label>
          <div className="flex flex-wrap gap-1.5">
            {SQL_VERSIONS.map(v => (
              <button key={v} type="button"
                onClick={() => {
                  const vers = pool.versions.includes(v) ? pool.versions.filter(x => x !== v) : [...pool.versions, v]
                  update('versions', vers.length ? vers : pool.versions)
                }}
                className={`px-2 py-1 text-xs rounded-md border font-medium transition-colors
                  ${pool.versions.includes(v) ? 'bg-[#0078D4] text-white border-[#0078D4]' : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">SA Coverage *</label>
          <select value={pool.saCoverage} onChange={e => update('saCoverage', e.target.value)}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
            {SA_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Physical Servers *</label>
          <input type="number" min="1" max="500" value={pool.serverCount} onChange={e => update('serverCount', e.target.value)}
            className={`w-full border rounded-md px-3 py-2 text-sm ${!pool.serverCount ? 'border-red-300' : 'border-gray-300'}`} placeholder="1-500" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Total RAM (GB) *</label>
          <input type="number" min="4" max="100000" value={pool.totalRamGB} onChange={e => update('totalRamGB', e.target.value)}
            className={`w-full border rounded-md px-3 py-2 text-sm ${!pool.totalRamGB ? 'border-red-300' : 'border-gray-300'}`} placeholder="4-100,000" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Total Storage (TB) *</label>
          <input type="number" min="0.1" max="5000" step="0.1" value={pool.totalStorageTB} onChange={e => update('totalStorageTB', e.target.value)}
            className={`w-full border rounded-md px-3 py-2 text-sm ${!pool.totalStorageTB ? 'border-red-300' : 'border-gray-300'}`} placeholder="0.1-5,000" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Storage Type *</label>
          <select value={pool.storageType} onChange={e => update('storageType', e.target.value)}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
            {STORAGE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>
    </div>
  )
}

export default function Step1_LicenseInventory({ state, dispatch, onNext }) {
  const [pools, setPools] = useState(
    state.pools.length > 0 ? state.pools : [createPool()]
  )
  const [customer, setCustomer] = useState(state.customer)
  const [errors, setErrors] = useState([])
  const [csvPreview, setCsvPreview] = useState(null)
  const fileRef = useRef()

  const updateCustomer = (field, value) => {
    setCustomer(prev => ({ ...prev, [field]: value }))
  }

  const updatePool = (id, updated) => {
    setPools(prev => prev.map(p => (p.id === id ? updated : p)))
  }

  const removePool = (id) => {
    if (pools.length > 1) setPools(prev => prev.filter(p => p.id !== id))
  }

  const addPool = () => setPools(prev => [...prev, createPool()])

  const applyPreset = (key) => {
    const preset = PRESETS[key]
    setPools(preset.pools.map(p => createPool(p)))
  }

  const handleCsvImport = (e) => {
    const file = e.target.files[0]
    if (!file) return
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setCsvPreview(results.data)
      },
    })
    e.target.value = ''
  }

  const confirmCsvImport = () => {
    const imported = csvPreview.map(row => createPool({
      edition: row.edition || row.Edition || '',
      totalCores: row.totalCores || row.cores || row.Cores || '',
      calCount: row.calCount || row.CALs || '',
      versions: (row.versions || row.Version || '2019').split(',').map(v => v.trim()),
      saCoverage: row.saCoverage || row.SA || 'Active SA',
      serverCount: row.serverCount || row.servers || row.Servers || '',
      totalRamGB: row.totalRamGB || row.RAM || row.ram || '',
      totalStorageTB: row.totalStorageTB || row.storage || row.Storage || '',
      storageType: row.storageType || row.StorageType || 'SSD',
    }))
    setPools(imported)
    setCsvPreview(null)
  }

  const validate = () => {
    const errs = []
    if (!customer.name.trim()) errs.push('Customer name is required')
    pools.forEach((p, i) => {
      const label = `Pool ${i + 1}`
      if (!p.edition) errs.push(`${label}: Edition is required`)
      const isCAL = p.edition === 'CAL (per-user/device)'
      if (isCAL && !p.calCount) errs.push(`${label}: CAL count is required`)
      if (!isCAL && !p.totalCores) errs.push(`${label}: Total cores is required`)
      if (!p.serverCount) errs.push(`${label}: Server count is required`)
      if (!p.totalRamGB) errs.push(`${label}: RAM is required`)
      if (!p.totalStorageTB) errs.push(`${label}: Storage is required`)
    })
    return errs
  }

  const handleNext = () => {
    const errs = validate()
    if (errs.length) {
      setErrors(errs)
      return
    }
    setErrors([])
    const cleanPools = pools.map(p => ({
      ...p,
      totalCores: Number(p.totalCores) || 0,
      calCount: p.edition === 'CAL (per-user/device)' ? Number(p.calCount) || 0 : null,
      serverCount: Number(p.serverCount),
      totalRamGB: Number(p.totalRamGB),
      totalStorageTB: Number(p.totalStorageTB),
    }))
    dispatch({ type: 'SET_CUSTOMER', payload: customer })
    dispatch({ type: 'SET_POOLS', payload: cleanPools })
    onNext()
  }

  const totalCores = pools.reduce((s, p) => s + (Number(p.totalCores) || 0), 0)
  const totalServers = pools.reduce((s, p) => s + (Number(p.serverCount) || 0), 0)
  const totalStorage = pools.reduce((s, p) => s + (Number(p.totalStorageTB) || 0), 0)

  return (
    <div className="space-y-6">
      <InputCard title="Global Settings">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Customer Name *</label>
            <input type="text" value={customer.name} onChange={e => updateCustomer('name', e.target.value)}
              className={`w-full border rounded-md px-3 py-2 text-sm ${!customer.name.trim() ? 'border-red-300' : 'border-gray-300'}`} placeholder="Acme Corp" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Azure Region *</label>
            <select value={customer.region} onChange={e => updateCustomer('region', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
              {AZURE_REGIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Pricing Model *</label>
            <select value={customer.pricingModel} onChange={e => updateCustomer('pricingModel', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
              {PRICING_MODELS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Currency *</label>
            <select value={customer.currency} onChange={e => updateCustomer('currency', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
              {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input type="checkbox" checked={customer.ahbEligible} onChange={e => updateCustomer('ahbEligible', e.target.checked)}
                className="w-4 h-4 text-[#0078D4] rounded" />
              Azure Hybrid Benefit Eligible
            </label>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input type="checkbox" checked={customer.saActive} onChange={e => updateCustomer('saActive', e.target.checked)}
                className="w-4 h-4 text-[#0078D4] rounded" />
              Active Software Assurance
            </label>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              EA/CSP Discount %
              <Tooltip text="Enterprise Agreement or Cloud Solution Provider negotiated discount"><span className="ml-1 text-gray-400 cursor-help">?</span></Tooltip>
            </label>
            <input type="number" min="0" max="40" value={customer.eaDiscount} onChange={e => updateCustomer('eaDiscount', Number(e.target.value))}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
          </div>
        </div>
      </InputCard>

      <InputCard title="License Pools">
        <div className="flex flex-wrap gap-2 mb-4">
          <span className="text-sm text-gray-500 self-center mr-2">Quick Start:</span>
          {Object.entries(PRESETS).map(([key, preset]) => (
            <button key={key} onClick={() => applyPreset(key)}
              className="px-3 py-1.5 text-xs font-medium bg-blue-50 text-[#0078D4] border border-blue-200 rounded-md hover:bg-blue-100 transition-colors">
              {preset.label}
            </button>
          ))}
          <span className="text-gray-300 mx-1">|</span>
          <button onClick={() => fileRef.current?.click()}
            className="px-3 py-1.5 text-xs font-medium bg-gray-50 text-gray-600 border border-gray-200 rounded-md hover:bg-gray-100 transition-colors">
            Import CSV
          </button>
          <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleCsvImport} />
        </div>

        {csvPreview && (
          <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <h4 className="font-medium text-yellow-800 mb-2">CSV Preview — {csvPreview.length} pools found</h4>
            <div className="overflow-x-auto">
              <table className="text-xs w-full">
                <thead><tr className="text-left text-gray-500">
                  {Object.keys(csvPreview[0] || {}).map(k => <th key={k} className="pr-3 pb-1">{k}</th>)}
                </tr></thead>
                <tbody>{csvPreview.slice(0, 5).map((row, i) => (
                  <tr key={i}>{Object.values(row).map((v, j) => <td key={j} className="pr-3 py-0.5">{v}</td>)}</tr>
                ))}</tbody>
              </table>
            </div>
            <div className="flex gap-2 mt-3">
              <button onClick={confirmCsvImport} className="px-3 py-1.5 bg-[#0078D4] text-white text-xs rounded-md">Confirm Import</button>
              <button onClick={() => setCsvPreview(null)} className="px-3 py-1.5 bg-gray-200 text-gray-700 text-xs rounded-md">Cancel</button>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {pools.map((pool, i) => (
            <PoolForm key={pool.id} pool={pool} index={i} onChange={updatePool} onRemove={removePool} />
          ))}
        </div>

        <button onClick={addPool}
          className="mt-4 px-4 py-2 text-sm font-medium text-[#0078D4] border border-dashed border-[#0078D4] rounded-lg hover:bg-blue-50 transition-colors w-full">
          + Add License Pool
        </button>
      </InputCard>

      <div className="bg-white rounded-lg shadow-sm px-6 py-3 flex items-center justify-between text-sm text-gray-600">
        <div className="flex gap-6">
          <span>Total cores: <strong>{totalCores}</strong></span>
          <span>Total servers: <strong>{totalServers}</strong></span>
          <span>Total storage: <strong>{totalStorage.toFixed(1)} TB</strong></span>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <ul className="text-sm text-red-700 space-y-1">
            {errors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </div>
      )}

      <div className="flex justify-end">
        <button onClick={handleNext}
          className="px-6 py-2.5 bg-[#0078D4] text-white rounded-lg font-medium hover:bg-[#106EBE] transition-colors shadow-sm">
          Next: Workloads &rarr;
        </button>
      </div>
    </div>
  )
}
