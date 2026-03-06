import { formatCurrency, formatPercent, formatNumber } from '../../logic/formatCurrency'
import InputCard from '../shared/InputCard'
import TCOComparisonChart from '../charts/TCOComparisonChart'
import ROITimelineChart from '../charts/ROITimelineChart'
import CostBreakdownPie from '../charts/CostBreakdownPie'
import SavingsSummaryCard from '../charts/SavingsSummaryCard'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts'

const LANDING_ZONE_COLORS = {
  'SQL Server on Azure VM (IaaS)': '#605E5C',
  'Azure SQL Managed Instance — General Purpose': '#0078D4',
  'Azure SQL Managed Instance — Business Critical': '#004578',
  'Azure SQL Database — General Purpose (Provisioned)': '#50E6FF',
  'Azure SQL Database — General Purpose (Serverless)': '#83C9F4',
  'Azure SQL Database — Business Critical': '#005A9E',
  'Azure SQL Database — Hyperscale': '#2B88D8',
}

function generateExecutiveSummary(state) {
  const { customer, pools, workloads, recommendations, tcoResults } = state
  if (!tcoResults) return ''

  const totalCores = pools.reduce((s, p) => s + (p.totalCores || 0), 0)
  const totalTB = pools.reduce((s, p) => s + p.totalStorageTB, 0)
  const cur = customer.currency

  // Landing zone mix
  const mix = {}
  recommendations.forEach(r => {
    const t = (r.manualOverride || r.target).label
    if (!mix[t]) mix[t] = { count: 0, vCores: 0 }
    mix[t].count++
    mix[t].vCores += r.vCores
  })

  const mixLines = Object.entries(mix)
    .map(([label, d]) => `  - ${d.count} workload${d.count > 1 ? 's' : ''} -> ${label} (${d.vCores} vCores)`)
    .join('\n')

  const isvFlags = recommendations.filter(r => r.flags.length > 0)
  const isvNote = isvFlags.length > 0
    ? `\n\nAction Required: ${isvFlags.length} workload${isvFlags.length > 1 ? 's' : ''} require${isvFlags.length === 1 ? 's' : ''} ISV vendor verification for Azure certification before finalizing target architecture.`
    : ''

  const pricingNote = customer.ahbEligible ? 'Azure Hybrid Benefit' : customer.pricingModel

  return `Migrating ${customer.name}'s ${workloads.length} SQL Server workload${workloads.length > 1 ? 's' : ''} (${formatNumber(totalCores)} cores across ${pools.length} license pool${pools.length > 1 ? 's' : ''}, ${totalTB.toFixed(1)} TB storage) to Azure is projected to reduce infrastructure costs by ${formatPercent(tcoResults.summary.savingsPercent)} over 3 years, saving approximately ${formatCurrency(tcoResults.summary.savings3Yr, cur)}.

The recommended landing zones:
${mixLines}

With ${pricingNote} and ${customer.pricingModel}, ${customer.name} achieves payback in ${tcoResults.paybackMonth} months with an ROI of ${Math.round(tcoResults.roi)}%.${isvNote}`
}

export default function Step5_BusinessCase({ state, dispatch, onNext, onBack }) {
  const tco = state.tcoResults
  if (!tco) return <div className="text-center py-12 text-gray-400">No TCO data available. Please go back to Step 4.</div>

  const cur = state.customer.currency
  const pricingSource = tco.summary.pricingSource

  // Landing zone pie data
  const lzMix = {}
  state.recommendations.forEach(r => {
    const t = (r.manualOverride || r.target).label
    if (!lzMix[t]) lzMix[t] = { count: 0, vCores: 0 }
    lzMix[t].count++
    lzMix[t].vCores += r.vCores
  })
  const lzPieData = Object.entries(lzMix).map(([name, d]) => ({ name: `${name} (${d.count})`, value: d.count, vCores: d.vCores }))

  return (
    <div className="space-y-6" id="business-case-content">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-gray-800">Business Case: {state.customer.name}</h2>
        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium ${
          pricingSource === 'live' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
        }`}>
          <span className={`w-2 h-2 rounded-full ${pricingSource === 'live' ? 'bg-green-500' : 'bg-amber-500'}`} />
          {pricingSource === 'live' ? 'Live Azure pricing' : 'Fallback pricing'}
        </div>
      </div>

      <SavingsSummaryCard
        summary={tco.summary}
        paybackMonth={tco.paybackMonth}
        roi={tco.roi}
        migrationInvestment={tco.migrationInvestment}
        currency={cur}
      />

      <InputCard>
        <TCOComparisonChart
          onPremBreakdown={tco.onPremBreakdown}
          azureBreakdown={tco.azureBreakdown}
          onPrem3YrTotal={tco.summary.onPrem3YrTotal}
          azure3YrTotal={tco.summary.azure3YrTotal}
          currency={cur}
        />
      </InputCard>

      <InputCard>
        <ROITimelineChart monthly={tco.monthly} paybackMonth={tco.paybackMonth} currency={cur} />
      </InputCard>

      <InputCard>
        <CostBreakdownPie
          onPremBreakdown={tco.onPremBreakdown}
          azureBreakdown={tco.azureBreakdown}
          onPrem3YrTotal={tco.summary.onPrem3YrTotal}
          azure3YrTotal={tco.summary.azure3YrTotal}
          currency={cur}
        />
      </InputCard>

      <InputCard>
        <h4 className="text-sm font-semibold text-gray-700 mb-3">Landing Zone Distribution</h4>
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie data={lzPieData} dataKey="value" cx="50%" cy="50%" outerRadius={100} paddingAngle={3} label={({ name }) => name}>
              {lzPieData.map((entry, i) => {
                const baseName = entry.name.replace(/\s*\(\d+\)/, '')
                return <Cell key={i} fill={LANDING_ZONE_COLORS[baseName] || Object.values(LANDING_ZONE_COLORS)[i % 7]} />
              })}
            </Pie>
            <Tooltip formatter={(value, name) => [`${value} workload${value > 1 ? 's' : ''}`, name]} />
          </PieChart>
        </ResponsiveContainer>
      </InputCard>

      <InputCard>
        <div className="bg-blue-50 rounded-lg p-6">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-2xl font-bold text-[#107C10]">{Math.round(tco.roi)}%</span>
            <span className="text-sm text-gray-600">Return on Investment</span>
          </div>
          <div className="text-sm text-gray-600 space-y-1">
            <p>Migration Investment: {formatCurrency(tco.migrationInvestment, cur)} (professional services + tooling)</p>
            <p>3-Year Net Savings: {formatCurrency(tco.summary.savings3Yr - tco.migrationInvestment, cur)}</p>
          </div>
        </div>
      </InputCard>

      <InputCard title="Executive Summary">
        <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-line leading-relaxed">
          {generateExecutiveSummary(state)}
        </div>
      </InputCard>

      <div className="flex justify-between">
        <button onClick={onBack} className="px-6 py-2.5 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors">
          &larr; Back
        </button>
        <button onClick={onNext} className="px-6 py-2.5 bg-[#0078D4] text-white rounded-lg font-medium hover:bg-[#106EBE] transition-colors shadow-sm">
          Next: Next Steps &rarr;
        </button>
      </div>
    </div>
  )
}
