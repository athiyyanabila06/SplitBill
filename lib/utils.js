export const formatIDR = (amount) => {
  if (amount === null || amount === undefined || isNaN(amount)) return 'Rp 0'
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount))
}

export const parseIDR = (str) => {
  if (!str) return 0
  return parseFloat(str.toString().replace(/[^0-9.-]/g, '')) || 0
}

// Calculate netting: for each person, compute what they're owed vs what they owe
export const calculateNetting = (bills, items) => {
  const people = new Set()
  const paid = {}   // how much each person paid as payor
  const owed = {}   // how much each person owes across all bills

  // Collect all unique people from items
  items.forEach(item => {
    people.add(item.person)
    if (!owed[item.person]) owed[item.person] = 0
    owed[item.person] += parseFloat(item.amount) || 0
  })

  // Collect payors from bills
  bills.forEach(bill => {
    if (bill.paid_by) {
      people.add(bill.paid_by)
      if (!paid[bill.paid_by]) paid[bill.paid_by] = 0
      paid[bill.paid_by] += parseFloat(bill.total_amount) || 0
    }
  })

  const result = {}
  people.forEach(person => {
    const totalPaid = paid[person] || 0
    const totalOwed = owed[person] || 0
    const net = totalPaid - totalOwed  // positive = receivable, negative = payable
    result[person] = {
      person,
      totalPaid,
      totalOwed,
      net,
    }
  })

  return result
}

export const getPeopleList = (bills, items) => {
  const people = new Set()
  items.forEach(i => people.add(i.person))
  bills.forEach(b => { if (b.paid_by) people.add(b.paid_by) })
  return Array.from(people).sort()
}

export const formatDate = (dateStr) => {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const today = () => new Date().toISOString().split('T')[0]
