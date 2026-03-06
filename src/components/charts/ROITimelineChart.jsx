import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts'
import { formatCurrency } from '../../logic/formatCurrency'

export default function ROITimelineChart({ monthly, paybackMonth, currency }) {
  return (
    <div>
      <h4 className="text-sm font-semibold text-gray-700 mb-3">Cumulative Cost Over 36 Months</h4>
      <ResponsiveContainer width="100%" height={350}>
        <LineChart data={monthly} margin={{ top: 10, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E1DFDD" />
          <XAxis
            dataKey="month"
            tick={{ fill: '#605E5C', fontSize: 11 }}
            label={{ value: 'Month', position: 'insideBottom', offset: -2 }}
          />
          <YAxis tickFormatter={v => formatCurrency(v, currency, true)} tick={{ fill: '#605E5C', fontSize: 11 }} />
          <Tooltip
            formatter={(value, name) => [formatCurrency(value, currency), name === 'onPrem' ? 'On-Premises' : 'Azure']}
            labelFormatter={l => `Month ${l}`}
            contentStyle={{ borderRadius: '8px', border: '1px solid #E1DFDD' }}
          />
          <Legend formatter={v => v === 'onPrem' ? 'On-Premises' : 'Azure'} />
          <Line type="monotone" dataKey="onPrem" stroke="#605E5C" strokeWidth={2.5} dot={false} />
          <Line type="monotone" dataKey="azure" stroke="#0078D4" strokeWidth={2.5} dot={false} />
          {paybackMonth > 0 && paybackMonth <= 36 && (
            <ReferenceLine
              x={paybackMonth}
              stroke="#107C10"
              strokeDasharray="5 5"
              strokeWidth={2}
              label={{ value: `Payback: Month ${paybackMonth}`, position: 'top', fill: '#107C10', fontSize: 12, fontWeight: 600 }}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
