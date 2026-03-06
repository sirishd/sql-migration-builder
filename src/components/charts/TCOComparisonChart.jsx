import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { formatCurrency } from '../../logic/formatCurrency'

export default function TCOComparisonChart({ onPremBreakdown, azureBreakdown, onPrem3YrTotal, azure3YrTotal, currency }) {
  // Use separate categories for on-prem vs Azure to avoid key collisions
  const categories = [
    { key: 'Hardware', color: '#8B8680', label: 'Hardware' },
    { key: 'OnPremStorage', color: '#A19B95', label: 'Storage (On-Prem)' },
    { key: 'Networking', color: '#B8B2AC', label: 'Networking (On-Prem)' },
    { key: 'DataCenter', color: '#605E5C', label: 'Data Center' },
    { key: 'SQLLicenses', color: '#979593', label: 'SQL Licenses' },
    { key: 'WinLicenses', color: '#C8C6C4', label: 'Windows Licenses' },
    { key: 'OnPremLabor', color: '#6E6B69', label: 'DBA Labor (On-Prem)' },
    { key: 'HADR', color: '#544F4D', label: 'HA/DR & Other' },
    { key: 'Compute', color: '#0078D4', label: 'Compute' },
    { key: 'AzureStorage', color: '#50E6FF', label: 'Storage (Azure)' },
    { key: 'Backup', color: '#2B88D8', label: 'Backup' },
    { key: 'Monitoring', color: '#005A9E', label: 'Monitoring' },
    { key: 'AzureNet', color: '#69AFE5', label: 'Networking (Azure)' },
    { key: 'Security', color: '#004578', label: 'Security' },
    { key: 'AzureLabor', color: '#3AA0F0', label: 'DBA Labor (Azure)' },
  ]

  const data = [
    {
      name: 'On-Premises',
      Hardware: onPremBreakdown.hardware,
      OnPremStorage: onPremBreakdown.storage,
      Networking: onPremBreakdown.networking,
      DataCenter: onPremBreakdown.dataCenter,
      SQLLicenses: onPremBreakdown.sqlLicenses,
      WinLicenses: onPremBreakdown.windowsLicenses,
      OnPremLabor: onPremBreakdown.dbaLabor + onPremBreakdown.osManagement,
      HADR: onPremBreakdown.haDrOverhead + onPremBreakdown.backupInfra + onPremBreakdown.securityCompliance + onPremBreakdown.downtimeCost,
    },
    {
      name: 'Azure',
      Compute: azureBreakdown.compute + (azureBreakdown.reservationSavings || 0) + (azureBreakdown.ahbSavings || 0),
      AzureStorage: azureBreakdown.storage,
      Backup: azureBreakdown.backup,
      Monitoring: azureBreakdown.monitoring,
      AzureNet: azureBreakdown.networking,
      Security: azureBreakdown.securityDefender,
      AzureLabor: azureBreakdown.dbaLabor,
    },
  ]

  return (
    <div>
      <h4 className="text-sm font-semibold text-gray-700 mb-3">3-Year TCO Comparison</h4>
      <ResponsiveContainer width="100%" height={400}>
        <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E1DFDD" />
          <XAxis dataKey="name" tick={{ fill: '#605E5C', fontSize: 14, fontWeight: 600 }} />
          <YAxis tickFormatter={v => formatCurrency(v, currency, true)} tick={{ fill: '#605E5C', fontSize: 11 }} />
          <Tooltip
            formatter={(value, name) => {
              if (!value) return [null, null]
              const cat = categories.find(c => c.key === name)
              return [formatCurrency(value, currency), cat ? cat.label : name]
            }}
            itemSorter={(a) => -(a.value || 0)}
            contentStyle={{ borderRadius: '8px', border: '1px solid #E1DFDD' }}
          />
          <Legend formatter={name => {
            const cat = categories.find(c => c.key === name)
            return cat ? cat.label : name
          }} />
          {categories.map(cat => (
            <Bar key={cat.key} dataKey={cat.key} stackId="a" fill={cat.color} />
          ))}
        </BarChart>
      </ResponsiveContainer>
      {onPrem3YrTotal > azure3YrTotal && (
        <div className="text-center mt-2">
          <span className="inline-flex items-center gap-1 text-[#107C10] font-semibold text-lg">
            Save {formatCurrency(onPrem3YrTotal - azure3YrTotal, currency, true)} ({Math.round((onPrem3YrTotal - azure3YrTotal) / onPrem3YrTotal * 100)}%)
          </span>
        </div>
      )}
    </div>
  )
}
