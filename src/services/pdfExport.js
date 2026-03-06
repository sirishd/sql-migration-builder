import jsPDF from 'jspdf'
import { formatCurrency, formatPercent, formatNumber } from '../logic/formatCurrency'
import programsData from '../config/programs.json'

const BLUE = [0, 120, 212]
const GRAY = [96, 94, 92]
const GREEN = [16, 124, 16]
const WHITE = [255, 255, 255]
const LIGHT_GRAY = [245, 245, 245]

function addPageHeader(doc, pageNum, totalPages, disclaimer) {
  const w = doc.internal.pageSize.getWidth()
  const h = doc.internal.pageSize.getHeight()

  // Page number
  doc.setFontSize(8)
  doc.setTextColor(150, 150, 150)
  doc.text(`Page ${pageNum} of ${totalPages}`, w - 20, h - 10, { align: 'right' })

  // Disclaimer footer
  doc.setFontSize(6)
  doc.text(disclaimer, w / 2, h - 5, { align: 'center', maxWidth: w - 40 })
}

export async function exportPDF(state) {
  const { customer, pools, workloads, recommendations, tcoResults } = state
  if (!tcoResults) throw new Error('No TCO data')

  const doc = new jsPDF('p', 'mm', 'a4')
  const w = doc.internal.pageSize.getWidth()
  const margin = 15
  const contentWidth = w - margin * 2
  const cur = customer.currency
  const disclaimer = 'Directional estimates using Azure retail pricing. Consult Azure Pricing Calculator for formal quotes.'

  let totalPages = 6
  const isvWorkloads = workloads.filter(wl => ['isv_certified_azure', 'isv_no_azure_cert', 'isv_unknown'].includes(wl.appType))
  if (isvWorkloads.length > 0) totalPages = 7

  // === PAGE 1: Cover ===
  doc.setFillColor(...BLUE)
  doc.rect(0, 0, w, 80, 'F')
  doc.setTextColor(...WHITE)
  doc.setFontSize(28)
  doc.text('Azure SQL Migration', margin, 35)
  doc.text('Proposal', margin, 50)
  doc.setFontSize(14)
  doc.text(customer.name, margin, 65)
  doc.setTextColor(...GRAY)
  doc.setFontSize(11)
  doc.text(`Prepared: ${new Date().toLocaleDateString()}`, margin, 95)
  doc.text(`Region: ${customer.region}`, margin, 103)
  doc.text(`Pricing: ${customer.pricingModel}`, margin, 111)
  doc.text(`Currency: ${customer.currency}`, margin, 119)
  doc.text(`Pricing Source: ${tcoResults.summary.pricingSource === 'live' ? 'Live Azure Pricing' : 'Fallback Pricing'}`, margin, 127)

  const totalCores = pools.reduce((s, p) => s + (p.totalCores || 0), 0)
  const totalTB = pools.reduce((s, p) => s + p.totalStorageTB, 0)
  doc.setFontSize(13)
  doc.setTextColor(...BLUE)
  doc.text('Estate Summary', margin, 150)
  doc.setFontSize(10)
  doc.setTextColor(...GRAY)
  doc.text(`${pools.length} license pool${pools.length > 1 ? 's' : ''} | ${formatNumber(totalCores)} cores | ${workloads.length} workloads | ${totalTB.toFixed(1)} TB storage`, margin, 160)

  addPageHeader(doc, 1, totalPages, disclaimer)

  // === PAGE 2: Inventory ===
  doc.addPage()
  doc.setFontSize(16)
  doc.setTextColor(...BLUE)
  doc.text('License Inventory & Workloads', margin, 20)

  let y = 35
  doc.setFontSize(10)
  doc.setTextColor(...GRAY)

  pools.forEach(pool => {
    doc.setFontSize(11)
    doc.setTextColor(...BLUE)
    doc.text(`${pool.edition} Pool`, margin, y)
    y += 6
    doc.setFontSize(9)
    doc.setTextColor(...GRAY)
    doc.text(`Cores: ${pool.totalCores} | Servers: ${pool.serverCount} | RAM: ${formatNumber(pool.totalRamGB)} GB | Storage: ${pool.totalStorageTB} TB | SA: ${pool.saCoverage}`, margin, y)
    y += 8
  })

  y += 5
  doc.setFontSize(11)
  doc.setTextColor(...BLUE)
  doc.text('Workloads', margin, y)
  y += 7

  // Workload table
  doc.setFontSize(7)
  doc.setTextColor(100, 100, 100)
  const colWidths = [35, 35, 15, 15, 15, 20, 20]
  const headers = ['Name', 'App Type', 'Cores', 'RAM', 'Storage', 'Pattern', 'Environment']
  headers.forEach((h, i) => {
    const x = margin + colWidths.slice(0, i).reduce((s, c) => s + c, 0)
    doc.text(h, x, y)
  })
  y += 2
  doc.setDrawColor(200, 200, 200)
  doc.line(margin, y, w - margin, y)
  y += 4

  doc.setTextColor(...GRAY)
  workloads.forEach(wl => {
    if (y > 270) { doc.addPage(); y = 20 }
    const vals = [
      wl.name.substring(0, 20),
      wl.appType.replace(/_/g, ' ').substring(0, 20),
      String(wl.cores),
      `${wl.ramGB}GB`,
      `${wl.storageTB}TB`,
      wl.workloadPattern,
      wl.environment,
    ]
    vals.forEach((v, i) => {
      const x = margin + colWidths.slice(0, i).reduce((s, c) => s + c, 0)
      doc.text(v, x, y)
    })
    y += 5
  })

  addPageHeader(doc, 2, totalPages, disclaimer)

  // === PAGE 3: Recommendations ===
  doc.addPage()
  doc.setFontSize(16)
  doc.setTextColor(...BLUE)
  doc.text('Landing Zone Recommendations', margin, 20)

  y = 35
  doc.setFontSize(7)
  doc.setTextColor(100, 100, 100)
  const recCols = [30, 55, 25, 20, 30]
  const recHeaders = ['Workload', 'Recommended Target', 'vCores', 'Confidence', 'Reason']
  recHeaders.forEach((h, i) => {
    const x = margin + recCols.slice(0, i).reduce((s, c) => s + c, 0)
    doc.text(h, x, y)
  })
  y += 2
  doc.line(margin, y, w - margin, y)
  y += 4

  doc.setFontSize(7)
  doc.setTextColor(...GRAY)
  recommendations.forEach(rec => {
    if (y > 270) { doc.addPage(); y = 20 }
    const target = rec.manualOverride || rec.target
    const vals = [
      rec.workloadName.substring(0, 18),
      target.label.substring(0, 35),
      String(rec.vCores),
      rec.confidence,
      rec.appTypeReason.substring(0, 40),
    ]
    vals.forEach((v, i) => {
      const x = margin + recCols.slice(0, i).reduce((s, c) => s + c, 0)
      doc.text(v, x, y)
    })
    y += 5
  })

  addPageHeader(doc, 3, totalPages, disclaimer)

  // === PAGE 4: TCO Numbers ===
  doc.addPage()
  doc.setFontSize(16)
  doc.setTextColor(...BLUE)
  doc.text('3-Year TCO Analysis', margin, 20)

  y = 35
  // Summary boxes
  const boxes = [
    { label: 'On-Premises', value: formatCurrency(tcoResults.summary.onPrem3YrTotal, cur, true), color: GRAY },
    { label: 'Azure', value: formatCurrency(tcoResults.summary.azure3YrTotal, cur, true), color: BLUE },
    { label: 'Savings', value: formatCurrency(tcoResults.summary.savings3Yr, cur, true), color: GREEN },
    { label: 'Reduction', value: formatPercent(tcoResults.summary.savingsPercent), color: GREEN },
  ]
  const boxW = contentWidth / 4 - 3
  boxes.forEach((box, i) => {
    const x = margin + i * (boxW + 4)
    doc.setFillColor(...LIGHT_GRAY)
    doc.roundedRect(x, y, boxW, 20, 2, 2, 'F')
    doc.setFontSize(7)
    doc.setTextColor(120, 120, 120)
    doc.text(box.label, x + boxW / 2, y + 6, { align: 'center' })
    doc.setFontSize(11)
    doc.setTextColor(...box.color)
    doc.text(box.value, x + boxW / 2, y + 15, { align: 'center' })
  })

  y += 30

  // On-prem breakdown
  doc.setFontSize(11)
  doc.setTextColor(...BLUE)
  doc.text('On-Premises Breakdown', margin, y)
  y += 7
  doc.setFontSize(8)
  doc.setTextColor(...GRAY)
  const onPremItems = [
    ['Hardware', tcoResults.onPremBreakdown.hardware],
    ['Storage', tcoResults.onPremBreakdown.storage],
    ['SQL Licenses', tcoResults.onPremBreakdown.sqlLicenses],
    ['DBA Labor', tcoResults.onPremBreakdown.dbaLabor],
    ['HA/DR Overhead', tcoResults.onPremBreakdown.haDrOverhead],
  ]
  onPremItems.forEach(([label, value]) => {
    doc.text(label, margin, y)
    doc.text(formatCurrency(value, cur), margin + 80, y, { align: 'right' })
    y += 5
  })

  y += 5
  doc.setTextColor(...BLUE)
  doc.text('Azure Breakdown', margin, y)
  y += 7
  doc.setTextColor(...GRAY)
  const azureItems = [
    ['Compute', tcoResults.azureBreakdown.compute],
    ['Storage', tcoResults.azureBreakdown.storage],
    ['DBA Labor (Reduced)', tcoResults.azureBreakdown.dbaLabor],
    ['Reservation Savings', tcoResults.azureBreakdown.reservationSavings],
    ['AHB Savings', tcoResults.azureBreakdown.ahbSavings],
  ]
  azureItems.forEach(([label, value]) => {
    doc.text(label, margin, y)
    doc.text(formatCurrency(value, cur), margin + 80, y, { align: 'right' })
    y += 5
  })

  // Per-workload table
  y += 10
  doc.setFontSize(11)
  doc.setTextColor(...BLUE)
  doc.text('Per-Workload Comparison', margin, y)
  y += 7

  doc.setFontSize(7)
  doc.setTextColor(100, 100, 100)
  const pwCols = [35, 45, 30, 30, 30]
  const pwHeaders = ['Workload', 'Target', 'On-Prem (3yr)', 'Azure (3yr)', 'Savings']
  pwHeaders.forEach((h, i) => {
    const x = margin + pwCols.slice(0, i).reduce((s, c) => s + c, 0)
    doc.text(h, x, y)
  })
  y += 2
  doc.line(margin, y, w - margin, y)
  y += 4

  doc.setTextColor(...GRAY)
  tcoResults.perWorkload.forEach(pw => {
    if (y > 270) { doc.addPage(); y = 20 }
    const vals = [
      pw.name.substring(0, 20),
      pw.target.substring(0, 28),
      formatCurrency(pw.onPrem3Yr, cur),
      formatCurrency(pw.azure3Yr, cur),
      formatCurrency(pw.savings, cur),
    ]
    vals.forEach((v, i) => {
      const x = margin + pwCols.slice(0, i).reduce((s, c) => s + c, 0)
      doc.text(v, x, y)
    })
    y += 5
  })

  addPageHeader(doc, 4, totalPages, disclaimer)

  // === PAGE 5: Executive Summary + ROI ===
  doc.addPage()
  doc.setFontSize(16)
  doc.setTextColor(...BLUE)
  doc.text('Executive Summary & ROI', margin, 20)

  y = 35
  doc.setFontSize(9)
  doc.setTextColor(...GRAY)

  const summaryText = `Migrating ${customer.name}'s ${workloads.length} SQL Server workloads (${formatNumber(totalCores)} cores, ${totalTB.toFixed(1)} TB storage) to Azure is projected to reduce infrastructure costs by ${formatPercent(tcoResults.summary.savingsPercent)} over 3 years, saving approximately ${formatCurrency(tcoResults.summary.savings3Yr, cur)}.`
  const lines = doc.splitTextToSize(summaryText, contentWidth)
  doc.text(lines, margin, y)
  y += lines.length * 5 + 10

  // ROI box
  doc.setFillColor(240, 249, 240)
  doc.roundedRect(margin, y, contentWidth, 30, 3, 3, 'F')
  doc.setFontSize(20)
  doc.setTextColor(...GREEN)
  doc.text(`${Math.round(tcoResults.roi)}% ROI`, margin + 10, y + 13)
  doc.setFontSize(9)
  doc.setTextColor(...GRAY)
  doc.text(`Migration Investment: ${formatCurrency(tcoResults.migrationInvestment, cur)}`, margin + 10, y + 22)
  doc.text(`Payback: Month ${tcoResults.paybackMonth}`, margin + 90, y + 22)

  addPageHeader(doc, 5, totalPages, disclaimer)

  // === PAGE 6: Programs + Timeline ===
  doc.addPage()
  doc.setFontSize(16)
  doc.setTextColor(...BLUE)
  doc.text('Next Steps & Programs', margin, 20)

  y = 35
  doc.setFontSize(9)

  const eligible = programsData.programs || []
  eligible.forEach(prog => {
    if (y > 260) { doc.addPage(); y = 20 }
    doc.setTextColor(...BLUE)
    doc.setFontSize(10)
    doc.text(prog.name, margin, y)
    y += 5
    doc.setTextColor(...GRAY)
    doc.setFontSize(8)
    const desc = doc.splitTextToSize(prog.benefit, contentWidth)
    doc.text(desc, margin, y)
    y += desc.length * 4 + 3
  })

  addPageHeader(doc, 6, totalPages, disclaimer)

  // === PAGE 7: ISV Checklist (if applicable) ===
  if (isvWorkloads.length > 0) {
    doc.addPage()
    doc.setFontSize(16)
    doc.setTextColor(...BLUE)
    doc.text('ISV Vendor Verification', margin, 20)

    y = 35
    doc.setFontSize(8)
    isvWorkloads.forEach(wl => {
      if (y > 270) { doc.addPage(); y = 20 }
      doc.setTextColor(...GRAY)
      doc.text(`${wl.name} — ${wl.isvProductName || 'Unknown ISV'} — Action: Verify Azure certification`, margin, y)
      y += 6
    })

    addPageHeader(doc, 7, totalPages, disclaimer)
  }

  doc.save(`Azure_Migration_Proposal_${customer.name.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`)
}
