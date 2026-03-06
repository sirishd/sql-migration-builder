import { useState } from 'react'
import programs from '../../config/programs.json'
import { evaluateEligibility, getMigrationTimeline } from '../../logic/calculateROI'
import { formatCurrency } from '../../logic/formatCurrency'
import { exportPDF } from '../../services/pdfExport'
import InputCard from '../shared/InputCard'

const PHASE_COLORS = [
  'bg-blue-500', 'bg-amber-500', 'bg-indigo-500', 'bg-green-500',
  'bg-cyan-500', 'bg-red-500', 'bg-purple-500', 'bg-emerald-500',
]

const ICON_MAP = {
  migration: '🔄',
  dollar: '💵',
  factory: '🏭',
  support: '🛠️',
  license: '📜',
  shield: '🛡️',
  savings: '💰',
  assessment: '🔍',
}

function TimelineBar({ phases, totalWeeks, hasIsv }) {
  const filtered = phases.filter(p => !p.conditional || (p.conditional === 'isv' && hasIsv))

  return (
    <div className="space-y-2">
      <div className="flex text-xs text-gray-400 justify-between px-1 mb-1">
        {[...Array(Math.ceil(totalWeeks / 4))].map((_, i) => (
          <span key={i}>Wk {i * 4 + 1}</span>
        ))}
        <span>Wk {totalWeeks}</span>
      </div>
      {filtered.map((phase, i) => {
        const leftPct = ((phase.start - 1) / totalWeeks) * 100
        const widthPct = ((phase.end - phase.start + 1) / totalWeeks) * 100
        return (
          <div key={phase.name} className="relative h-8">
            <div
              className={`absolute h-full rounded-md ${PHASE_COLORS[i % PHASE_COLORS.length]} opacity-90 flex items-center px-2`}
              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
            >
              <span className="text-white text-xs font-medium truncate">{phase.name}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function Step6_NextSteps({ state, dispatch, onBack }) {
  const [exporting, setExporting] = useState(false)
  const tco = state.tcoResults
  const cur = state.customer.currency

  const eligiblePrograms = programs.programs.filter(p => evaluateEligibility(p.eligibilityRule, state))

  // ISV workloads
  const isvWorkloads = state.workloads.filter(w =>
    ['isv_certified_azure', 'isv_no_azure_cert', 'isv_unknown'].includes(w.appType)
  )
  const hasIsv = isvWorkloads.length > 0

  const timeline = getMigrationTimeline(state.workloads.length)

  const handleExport = async () => {
    setExporting(true)
    try {
      await exportPDF(state)
    } catch (err) {
      console.error('PDF export failed:', err)
      alert('PDF export failed. Please try again.')
    } finally {
      setExporting(false)
    }
  }

  const emailSubject = encodeURIComponent(`Azure SQL Migration Assessment — ${state.customer.name}`)
  const emailBody = encodeURIComponent(
    `Hi,\n\nI'd like to request an Azure SQL Migration Assessment for ${state.customer.name}.\n\n` +
    `Estate: ${state.workloads.length} workloads, ${state.pools.reduce((s, p) => s + (p.totalCores || 0), 0)} cores, ` +
    `${state.pools.reduce((s, p) => s + p.totalStorageTB, 0).toFixed(1)} TB storage\n` +
    `Estimated 3-year savings: ${tco ? formatCurrency(tco.summary.savings3Yr, cur) : 'N/A'}\n\n` +
    `Please help us get started.\n\nBest regards`
  )

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-gray-800">Next Steps & Azure Programs</h2>

      <InputCard title="Eligible Azure Programs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {eligiblePrograms.map(prog => {
            let benefitText = prog.benefit
            if (prog.id === 'ahb' && tco) {
              const ahbSavings = Math.abs(tco.azureBreakdown.ahbSavings)
              if (ahbSavings > 0) benefitText += ` Estimated savings: ${formatCurrency(ahbSavings, cur)}.`
            }
            if (prog.id === 'ri' && tco) {
              const riSavings = Math.abs(tco.azureBreakdown.reservationSavings)
              if (riSavings > 0) benefitText = `Save ${formatCurrency(riSavings, cur)} with ${state.customer.pricingModel} reserved capacity.`
            }

            return (
              <div key={prog.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{ICON_MAP[prog.icon] || '📋'}</span>
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-800">{prog.name}</h4>
                    <p className="text-sm text-gray-600 mt-1">{prog.description}</p>
                    <p className="text-sm text-[#107C10] font-medium mt-2">{benefitText}</p>
                    {prog.cta && <p className="text-xs text-gray-500 mt-1 italic">{prog.cta}</p>}
                    {prog.url && (
                      <a href={prog.url} target="_blank" rel="noopener noreferrer"
                        className="inline-block text-xs text-[#0078D4] hover:underline mt-2">
                        Learn more &rarr;
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </InputCard>

      {hasIsv && (
        <InputCard title="ISV Vendor Verification Required">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
            <p className="text-sm text-amber-800">
              The following workloads are running ISV applications that need vendor confirmation for Azure deployment.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b-2 border-gray-200 text-left">
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Workload</th>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">ISV Product</th>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Current Recommendation</th>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Action</th>
                </tr>
              </thead>
              <tbody>
                {isvWorkloads.map(wl => {
                  const rec = state.recommendations.find(r => r.workloadId === wl.id)
                  const target = rec ? (rec.manualOverride || rec.target).label : 'N/A'
                  return (
                    <tr key={wl.id} className="border-b border-gray-100">
                      <td className="px-4 py-2 text-sm font-medium text-gray-800">{wl.name}</td>
                      <td className="px-4 py-2 text-sm text-gray-600">{wl.isvProductName || 'Unknown'}</td>
                      <td className="px-4 py-2 text-sm text-[#0078D4]">{target}</td>
                      <td className="px-4 py-2 text-sm text-amber-700">Contact vendor for Azure certification status</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {tco && (
            <p className="text-sm text-gray-600 mt-3">
              <strong>Why this matters:</strong> If the ISV certifies Azure PaaS (SQL MI or SQL DB), you may unlock additional savings by moving from IaaS to PaaS. The TCO currently models the conservative IaaS recommendation.
            </p>
          )}
        </InputCard>
      )}

      <InputCard title="Recommended Migration Timeline">
        <p className="text-sm text-gray-500 mb-4">
          {state.workloads.length} workload{state.workloads.length > 1 ? 's' : ''} — estimated {timeline.totalWeeks}-week migration plan
        </p>
        <TimelineBar phases={timeline.phases} totalWeeks={timeline.totalWeeks} hasIsv={hasIsv} />
        {state.workloads.length >= 20 && (
          <div className="mt-4 px-3 py-2 bg-blue-50 rounded-md text-sm text-[#0078D4]">
            With 20+ workloads, consider the Azure Accelerate Factory engagement for a structured 60-90 day migration.
          </div>
        )}
      </InputCard>

      <InputCard title="Take Action">
        <div className="flex flex-wrap gap-4">
          <button
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0078D4] text-white rounded-lg font-medium hover:bg-[#106EBE] transition-colors shadow-sm disabled:opacity-50"
          >
            {exporting ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Exporting...
              </>
            ) : (
              <>📄 Export Proposal as PDF</>
            )}
          </button>

          <a
            href={`mailto:?subject=${emailSubject}&body=${emailBody}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
          >
            📧 Email Migration Assessment Request
          </a>

          <a
            href="https://portal.azure.com/#view/Microsoft_Azure_Migrate"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
          >
            🚀 Start Azure Migrate
          </a>
        </div>
      </InputCard>

      <div className="flex justify-between">
        <button onClick={onBack} className="px-6 py-2.5 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors">
          &larr; Back
        </button>
      </div>
    </div>
  )
}
