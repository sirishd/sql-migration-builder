export default function ExportButton({ onClick, label = 'Export PDF', icon = '📄' }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0078D4] text-white rounded-lg font-medium hover:bg-[#106EBE] transition-colors shadow-sm"
    >
      <span>{icon}</span>
      {label}
    </button>
  )
}
