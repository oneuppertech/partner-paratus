import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'
import * as pdfMake from 'pdfmake/build/pdfmake'
import * as pdfFonts from 'pdfmake/build/vfs_fonts'
import paratus from '@/assets/paratus-logo.jpeg'
import { formatCurrency, getStatusBadge } from '@/utils/agentHelpers'

const getBase64FromUrl = async (url) => {
  const res = await fetch(url)
  const blob = await res.blob()
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(reader.result)
    reader.readAsDataURL(blob)
  })
}

const today = () => new Date().toISOString().split('T')[0]

export function useAgentReports() {
  const exportLoansExcel = (loans, agentName = 'Agent') => {
    const rows = loans.map((l) => ({
      Type: l.loan_type === 'extension' ? 'Extension' : 'New',
      'Customer Name': l.customer_name || 'N/A',
      'Account Number': l.customer_account_number || 'N/A',
      Phone: l.customer_phone || 'N/A',
      'Facility / Bank': l.facility_name || 'N/A',
      'Loan Amount': l.loan_amount,
      'Rate (%)': l.agreed_rate,
      'Tenure (Days)': l.tenure_days,
      'Disbursed At': l.disbursed_at,
      'Expiry Date': l.expiry_date,
      'Interest Payable': l.interest_payable,
      'Amount Repaid': l.amount_repaid,
      Status: getStatusBadge(l).text
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    ws['!cols'] = Object.keys(rows[0]).map(() => ({ wch: 20 }))
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'My Loans')
    saveAs(
      new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], {
        type: 'application/octet-stream'
      }),
      `${agentName.replace(/\s+/g, '_')}_Loans_${today()}.xlsx`
    )
  }

  const exportLoansPDF = async (loans, agent, statusLabel = 'All') => {
    const logo = await getBase64FromUrl(paratus)
    const head = ['Customer', 'Account No.', 'Bank', 'Amount', 'Repaid', 'Disbursed', 'Expiry', 'Status']
    const colour = { green: '#15803d', red: '#dc2626', blue: '#1d4ed8', gray: '#6b7280' }

    const body = [
      head.map((h) => ({ text: h, bold: true, fillColor: '#d90b0b', color: '#fff', fontSize: 9 })),
      ...loans.map((l, i) => {
        const badge = getStatusBadge(l)
        const base = { fontSize: 8, fillColor: i % 2 === 0 ? '#fdf8f8' : null, color: '#374151' }
        return [
          l.customer_name || 'N/A',
          l.customer_account_number || 'N/A',
          l.facility_name || 'N/A',
          formatCurrency(l.loan_amount),
          formatCurrency(l.amount_repaid),
          l.disbursed_at || 'N/A',
          l.expiry_date || 'N/A'
        ]
          .map((t) => ({ ...base, text: String(t) }))
          .concat([{ ...base, text: badge.text, bold: true, color: colour[badge.color] }])
      })
    ]

    const total = loans.reduce((s, l) => s + Number(l.loan_amount || 0), 0)

    pdfMake
      .createPdf({
        pageOrientation: 'landscape',
        pageMargins: [30, 40, 30, 40],
        background: (_p, size) => ({
          image: logo,
          width: 300,
          opacity: 0.06,
          absolutePosition: { x: (size.width - 300) / 2, y: (size.height - 300) / 2 }
        }),
        content: [
          {
            columns: [
              {
                stack: [
                  { text: 'Agent Loan Report', style: 'header' },
                  { text: `Agent: ${agent?.full_name || 'N/A'}`, style: 'sub' },
                  { text: `Status: ${statusLabel}`, style: 'sub' },
                  { text: `Total loans: ${loans.length}   |   Total amount: ${formatCurrency(total)}`, style: 'sub' }
                ]
              },
              { image: logo, width: 80, alignment: 'right' }
            ],
            margin: [0, 0, 0, 16]
          },
          {
            table: {
              headerRows: 1,
              widths: ['17%', '12%', '12%', '12%', '12%', '10%', '10%', '15%'],
              body
            },
            layout: { hLineWidth: () => 0.5, vLineWidth: () => 0, hLineColor: () => '#f0e1e1' }
          },
          {
            text: `Generated on ${new Date().toLocaleString()}`,
            fontSize: 9,
            italics: true,
            color: '#9ca3af',
            alignment: 'right',
            margin: [0, 20, 0, 0]
          }
        ],
        styles: {
          header: { fontSize: 18, bold: true, color: '#d90b0b' },
          sub: { fontSize: 10, color: '#6b7280', margin: [0, 2, 0, 0] }
        }
      })
      .download(`${(agent?.full_name || 'Agent').replace(/\s+/g, '_')}_Loans_${today()}.pdf`)
  }

  return { exportLoansExcel, exportLoansPDF }
}
