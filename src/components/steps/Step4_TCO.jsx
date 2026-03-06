import { useState, useEffect } from 'react'
import { fetchAllPricing, getFallbackPricing } from '../../services/azurePricingApi'
import { resolveVmSku } from '../../services/skuResolver'
import { calculateTCO } from '../../logic/calculateTCO'
import { formatCurrency, formatPercent } from '../../logic/formatCurrency'
import InputCard from '../shared/InputCard'

export default function Step4_TCO({ state, dispatch, onNext, onBack }) {
  const [loading, setLoading] = useState(true)
  const [tcoResults, setTcoResults] = useState(null)
  const [pricingSource, setPricingSource] = useState(null)

  useEffect(() => {
    async function loadPricing() {
      setLoading(true)
      try {
        // Determine which VM SKUs we need
        const vmSkus = state.recommendations
          .filter(r => (r.manualOverride || r.target).family === 'vm')
          .map(r => {
            const wl = state.workloads.find(w => w.id === r.workloadId)
            return wl ? resolveVmSku(wl.cores, wl.ramGB) : null
          })
          .filter(Boolean)

        const pricingData = await fetchAllPricing(state.customer.region, state.customer.currency, vmSkus)
        dispatch({ type: 'SET_PRICING_DATA', payload: pricingData })

        const results = calculateTCO(state.workloads, state.pools, state.recommendations, pricingData, state.customer)
        setTcoResults(results)
        dispatch({ type: 'SET_TCO_RESULTS', payload: results })
        setPricingSource(pricingData.source)
      } catch (err) {
        console.error('Pricing fetch failed, using fallback:', err)
        const fallback = getFallbackPricing()
        dispatch({ type: 'SET_PRICING_DATA', payload: fallback })
        const results = calculateTCO(state.workloads, state.pools, state.recommendations, fallback, state.customer)
        setTcoResults(results)
        dispatch({ type: 'SET_TCO_RESULTS', payload: results })
        setPricingSource('fallback')
      } finally {
        setLoading(false)
      }
    }
    loadPricing()
  }, [state.workloads, state.pools, state.recommendations, state.customer.region, state.customer.currency])

  if (loading) {
    return (
      <div className="text-center py-20">
        <div className="inline-block w-8 h-8 border-4 border-[#0078D4] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-gray-600">Fetching latest Azure pricing...</p>
        <p className="text-sm text-gray-400 mt-1">This may take a few seconds</p>
      </div>
    )
  }

  if (!tcoResults) return null

  const { summary, onPremBreakdown, azureBreakdown, perWorkload } = tcoResults
  const cur = state.customer.currency

  return (
    <div className="space-y-6">
      {pricingSource && (
        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium ${
          pricingSource === 'live' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
        }`}>
          <span className={`w-2 h-2 rounded-full ${pricingSource === 'live' ? 'bg-green-500' : 'bg-amber-500'}`} />
          {pricingSource === 'live'
            ? `Live Azure pricing as of ${new Date(tcoResults.summary.pricingDate).toLocaleDateString()}`
            : `Fallback pricing from ${tcoResults.summary.pricingDate} — live API unavailable`
          }
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow-md p-5 text-center">
          <p className="text-sm text-gray-500 mb-1">3-Year On-Premises</p>
          <p className="text-2xl font-bold text-[#605E5C]">{formatCurrency(summary.onPrem3YrTotal, cur, true)}</p>
        </div>
        <div className="bg-white rounded-lg shadow-md p-5 text-center">
          <p className="text-sm text-gray-500 mb-1">3-Year Azure</p>
          <p className="text-2xl font-bold text-[#0078D4]">{formatCurrency(summary.azure3YrTotal, cur, true)}</p>
        </div>
        <div className="bg-white rounded-lg shadow-md p-5 text-center">
          <p className="text-sm text-gray-500 mb-1">3-Year Savings</p>
          <p className={`text-2xl font-bold ${summary.savings3Yr >= 0 ? 'text-[#107C10]' : 'text-red-600'}`}>
            {formatCurrency(summary.savings3Yr, cur, true)}
          </p>
        </div>
        <div className="bg-white rounded-lg shadow-md p-5 text-center">
          <p className="text-sm text-gray-500 mb-1">Cost Reduction</p>
          <p className={`text-2xl font-bold ${summary.savingsPercent >= 0 ? 'text-[#107C10]' : 'text-red-600'}`}>
            {formatPercent(summary.savingsPercent)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <InputCard title="On-Premises Cost Breakdown (3-Year)">
          <div className="space-y-2">
            {[
              ['Hardware', onPremBreakdown.hardware],
              ['Storage', onPremBreakdown.storage],
              ['Networking', onPremBreakdown.networking],
              ['Data Center', onPremBreakdown.dataCenter],
              ['SQL Server Licenses', onPremBreakdown.sqlLicenses],
              ['Windows Server Licenses', onPremBreakdown.windowsLicenses],
              ['OS Management', onPremBreakdown.osManagement],
              ['DBA Labor', onPremBreakdown.dbaLabor],
              ['HA/DR Overhead', onPremBreakdown.haDrOverhead],
              ['Backup Infrastructure', onPremBreakdown.backupInfra],
              ['Security & Compliance', onPremBreakdown.securityCompliance],
              ['Downtime Cost', onPremBreakdown.downtimeCost],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between text-sm">
                <span className="text-gray-600">{label}</span>
                <span className="font-medium text-gray-800">{formatCurrency(value, cur)}</span>
              </div>
            ))}
            <div className="border-t pt-2 mt-2 flex justify-between font-semibold">
              <span>Total</span>
              <span className="text-[#605E5C]">{formatCurrency(summary.onPrem3YrTotal, cur)}</span>
            </div>
          </div>
        </InputCard>

        <InputCard title="Azure Cost Breakdown (3-Year)">
          <div className="space-y-2">
            {[
              ['Compute', azureBreakdown.compute],
              ['Storage', azureBreakdown.storage],
              ['Backup (PITR)', azureBreakdown.backup],
              ['Monitoring', azureBreakdown.monitoring],
              ['Networking (Egress)', azureBreakdown.networking],
              ['Azure Defender', azureBreakdown.securityDefender],
              ['DBA Labor (Reduced)', azureBreakdown.dbaLabor],
              ['Downtime Cost (Reduced)', azureBreakdown.downtimeCost],
              ['Reservation Savings', azureBreakdown.reservationSavings],
              ['Azure Hybrid Benefit', azureBreakdown.ahbSavings],
              ['EA/CSP Discount', azureBreakdown.eaDiscount],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between text-sm">
                <span className="text-gray-600">{label}</span>
                <span className={`font-medium ${value < 0 ? 'text-[#107C10]' : 'text-gray-800'}`}>
                  {formatCurrency(value, cur)}
                </span>
              </div>
            ))}
            <div className="border-t pt-2 mt-2 flex justify-between font-semibold">
              <span>Total</span>
              <span className="text-[#0078D4]">{formatCurrency(summary.azure3YrTotal, cur)}</span>
            </div>
          </div>
        </InputCard>
      </div>

      <InputCard title="Per-Workload Comparison">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b-2 border-gray-200 text-left">
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Workload</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Target</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase text-right">On-Prem (3yr)</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase text-right">Azure (3yr)</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase text-right">Savings</th>
              </tr>
            </thead>
            <tbody>
              {perWorkload.map((pw, i) => (
                <tr key={i} className="border-b border-gray-100">
                  <td className="px-4 py-2 text-sm font-medium text-gray-800">{pw.name}</td>
                  <td className="px-4 py-2 text-sm text-[#0078D4]">{pw.target}</td>
                  <td className="px-4 py-2 text-sm text-right text-gray-600">{formatCurrency(pw.onPrem3Yr, cur)}</td>
                  <td className="px-4 py-2 text-sm text-right text-gray-600">{formatCurrency(pw.azure3Yr, cur)}</td>
                  <td className={`px-4 py-2 text-sm text-right font-medium ${pw.savings >= 0 ? 'text-[#107C10]' : 'text-red-600'}`}>
                    {formatCurrency(pw.savings, cur)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </InputCard>

      <div className="flex justify-between">
        <button onClick={onBack} className="px-6 py-2.5 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors">
          &larr; Back
        </button>
        <button onClick={onNext} className="px-6 py-2.5 bg-[#0078D4] text-white rounded-lg font-medium hover:bg-[#106EBE] transition-colors shadow-sm">
          Next: Business Case &rarr;
        </button>
      </div>
    </div>
  )
}
