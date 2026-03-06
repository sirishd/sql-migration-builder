import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts'
import { formatCurrency } from '../../logic/formatCurrency'

const ON_PREM_PALETTE = ['#605E5C', '#8B8680', '#A19B95', '#B8B2AC', '#979593', '#C8C6C4', '#6E6B69', '#544F4D']
const AZURE_PALETTE = ['#0078D4', '#50E6FF', '#2B88D8', '#005A9E', '#69AFE5', '#004578', '#3AA0F0', '#83C9F4']

export default function CostBreakdownPie({ onPremBreakdown, azureBreakdown, onPrem3YrTotal, azure3YrTotal, currency }) {
  const onPremData = [
    { name: 'Hardware', value: onPremBreakdown.hardware },
    { name: 'Storage', value: onPremBreakdown.storage },
    { name: 'Networking', value: onPremBreakdown.networking },
    { name: 'Data Center', value: onPremBreakdown.dataCenter },
    { name: 'SQL Licenses', value: onPremBreakdown.sqlLicenses },
    { name: 'Windows Licenses', value: onPremBreakdown.windowsLicenses },
    { name: 'DBA Labor', value: onPremBreakdown.dbaLabor + onPremBreakdown.osManagement },
    { name: 'HA/DR & Other', value: onPremBreakdown.haDrOverhead + onPremBreakdown.backupInfra + onPremBreakdown.securityCompliance + onPremBreakdown.downtimeCost },
  ].filter(d => d.value > 0)

  const azureComputeNet = azureBreakdown.compute + (azureBreakdown.reservationSavings || 0) + (azureBreakdown.ahbSavings || 0)
  const azureData = [
    { name: 'Compute', value: azureComputeNet },
    { name: 'Storage', value: azureBreakdown.storage },
    { name: 'Backup', value: azureBreakdown.backup },
    { name: 'Monitoring', value: azureBreakdown.monitoring },
    { name: 'Networking', value: azureBreakdown.networking },
    { name: 'Security', value: azureBreakdown.securityDefender },
    { name: 'DBA Labor', value: azureBreakdown.dbaLabor },
    { name: 'Downtime', value: azureBreakdown.downtimeCost },
  ].filter(d => d.value > 0)

  const renderLabel = (total) => () => (
    <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" className="text-sm font-bold fill-gray-700">
      {formatCurrency(total, currency, true)}
    </text>
  )

  return (
    <div>
      <h4 className="text-sm font-semibold text-gray-700 mb-3">Cost Breakdown</h4>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <p className="text-center text-sm font-medium text-[#605E5C] mb-2">On-Premises</p>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={onPremData} dataKey="value" cx="50%" cy="50%" innerRadius={55} outerRadius={95} paddingAngle={2}>
                {onPremData.map((_, i) => <Cell key={i} fill={ON_PREM_PALETTE[i % ON_PREM_PALETTE.length]} />)}
              </Pie>
              <Tooltip formatter={v => formatCurrency(v, currency)} contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
            </PieChart>
          </ResponsiveContainer>
          <p className="text-center text-lg font-bold text-[#605E5C]">{formatCurrency(onPrem3YrTotal, currency, true)}</p>
        </div>
        <div>
          <p className="text-center text-sm font-medium text-[#0078D4] mb-2">Azure</p>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={azureData} dataKey="value" cx="50%" cy="50%" innerRadius={55} outerRadius={95} paddingAngle={2}>
                {azureData.map((_, i) => <Cell key={i} fill={AZURE_PALETTE[i % AZURE_PALETTE.length]} />)}
              </Pie>
              <Tooltip formatter={v => formatCurrency(v, currency)} contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
            </PieChart>
          </ResponsiveContainer>
          <p className="text-center text-lg font-bold text-[#0078D4]">{formatCurrency(azure3YrTotal, currency, true)}</p>
        </div>
      </div>
    </div>
  )
}
