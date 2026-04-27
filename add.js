import { useState } from 'react'
import { useRouter } from 'next/router'
import { supabase } from '../lib/supabase'
import { formatIDR, parseIDR, today } from '../lib/utils'
import { useAdmin } from '../lib/adminContext'

const emptyItem = () => ({ person: '', amount: '', description: '' })

export default function AddExpense() {
  const router = useRouter()
  const { isAdmin } = useAdmin()
  const [billName, setBillName] = useState('')
  const [billDate, setBillDate] = useState(today())
  const [paidBy, setPaidBy] = useState('')
  const [items, setItems] = useState([emptyItem()])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  if (!isAdmin) return (
    <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--ink-muted)' }}>
      <div style={{ background: 'var(--banner-yellow)', borderRadius: 10, padding: '14px 20px', fontSize: 13, color: 'var(--banner-yellow-text)', fontWeight: 600, maxWidth: 360, margin: '0 auto 20px', textAlign: 'left' }}>
        ★ Admin access is required to add expenses
      </div>
    </div>
  )

  const addItem = () => setItems([...items, emptyItem()])
  const removeItem = (i) => setItems(items.filter((_, idx) => idx !== i))
  const updateItem = (i, field, val) => { const n = [...items]; n[i] = { ...n[i], [field]: val }; setItems(n) }
  const totalAmount = items.reduce((s, it) => s + (parseIDR(it.amount) || 0), 0)

  const validate = () => {
    if (!billName.trim()) return 'Please enter a bill name'
    if (!billDate) return 'Please select a date'
    if (!paidBy.trim()) return 'Please enter who paid'
    if (items.some(it => !it.person.trim())) return 'All rows must have a person name'
    if (items.some(it => !it.amount || parseIDR(it.amount) <= 0)) return 'All rows must have a valid amount'
    return null
  }

  const handleSave = async () => {
    const err = validate()
    if (err) { setError(err); return }
    setSaving(true); setError('')
    try {
      const { data: bill, error: billErr } = await supabase.from('bills').insert({
        name: billName, date: billDate, total_amount: totalAmount,
        paid_by: paidBy, tax: 0, service: 0, source: 'manual', settled: false,
      }).select().single()
      if (billErr) throw billErr
      const { error: itemErr } = await supabase.from('bill_items').insert(
        items.map(it => ({ bill_id: bill.id, person: it.person.trim(), amount: parseIDR(it.amount), description: it.description.trim() || null }))
      )
      if (itemErr) throw itemErr
      router.push('/')
    } catch (err) { setError(err.message); setSaving(false) }
  }

  const sectionLabel = { fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--ink-muted)', marginBottom: 12, display: 'block' }

  return (
    <div className="animate-fade-in">
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--blue-header)', letterSpacing: '-0.5px', marginBottom: 4 }}>Add Expense</h1>
        <p style={{ color: 'var(--ink-muted)', fontSize: 14 }}>Manually record a bill or shared expense</p>
      </div>

      <div style={{ background: 'var(--banner-yellow)', borderRadius: 8, padding: '10px 16px', fontSize: 13, color: 'var(--banner-yellow-text)', fontWeight: 600, marginBottom: 24, display: 'flex', alignItems: 'center', gap: 8 }}>
        <span>ℹ</span> For expenses without a receipt — dinners, rides, groceries, etc.
      </div>

      {/* Bill Details */}
      <section style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '20px', marginBottom: 20 }}>
        <span style={sectionLabel}>Bill Details</span>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div style={{ gridColumn: '1/-1' }}>
            <label style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 600, display: 'block', marginBottom: 6 }}>Bill Name *</label>
            <input value={billName} onChange={e => setBillName(e.target.value)} placeholder="e.g. Dinner at Kilo, Grab to Airport..." />
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 600, display: 'block', marginBottom: 6 }}>Date *</label>
            <input type="date" value={billDate} onChange={e => setBillDate(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 600, display: 'block', marginBottom: 6 }}>Paid By *</label>
            <input value={paidBy} onChange={e => setPaidBy(e.target.value)} placeholder="Who fronted this?" />
          </div>
        </div>
      </section>

      {/* Per Person */}
      <section style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '20px', marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span style={{ ...sectionLabel, marginBottom: 0 }}>Per Person</span>
          <button onClick={addItem} style={{ fontSize: 12, background: 'var(--accent-soft)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 12px', color: 'var(--blue-header)', fontWeight: 700 }}>+ Add Row</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1.5fr 36px', gap: 8, marginBottom: 8 }}>
          {['Person', 'Amount (IDR)', 'Description', ''].map((h, i) => (
            <p key={i} style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{h}</p>
          ))}
        </div>
        {items.map((item, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1.5fr 36px', gap: 8, marginBottom: 8 }} className="animate-slide-in">
            <input value={item.person} onChange={e => updateItem(i, 'person', e.target.value)} placeholder="Name" />
            <input value={item.amount} onChange={e => updateItem(i, 'amount', e.target.value)} placeholder="50000" type="number" min="0" />
            <input value={item.description} onChange={e => updateItem(i, 'description', e.target.value)} placeholder="Nasi goreng, teh tarik..." />
            <button onClick={() => removeItem(i)} disabled={items.length === 1} style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--ink-muted)', opacity: items.length === 1 ? 0.3 : 1, fontSize: 14 }}>✕</button>
          </div>
        ))}

        <div style={{ marginTop: 14, padding: '14px 16px', background: 'var(--accent-soft)', border: '1px solid var(--border)', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 13, color: 'var(--blue-header)', fontWeight: 600 }}>Total Amount</span>
          <span className="font-mono" style={{ fontSize: 20, fontWeight: 800, color: 'var(--blue-header)' }}>{formatIDR(totalAmount)}</span>
        </div>
      </section>

      {error && (
        <div style={{ color: '#991B1B', background: 'var(--red-bg)', borderRadius: 8, padding: '10px 14px', fontSize: 14, marginBottom: 16, fontWeight: 600 }}>
          {error}
        </div>
      )}

      <button onClick={handleSave} disabled={saving} style={{
        width: '100%', background: 'var(--blue-header)', color: '#fff',
        border: 'none', borderRadius: 8, padding: 14,
        fontSize: 15, fontWeight: 700, opacity: saving ? 0.7 : 1,
      }}>
        {saving ? 'Saving...' : 'Save Expense →'}
      </button>
    </div>
  )
}
