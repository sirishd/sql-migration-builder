import { formatCurrency, formatPercent } from '../../logic/formatCurrency'

export default function SavingsSummaryCard({ summary, paybackMonth, roi, migrationInvestment, currency }) {
  const cards = [
    {
      label: '3-Year Savings',
      value: formatCurrency(summary.savings3Yr, currency, true),
      subtext: 'vs. maintaining on-premises',
      color: 'text-[#107C10]',
      bg: 'bg-green-50',
    },
    {
      label: 'Monthly Savings',
      value: formatCurrency(summary.savings3Yr / 36, currency),
      subtext: 'Average over 36 months',
      color: 'text-[#107C10]',
      bg: 'bg-green-50',
    },
    {
      label: 'Savings %',
      value: formatPercent(summary.savingsPercent),
      subtext: 'Total cost reduction',
      color: 'text-[#107C10]',
      bg: 'bg-green-50',
    },
    {
      label: 'Payback Period',
      value: `${paybackMonth} months`,
      subtext: 'Time to recoup migration investment',
      color: 'text-[#0078D4]',
      bg: 'bg-blue-50',
    },
  ]

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {cards.map(card => (
        <div key={card.label} className={`${card.bg} rounded-lg p-5 text-center`}>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">{card.label}</p>
          <p className={`text-2xl font-bold ${card.color}`}>{card.value}</p>
          <p className="text-xs text-gray-500 mt-1">{card.subtext}</p>
        </div>
      ))}
    </div>
  )
}
