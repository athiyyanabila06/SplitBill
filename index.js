import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { formatIDR, calculateNetting, getPeopleList, formatDate, today, parseIDR } from '../lib/utils'
import { useAdmin } from '../lib/adminContext'

// ─── tiny sub-components inlined so the whole app lives on one page ───────────

function ScanBillPanel() {
  const fileRef = useRef()
  const [stage, setStage] = useState('upload')
  const [preview, setPreview] = useState(null)
  const [scanned, setScanned] = useState(null)
  const [error, setError] = useState('')
  const [splitMode, setSplitMode] = useState('equal')
  const [people, setPeople] = useState([''])
  const [assignments, setAssignments] = useState({})
  const [billName, setBillName] = useState('')
  const [billDate, setBillDate] = useState(today())
  const [paidBy, setPaidBy] = useState('')
  const [saving, setSaving] = useState(false)

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => setPreview({ dataUrl: ev.target.result, file, type: file.type })
    reader.readAsDataURL(file)
  }

  const handleScan = async () => {
    setStage('scanning'); setError('')
    try {
      const base64 = preview.dataUrl.split(',')[1]
      const res = await fetch('/api/scan', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType: preview.type }),
      })
      const data = await res.json()
      if (!data.ok) throw new Error(data.error || 'Scan failed')
      setScanned(data.data)
      setBillName(data.data.restaurant_name || '')
      setBillDate(data.data.date || today())
      const init = {}; data.data.items?.forEach((_, i) => { init[i] = '' }); setAssignments(init)
      setStage('assign')
    } catch (err) { setError(err.message); setStage('upload') }
  }

  const validPeople = people.filter(p => p.trim())
  const calcEqual = () => (!scanned || !validPeople.length) ? 0 : scanned.total / validPeople.length
  const calcItemized = (person) => {
    if (!scanned) return 0
    const sub = scanned.subtotal || 0
    const mine = scanned.items?.filter((_, i) => assignments[i] === person) || []
    const mySum = mine.reduce((s, it) => s + (it.total_price || 0), 0)
    if (!sub) return mySum
    const ratio = mySum / sub
    return mySum + (scanned.tax || 0) * ratio + (scanned.service || 0) * ratio
  }

  const handleSave = async (onSaved) => {
    if (!billName || !paidBy || !validPeople.length) { setError('Fill in bill name, paid by, and at least one person'); return }
    setSaving(true); setError('')
    try {
      const { data: bill, error: e } = await supabase.from('bills').insert({
        name: billName, date: billDate, total_amount: scanned.total,
        paid_by: paidBy, tax: scanned.tax || 0, service: scanned.service || 0, source: 'scan', settled: false,
      }).select().single()
      if (e) throw e
      const rows = splitMode === 'equal'
        ? validPeople.map(p => ({ bill_id: bill.id, person: p, amount: Math.round(calcEqual()), description: `Equal share` }))
        : validPeople.map(p => ({ bill_id: bill.id, person: p, amount: Math.round(calcItemized(p)), description: scanned.items?.filter((_, i) => assignments[i] === p).map(it => it.name).join(', ') || p })).filter(r => r.amount > 0)
      await supabase.from('bill_items').insert(rows)
      onSaved()
    } catch (err) { setError(err.message); setSaving(false) }
  }

  const card = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden', marginBottom: 16 }
  const cardHead = { padding: '10px 14px', background: 'var(--surface-raised)', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: 'var(--blue-header)' }

  return (
    <div>
      <div style={{ background: 'var(--banner-yellow)', borderRadius: 8, padding: '9px 14px', fontSize: 12, color: 'var(--banner-yellow-text)', fontWeight: 600, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 7 }}>
        <span>ℹ</span> Works best with clear, well-lit photos of printed receipts
      </div>

      {stage === 'upload' && (
        <>
          <div onClick={() => fileRef.current?.click()} style={{ border: '2px dashed var(--border-strong)', borderRadius: 12, padding: '44px 24px', textAlign: 'center', cursor: 'pointer', background: 'var(--surface)' }}>
            {preview ? (
              <div><img src={preview.dataUrl} alt="receipt" style={{ maxHeight: 240, maxWidth: '100%', borderRadius: 8, marginBottom: 10 }} /><p style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Tap to change</p></div>
            ) : (
              <div><div style={{ fontSize: 30, color: 'var(--border-strong)', marginBottom: 10 }}>⊡</div><p style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-soft)', marginBottom: 4 }}>Tap to upload receipt photo</p><p style={{ fontSize: 12, color: 'var(--ink-muted)' }}>JPG or PNG · Max 10MB</p></div>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
          {error && <p style={{ color: '#991B1B', background: 'var(--red-bg)', borderRadius: 8, padding: '9px 13px', fontSize: 13, marginTop: 10, fontWeight: 600 }}>{error}</p>}
          {preview && <button onClick={handleScan} style={{ marginTop: 14, width: '100%', background: 'var(--blue-header)', color: '#fff', border: 'none', borderRadius: 8, padding: 13, fontSize: 14, fontWeight: 700 }}>Scan with AI →</button>}
        </>
      )}

      {stage === 'scanning' && (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <div className="spinner" style={{ margin: '0 auto', width: 28, height: 28 }} />
          <p style={{ marginTop: 16, fontWeight: 600 }}>Reading your receipt...</p>
          <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 4 }}>Gemini AI is extracting items, tax, and service</p>
        </div>
      )}

      {stage === 'assign' && scanned && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 18 }}>
            <div style={{ gridColumn: '1/-1' }}><label style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 700, display: 'block', marginBottom: 5 }}>BILL NAME</label><input value={billName} onChange={e => setBillName(e.target.value)} placeholder="Restaurant / Bill name" /></div>
            <div><label style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 700, display: 'block', marginBottom: 5 }}>DATE</label><input type="date" value={billDate} onChange={e => setBillDate(e.target.value)} /></div>
            <div><label style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 700, display: 'block', marginBottom: 5 }}>PAID BY</label><input value={paidBy} onChange={e => setPaidBy(e.target.value)} placeholder="Who paid?" /></div>
          </div>

          <div style={card}>
            <div style={cardHead}><span>Scanned Items</span><span className="font-mono" style={{ color: '#991B1B' }}>{formatIDR(scanned.total)}</span></div>
            {scanned.items?.map((item, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 14px', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                <span>{item.quantity > 1 ? `${item.quantity}× ` : ''}{item.name}</span>
                <span className="font-mono" style={{ fontSize: 12 }}>{formatIDR(item.total_price)}</span>
              </div>
            ))}
            {(scanned.tax > 0 || scanned.service > 0) && (
              <div style={{ padding: '9px 14px', background: 'var(--gold-soft)', fontSize: 12, color: 'var(--gold)' }}>
                {scanned.tax > 0 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Tax {scanned.tax_percent ? `(${scanned.tax_percent}%)` : ''}</span><span className="font-mono">{formatIDR(scanned.tax)}</span></div>}
                {scanned.service > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 3 }}><span>Service {scanned.service_percent ? `(${scanned.service_percent}%)` : ''}</span><span className="font-mono">{formatIDR(scanned.service)}</span></div>}
              </div>
            )}
          </div>

          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)' }}>PEOPLE</span>
              <button onClick={() => setPeople([...people, ''])} style={{ fontSize: 12, background: 'none', border: '1px solid var(--border)', borderRadius: 6, padding: '3px 10px', color: 'var(--blue-header)', fontWeight: 700 }}>+ Add</button>
            </div>
            {people.map((p, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 7 }}>
                <input value={p} onChange={e => { const n = [...people]; n[i] = e.target.value; setPeople(n) }} placeholder={`Person ${i + 1}`} />
                {people.length > 1 && <button onClick={() => setPeople(people.filter((_, j) => j !== i))} style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 6, padding: '0 10px', color: 'var(--ink-muted)', flexShrink: 0 }}>✕</button>}
              </div>
            ))}
          </div>

          <div style={{ marginBottom: 16 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)', display: 'block', marginBottom: 8 }}>SPLIT METHOD</span>
            <div style={{ display: 'flex', gap: 8 }}>
              {[['equal', 'Split Equally'], ['itemized', 'By Menu Item']].map(([val, label]) => (
                <button key={val} onClick={() => setSplitMode(val)} style={{ flex: 1, padding: '9px', borderRadius: 8, fontSize: 13, fontWeight: splitMode === val ? 700 : 500, border: splitMode === val ? '2px solid var(--blue-header)' : '1px solid var(--border)', background: splitMode === val ? 'var(--accent-soft)' : 'var(--surface)', color: splitMode === val ? 'var(--blue-header)' : 'var(--ink-muted)' }}>{label}</button>
              ))}
            </div>
          </div>

          {splitMode === 'itemized' && validPeople.length > 0 && (
            <div style={{ ...card, marginBottom: 16 }}>
              <div style={cardHead}><span>Assign items to people</span></div>
              {scanned.items?.map((item, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 14px', borderBottom: '1px solid var(--border)', gap: 12 }}>
                  <div style={{ flex: 1 }}><p style={{ fontSize: 13 }}>{item.name}</p><p style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{formatIDR(item.total_price)}</p></div>
                  <select value={assignments[i] || ''} onChange={e => setAssignments({ ...assignments, [i]: e.target.value })} style={{ width: 130 }}>
                    <option value="">— assign —</option>
                    {validPeople.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}

          {validPeople.length > 0 && (
            <div style={card}>
              <div style={cardHead}><span>Each person pays</span></div>
              {validPeople.map(p => (
                <div key={p} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 14px', borderBottom: '1px solid var(--border)', fontSize: 14, fontWeight: 600 }}>
                  <span>{p}</span><span className="font-mono" style={{ color: '#991B1B' }}>{formatIDR(splitMode === 'equal' ? calcEqual() : calcItemized(p))}</span>
                </div>
              ))}
            </div>
          )}

          {error && <p style={{ color: '#991B1B', background: 'var(--red-bg)', borderRadius: 8, padding: '9px 13px', fontSize: 13, marginBottom: 12, fontWeight: 600 }}>{error}</p>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => { setStage('upload'); setScanned(null) }} style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 8, padding: '11px 18px', fontSize: 13, fontWeight: 600, color: 'var(--ink-soft)' }}>← Rescan</button>
            <button onClick={() => handleSave(() => window.location.reload())} disabled={saving} style={{ flex: 1, background: 'var(--blue-header)', color: '#fff', border: 'none', borderRadius: 8, padding: 11, fontSize: 14, fontWeight: 700, opacity: saving ? 0.7 : 1 }}>{saving ? 'Saving...' : 'Save Bill →'}</button>
          </div>
        </div>
      )}
    </div>
  )
}

function AddExpensePanel({ onSaved }) {
  const [billName, setBillName] = useState('')
  const [billDate, setBillDate] = useState(today())
  const [paidBy, setPaidBy] = useState('')
  const [items, setItems] = useState([{ person: '', amount: '', description: '' }])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const updateItem = (i, f, v) => { const n = [...items]; n[i] = { ...n[i], [f]: v }; setItems(n) }
  const total = items.reduce((s, it) => s + (parseIDR(it.amount) || 0), 0)

  const handleSave = async () => {
    if (!billName.trim()) { setError('Enter a bill name'); return }
    if (!paidBy.trim()) { setError('Enter who paid'); return }
    if (items.some(it => !it.person.trim() || !it.amount || parseIDR(it.amount) <= 0)) { setError('All rows need a person and amount'); return }
    setSaving(true); setError('')
    try {
      const { data: bill, error: e } = await supabase.from('bills').insert({
        name: billName, date: billDate, total_amount: total,
        paid_by: paidBy, tax: 0, service: 0, source: 'manual', settled: false,
      }).select().single()
      if (e) throw e
      await supabase.from('bill_items').insert(items.map(it => ({ bill_id: bill.id, person: it.person.trim(), amount: parseIDR(it.amount), description: it.description.trim() || null })))
      onSaved()
    } catch (err) { setError(err.message); setSaving(false) }
  }

  return (
    <div>
      <div style={{ background: 'var(--banner-yellow)', borderRadius: 8, padding: '9px 14px', fontSize: 12, color: 'var(--banner-yellow-text)', fontWeight: 600, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 7 }}>
        <span>ℹ</span> For expenses without a receipt — dinners, rides, groceries, etc.
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 18, marginBottom: 14 }}>
        <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)', marginBottom: 12 }}>BILL DETAILS</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div style={{ gridColumn: '1/-1' }}>
            <label style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 600, display: 'block', marginBottom: 5 }}>Bill Name *</label>
            <input value={billName} onChange={e => setBillName(e.target.value)} placeholder="e.g. Dinner at Kilo, Grab to Airport..." />
          </div>
          <div>
            <label style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 600, display: 'block', marginBottom: 5 }}>Date *</label>
            <input type="date" value={billDate} onChange={e => setBillDate(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 600, display: 'block', marginBottom: 5 }}>Paid By *</label>
            <input value={paidBy} onChange={e => setPaidBy(e.target.value)} placeholder="Who paid?" />
          </div>
        </div>
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 18, marginBottom: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)' }}>PER PERSON</p>
          <button onClick={() => setItems([...items, { person: '', amount: '', description: '' }])} style={{ fontSize: 12, background: 'var(--accent-soft)', border: '1px solid var(--border)', borderRadius: 6, padding: '4px 10px', color: 'var(--blue-header)', fontWeight: 700 }}>+ Add Row</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1.5fr 34px', gap: 7, marginBottom: 7 }}>
          {['Person', 'Amount (IDR)', 'Food / Description', ''].map((h, i) => <p key={i} style={{ fontSize: 10, color: 'var(--ink-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{h}</p>)}
        </div>
        {items.map((item, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1.5fr 34px', gap: 7, marginBottom: 7 }}>
            <input value={item.person} onChange={e => updateItem(i, 'person', e.target.value)} placeholder="Name" />
            <input value={item.amount} onChange={e => updateItem(i, 'amount', e.target.value)} placeholder="50000" type="number" min="0" />
            <input value={item.description} onChange={e => updateItem(i, 'description', e.target.value)} placeholder="Nasi goreng..." />
            <button onClick={() => setItems(items.filter((_, j) => j !== i))} disabled={items.length === 1} style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--ink-muted)', opacity: items.length === 1 ? 0.3 : 1, fontSize: 13 }}>✕</button>
          </div>
        ))}
        <div style={{ marginTop: 12, padding: '12px 14px', background: 'var(--accent-soft)', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 13, color: 'var(--blue-header)', fontWeight: 600 }}>Total</span>
          <span className="font-mono" style={{ fontSize: 18, fontWeight: 800, color: 'var(--blue-header)' }}>{formatIDR(total)}</span>
        </div>
      </div>

      {error && <div style={{ color: '#991B1B', background: 'var(--red-bg)', borderRadius: 8, padding: '9px 13px', fontSize: 13, marginBottom: 12, fontWeight: 600 }}>{error}</div>}
      <button onClick={handleSave} disabled={saving} style={{ width: '100%', background: 'var(--blue-header)', color: '#fff', border: 'none', borderRadius: 8, padding: 13, fontSize: 14, fontWeight: 700, opacity: saving ? 0.7 : 1 }}>
        {saving ? 'Saving...' : 'Save Expense →'}
      </button>
    </div>
  )
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────

export default function Home() {
  const { isAdmin } = useAdmin()
  const [activeTab, setActiveTab] = useState('summary')
  const [bills, setBills] = useState([])
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedPerson, setSelectedPerson] = useState('')
  const [showSettleConfirm, setShowSettleConfirm] = useState(false)
  const [settling, setSettling] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => { loadData() }, [])

  // When admin logs out, snap back to summary
  useEffect(() => { if (!isAdmin) setActiveTab('summary') }, [isAdmin])

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 2500) }

  const loadData = async () => {
    setLoading(true)
    const [billsRes, itemsRes] = await Promise.all([
      supabase.from('bills').select('*').eq('settled', false).order('date', { ascending: false }),
      supabase.from('bill_items').select('*, bills!inner(settled)').eq('bills.settled', false),
    ])
    setBills(billsRes.data || [])
    setItems(itemsRes.data || [])
    setLoading(false)
  }

  const people = getPeopleList(bills, items)
  const netting = calculateNetting(bills, items)
  const personBills = selectedPerson ? bills.filter(b => b.paid_by === selectedPerson || items.some(i => i.bill_id === b.id && i.person === selectedPerson)) : []
  const personItems = selectedPerson ? items.filter(i => i.person === selectedPerson) : []
  const personData = netting[selectedPerson]

  const handleSettle = async () => {
    setSettling(true)
    await supabase.from('settlement_history').insert({ settled_at: new Date().toISOString(), summary: netting })
    const ids = bills.map(b => b.id)
    if (ids.length) await supabase.from('bills').update({ settled: true, settled_at: new Date().toISOString() }).in('id', ids)
    setSettling(false)
    setShowSettleConfirm(false)
    showToast('✓ All bills settled')
    loadData()
  }

  const TABS = [
    { id: 'scan', label: '⊡  Scan Bill', adminOnly: true },
    { id: 'add', label: '⊕  Add Expense', adminOnly: true },
    { id: 'summary', label: '◎  Summary', adminOnly: false },
  ]
  const visibleTabs = TABS.filter(t => !t.adminOnly || isAdmin)

  return (
    <div className="animate-fade-in">

      {/* ── TAB STRIP (admin-only tabs appear above Summary) ── */}
      {isAdmin && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 28 }}>
          {visibleTabs.map(tab => {
            const active = activeTab === tab.id
            return (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
                padding: '9px 20px', borderRadius: 8, fontSize: 14,
                fontWeight: active ? 700 : 600,
                border: active ? '2px solid var(--blue-header)' : '1.5px solid var(--border)',
                background: active ? 'var(--blue-header)' : 'var(--surface)',
                color: active ? '#fff' : 'var(--ink-muted)',
                cursor: 'pointer', transition: 'all 0.15s',
              }}>
                {tab.label}
              </button>
            )
          })}
        </div>
      )}

      {/* ── SCAN BILL ── */}
      {activeTab === 'scan' && isAdmin && (
        <div className="animate-fade-in">
          <div style={{ marginBottom: 22 }}>
            <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--blue-header)', marginBottom: 4 }}>Scan Bill</h1>
            <p style={{ fontSize: 14, color: 'var(--ink-muted)' }}>Upload a receipt photo — AI extracts items, tax, and service</p>
          </div>
          <ScanBillPanel />
        </div>
      )}

      {/* ── ADD EXPENSE ── */}
      {activeTab === 'add' && isAdmin && (
        <div className="animate-fade-in">
          <div style={{ marginBottom: 22 }}>
            <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--blue-header)', marginBottom: 4 }}>Add Expense</h1>
            <p style={{ fontSize: 14, color: 'var(--ink-muted)' }}>Manually record a bill or shared expense</p>
          </div>
          <AddExpensePanel onSaved={() => { loadData(); setActiveTab('summary'); showToast('✓ Expense saved') }} />
        </div>
      )}

      {/* ── SUMMARY ── */}
      {activeTab === 'summary' && (
        <div className="animate-fade-in">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 26 }}>
            <div>
              <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--blue-header)', marginBottom: 4 }}>Summary</h1>
              <p style={{ fontSize: 14, color: 'var(--ink-muted)' }}>Current cycle · {bills.length} bill{bills.length !== 1 ? 's' : ''} recorded</p>
            </div>
            {isAdmin && bills.length > 0 && (
              <button onClick={() => setShowSettleConfirm(true)} style={{ background: 'var(--blue-header)', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 18px', fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
                Settle All →
              </button>
            )}
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '60px 0' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
          ) : bills.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 24px', border: '2px dashed var(--border)', borderRadius: 12, color: 'var(--ink-muted)' }}>
              <div style={{ fontSize: 28, marginBottom: 10 }}>◎</div>
              <p style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>No bills recorded yet</p>
              {isAdmin && <p style={{ fontSize: 13 }}>Use Scan Bill or Add Expense above to get started</p>}
            </div>
          ) : (
            <>
              {/* Balance cards */}
              <section style={{ marginBottom: 32 }}>
                <p style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--ink-muted)', marginBottom: 12 }}>Balance Overview</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(155px, 1fr))', gap: 10 }}>
                  {Object.values(netting).map(({ person, net }) => {
                    const pos = net >= 0
                    const sel = selectedPerson === person
                    return (
                      <div key={person} onClick={() => setSelectedPerson(sel ? '' : person)} style={{
                        borderRadius: 10, padding: '13px 15px', cursor: 'pointer',
                        background: pos ? 'var(--green-bg)' : 'var(--red-bg)',
                        border: sel ? `2px solid ${pos ? '#059669' : '#DC2626'}` : '2px solid transparent',
                        transform: sel ? 'scale(1.03)' : 'scale(1)',
                        transition: 'all 0.15s',
                      }}>
                        <p style={{ fontSize: 13, fontWeight: 700, color: pos ? 'var(--green-text)' : 'var(--red-text)', marginBottom: 5 }}>{person}</p>
                        <p style={{ fontSize: 18, fontWeight: 800, color: pos ? 'var(--green-text)' : 'var(--red-text)', fontFamily: 'JetBrains Mono, monospace' }}>{pos ? '+' : ''}{formatIDR(net)}</p>
                        <p style={{ fontSize: 10, fontWeight: 600, marginTop: 3, color: pos ? '#065F46' : '#991B1B', opacity: 0.7 }}>{pos ? 'to receive' : 'to pay'}</p>
                      </div>
                    )
                  })}
                </div>
              </section>

              {/* Person picker pills */}
              <section style={{ marginBottom: 28 }}>
                <p style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--ink-muted)', marginBottom: 12 }}>Personal Breakdown</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 20 }}>
                  {people.map(p => {
                    const sel = selectedPerson === p
                    const pos = (netting[p]?.net ?? 0) >= 0
                    return (
                      <button key={p} onClick={() => setSelectedPerson(sel ? '' : p)} style={{
                        padding: '7px 16px', borderRadius: 24, fontSize: 13,
                        fontWeight: sel ? 700 : 500,
                        border: `1.5px solid ${sel ? (pos ? '#059669' : '#DC2626') : 'var(--border)'}`,
                        background: sel ? (pos ? '#059669' : '#DC2626') : 'var(--surface)',
                        color: sel ? '#fff' : 'var(--ink-muted)',
                        cursor: 'pointer', transition: 'all 0.18s',
                      }}>{p}</button>
                    )
                  })}
                </div>

                {selectedPerson && personData && (
                  <div className="animate-fade-in">
                    <div style={{
                      background: personData.net >= 0 ? 'var(--green-bg)' : 'var(--red-bg)',
                      borderRadius: 10, padding: '16px 20px', marginBottom: 16,
                      display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12,
                    }}>
                      {[['Total Spent', formatIDR(personData.totalOwed), '#991B1B'], ['Total Paid', formatIDR(personData.totalPaid), '#065F46'], [(personData.net >= 0 ? 'To Receive' : 'To Pay'), (personData.net >= 0 ? '+' : '') + formatIDR(personData.net), personData.net >= 0 ? '#065F46' : '#991B1B']].map(([lbl, val, col]) => (
                        <div key={lbl}>
                          <p style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)', marginBottom: 5 }}>{lbl}</p>
                          <p style={{ fontSize: 17, fontWeight: 800, fontFamily: 'JetBrains Mono, monospace', color: col }}>{val}</p>
                        </div>
                      ))}
                    </div>

                    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
                      <div style={{ padding: '10px 14px', background: 'var(--surface-raised)', borderBottom: '1px solid var(--border)', fontSize: 13, fontWeight: 700, color: 'var(--blue-header)' }}>
                        Bills involving {selectedPerson}
                      </div>
                      {personBills.length === 0
                        ? <p style={{ padding: 18, color: 'var(--ink-muted)', fontSize: 13 }}>No bills found</p>
                        : personBills.map(bill => {
                          const bItems = personItems.filter(i => i.bill_id === bill.id)
                          const bTotal = bItems.reduce((s, i) => s + parseFloat(i.amount), 0)
                          const isPayer = bill.paid_by === selectedPerson
                          return (
                            <div key={bill.id} style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: bItems.length ? 8 : 0 }}>
                                <div>
                                  <p style={{ fontSize: 14, fontWeight: 700 }}>{bill.name}</p>
                                  <p style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{formatDate(bill.date)}</p>
                                </div>
                                {isPayer && <span style={{ fontSize: 10, padding: '2px 9px', background: 'var(--green-bg)', color: 'var(--green-text)', borderRadius: 20, fontWeight: 700 }}>Paid this bill</span>}
                              </div>
                              {bItems.length > 0 && (
                                <div style={{ paddingLeft: 10, borderLeft: '3px solid var(--border)' }}>
                                  {bItems.map(item => (
                                    <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '2px 0', color: 'var(--ink-soft)' }}>
                                      <span>{item.description || '—'}</span>
                                      <span className="font-mono" style={{ fontSize: 12 }}>{formatIDR(item.amount)}</span>
                                    </div>
                                  ))}
                                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, paddingTop: 5, marginTop: 4, borderTop: '1px solid var(--border)' }}>
                                    <span>Your share</span>
                                    <span className="font-mono" style={{ color: '#991B1B' }}>{formatIDR(bTotal)}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })}
                    </div>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* ── SETTLE MODAL ── */}
      {showSettleConfirm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(8,20,60,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <div style={{ background: 'var(--surface)', borderRadius: 14, padding: 32, maxWidth: 380, width: '90%' }} className="animate-fade-in">
            <div style={{ background: 'var(--banner-yellow)', borderRadius: 8, padding: '9px 13px', fontSize: 12, color: 'var(--banner-yellow-text)', fontWeight: 600, marginBottom: 16 }}>
              ★ This will archive all bills and reset balances to zero
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--blue-header)', marginBottom: 8 }}>Settle All Bills?</h2>
            <p style={{ fontSize: 14, color: 'var(--ink-soft)', marginBottom: 22, lineHeight: 1.6 }}>
              Marks all {bills.length} current bills as settled. A snapshot is saved. This cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setShowSettleConfirm(false)} style={{ flex: 1, background: 'none', border: '1px solid var(--border)', borderRadius: 8, padding: 10, fontSize: 14, fontWeight: 600, color: 'var(--ink-soft)' }}>Cancel</button>
              <button onClick={handleSettle} disabled={settling} style={{ flex: 1, background: 'var(--blue-header)', color: '#fff', border: 'none', borderRadius: 8, padding: 10, fontSize: 14, fontWeight: 700 }}>{settling ? 'Settling...' : 'Yes, Settle'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── TOAST ── */}
      {toast && (
        <div style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', background: '#065F46', color: '#fff', borderRadius: 8, padding: '12px 22px', fontSize: 14, fontWeight: 600, zIndex: 999 }}>
          {toast}
        </div>
      )}
    </div>
  )
}
