import { useState, useEffect } from 'react'
import { recommendLandingZones, TARGETS } from '../../logic/recommendLanding'
import InputCard from '../shared/InputCard'

const TARGET_OPTIONS = Object.values(TARGETS)

const CONFIDENCE_STYLES = {
  high: 'bg-green-100 text-green-800',
  medium: 'bg-amber-100 text-amber-800',
  low: 'bg-red-100 text-red-800',
}

function RecommendationRow({ rec, onOverride }) {
  const [expanded, setExpanded] = useState(false)
  const target = rec.manualOverride || rec.target

  return (
    <>
      <tr className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer" onClick={() => setExpanded(!expanded)}>
        <td className="px-4 py-3 text-sm font-medium text-gray-800">{rec.workloadName}</td>
        <td className="px-4 py-3 text-sm text-gray-600">{rec.appType.replace(/_/g, ' ')}</td>
        <td className="px-4 py-3 text-sm text-gray-600">{rec.currentConfig}</td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-[#0078D4]">{target.label}</span>
            {rec.manualOverride && (
              <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 text-xs font-medium rounded">Manual Override</span>
            )}
          </div>
        </td>
        <td className="px-4 py-3">
          <span className={`px-2 py-0.5 text-xs font-semibold rounded-full ${CONFIDENCE_STYLES[rec.confidence]}`}>
            {rec.confidence.charAt(0).toUpperCase() + rec.confidence.slice(1)}
          </span>
        </td>
        <td className="px-4 py-3 text-sm text-gray-600">{rec.vCores} vCores</td>
        <td className="px-4 py-3">
          {rec.flags.map((f, i) => (
            <span key={i} className="inline-block px-2 py-0.5 bg-orange-100 text-orange-700 text-xs font-medium rounded mr-1">{f}</span>
          ))}
        </td>
      </tr>
      {expanded && (
        <tr className="border-b border-gray-200">
          <td colSpan={7} className="px-4 py-4 bg-blue-50">
            <div className="space-y-3 text-sm">
              <div>
                <strong className="text-gray-700">App-Type Decision:</strong>
                <p className="text-gray-600 mt-0.5">{rec.appTypeReason}</p>
              </div>
              {rec.overrideReasons.length > 0 && (
                <div>
                  <strong className="text-gray-700">Technical Overrides Applied:</strong>
                  <ul className="mt-0.5 text-gray-600 list-disc list-inside">
                    {rec.overrideReasons.map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                </div>
              )}
              {rec.notes.length > 0 && (
                <div>
                  <strong className="text-gray-700">Notes:</strong>
                  <ul className="mt-0.5 text-gray-500 list-disc list-inside">
                    {rec.notes.map((n, i) => <li key={i}>{n}</li>)}
                  </ul>
                </div>
              )}
              <div className="pt-2 border-t border-blue-200">
                <label className="text-xs font-medium text-gray-700 mr-2">Change Target:</label>
                <select
                  value={(rec.manualOverride || rec.target).id}
                  onChange={e => {
                    const newTarget = TARGET_OPTIONS.find(t => t.id === e.target.value)
                    onOverride(rec.workloadId, newTarget.id === rec.target.id ? null : newTarget)
                  }}
                  className="text-sm border border-gray-300 rounded px-2 py-1"
                >
                  {TARGET_OPTIONS.map(t => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

export default function Step3_Recommendation({ state, dispatch, onNext, onBack }) {
  const [recommendations, setRecommendations] = useState([])

  useEffect(() => {
    if (state.workloads.length > 0 && state.pools.length > 0) {
      const recs = recommendLandingZones(state.workloads, state.pools)
      setRecommendations(recs)
      dispatch({ type: 'SET_RECOMMENDATIONS', payload: recs })
    }
  }, [state.workloads, state.pools])

  const handleOverride = (workloadId, newTarget) => {
    setRecommendations(prev => {
      const updated = prev.map(r => r.workloadId === workloadId ? { ...r, manualOverride: newTarget } : r)
      dispatch({ type: 'SET_RECOMMENDATIONS', payload: updated })
      return updated
    })
  }

  // Landing zone summary
  const summary = {}
  recommendations.forEach(r => {
    const target = r.manualOverride || r.target
    if (!summary[target.label]) summary[target.label] = { count: 0, cores: 0, vCores: 0 }
    summary[target.label].count++
    summary[target.label].vCores += r.vCores
  })

  return (
    <div className="space-y-6">
      <InputCard title="Landing Zone Recommendations">
        <p className="text-sm text-gray-500 mb-4">
          Click any row to see the full decision trace. You can override recommendations manually.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b-2 border-gray-200 text-left">
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Workload</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">App Type</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Current Config</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Recommended Target</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Confidence</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Right-Sized</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Flags</th>
              </tr>
            </thead>
            <tbody>
              {recommendations.map(rec => (
                <RecommendationRow key={rec.workloadId} rec={rec} onOverride={handleOverride} />
              ))}
            </tbody>
          </table>
        </div>
      </InputCard>

      <InputCard title="Landing Zone Summary">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Object.entries(summary).map(([label, data]) => (
            <div key={label} className="flex items-center justify-between bg-blue-50 rounded-lg px-4 py-3">
              <div>
                <p className="text-sm font-medium text-[#0078D4]">{label}</p>
                <p className="text-xs text-gray-500">{data.count} workload{data.count > 1 ? 's' : ''}</p>
              </div>
              <span className="text-sm font-semibold text-gray-700">{data.vCores} vCores</span>
            </div>
          ))}
        </div>
      </InputCard>

      <div className="flex justify-between">
        <button onClick={onBack} className="px-6 py-2.5 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors">
          &larr; Back
        </button>
        <button onClick={onNext} className="px-6 py-2.5 bg-[#0078D4] text-white rounded-lg font-medium hover:bg-[#106EBE] transition-colors shadow-sm">
          Next: TCO Analysis &rarr;
        </button>
      </div>
    </div>
  )
}
