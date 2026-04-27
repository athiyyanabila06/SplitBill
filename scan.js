import { useState, useRef } from 'react'
import { useRouter } from 'next/router'
import { supabase } from '../lib/supabase'
import { formatIDR, today } from '../lib/utils'
import { useAdmin } from '../lib/adminContext'

export default function ScanBill() {
  const router = useRouter()
  const { isAdmin } = useAdmin()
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

  if (!isAdmin) return (
    <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--ink-muted)' }}>
      <div style={{ background: 'var(--banner-yellow)', borderRadius: 10, padding: '14px 20px', fontSize: 13, color: 'var(--banner-yellow-text)', fontWeight: 600, maxWidth: 360, margin: '0 auto 20px', textAlign: 'left' }}>
        ★ Admin access is required to scan bills
      </div>
    </div>
  )

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => setPreview({ dataUrl: ev.target.result, file, type: file.type })
    reader.readAsDataURL(file)
  }

  const handleScan = async () => {
    if (!preview) return
    setStage('scanning')
    setError('')
    try {
      const base64 = preview.dataUrl.split(',')[1]
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType: preview.type }),
      })
      const data = await res.json()
      if (!data.ok) throw new Error(data.error || 'Scan failed')
      setScanned(data.data)
      setBillName(data.data.restaurant_name || '')
      setBillDate(data.data.date || today())
      const init = {}
      data.data.items?.forEach((_, i) => { init[i] = '' })
      setAssignments(init)
      setStage('assign')
    } catch (err) {
      setError(err.message)
      setStage('upload')
    }
  }

  const addPerson = () => setPeople([...people, ''])
  const removePerson = (i) => setPeople(people.filter((_, idx) => idx !== i))
  const updatePerson = (i, val) => { const n = [...people]; n[i] = val; setPeople(n) }
  const validPeople = people.filter(p => p.trim())

  const calcEqualShare = () => (!scanned || validPeople.length === 0) ? 0 : scanned.total / validPeople.length

  const calcItemizedForPerson = (person) => {
    if (!scanned) return 0
    const subtotal = scanned.subtotal || 0
    const myItems = scanned.items?.filter((_, i) => assignments[i] === person) || []
    const mySubtotal = myItems.reduce((s, it) => s + (it.total_price || 0), 0)
    if (subtotal === 0) return mySubtotal
    const ratio = mySubtotal / subtotal
    return mySubtotal + (scanned.tax || 0) * ratio + (scanned.service || 0) * ratio
  }

  const handleSave = async () => {
    if (!billName || !paidBy || validPeople.length === 0) { setError('Please fill in bill name, paid by, and add at least one person'); return }
    setSaving(true); setError('')
    try {
      const { data: bill, error: billErr } = await supabase.from('bills').insert({
        name: billName, date: billDate, total_amount: scanned.total,
        paid_by: paidBy, tax: scanned.tax || 0, service: scanned.service || 0,
        source: 'scan', settled: false,
      }).select().single()
      if (billErr) throw billErr
      const itemRows = splitMode === 'equal'
        ? validPeople.map(person => ({ bill_id: bill.id, person, amount: Math.round(calcEqualShare()), description: `Equal share of ${billName}` }))
        : validPeople.map(person => ({ bill_id: bill.id, person, amount: Math.round(calcItemizedForPerson(person)), description: scanned.items?.filter((_, i) => assignments[i] === person).map(it => it.name).join(', ') || person })).filter(r => r.amount > 0)
      await supabase.from('bill_items').insert(itemRows)
      router.push('/')
    } catch (err) { setError(err.message); setSaving(false) }
  }

  const sectionLabel = { fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--ink-muted)', marginBottom: 12, display: 'block' }
  const card = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden', marginBottom: 20 }
  const cardHeader = { padding: '11px 16px', background: 'var(--surface-raised)', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }

  return (
    <div className="animate-fade-in">
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--blue-header)', letterSpacing: '-0.5px', marginBottom: 4 }}>Scan Bill</h1>
        <p style={{ color: 'var(--ink-muted)', fontSize: 14 }}>Upload a receipt photo — AI will extract items, tax, and service</p>
      </div>

      {/* Info banner */}
      <div style={{ background: 'var(--banner-yellow)', borderRadius: 8, padding: '10px 16px', fontSize: 13, color: 'var(--banner-yellow-text)', fontWeight: 600, marginBottom: 24, display: 'flex', alignItems: 'center', gap: 8 }}>
        <span>ℹ</span> Works best with clear, well-lit photos of printed receipts
      </div>

      {stage === 'upload' && (
        <div>
          <div onClick={() => fileRef.current?.click()} style={{ border: '2px dashed var(--border-strong)', borderRadius: 12, padding: '48px 32px', textAlign: 'center', cursor: 'pointer', background: 'var(--surface)', transition: 'border-color 0.15s' }}>
            {preview ? (
              <div>
                <img src={preview.dataUrl} alt="receipt" style={{ maxHeight: 280, maxWidth: '100%', borderRadius: 8, marginBottom: 12 }} />
                <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>Tap to change image</p>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: 36, marginBottom: 12, color: 'var(--border-strong)' }}>⊡</div>
                <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink-soft)', marginBottom: 6 }}>Tap to upload receipt photo</p>
                <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>JPG or PNG · Max 10MB</p>
              </div>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
          {error && <p style={{ color: '#991B1B', background: 'var(--red-bg)', borderRadius: 8, padding: '10px 14px', fontSize: 14, marginTop: 12 }}>{error}</p>}
          {preview && (
            <button onClick={handleScan} style={{ marginTop: 16, width: '100%', background: 'var(--blue-header)', color: '#fff', border: 'none', borderRadius: 8, padding: 14, fontSize: 15, fontWeight: 700 }}>
              Scan with AI →
            </button>
          )}
        </div>
      )}

      {stage === 'scanning' && (
        <div style={{ textAlign: 'center', padding: '80px 0' }}>
          <div className="spinner" style={{ margin: '0 auto', width: 32, height: 32 }} />
          <p style={{ marginTop: 20, fontSize: 16, fontWeight: 600 }}>Reading your receipt...</p>
          <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 6 }}>Gemini AI is extracting items, tax, and service charges</p>
        </div>
      )}

      {stage === 'assign' && scanned && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 24 }}>
            <div style={{ gridColumn: '1/-1' }}>
              <label style={{ ...sectionLabel }}>Bill Name</label>
              <input value={billName} onChange={e => setBillName(e.target.value)} placeholder="Restaurant / Bill name" />
            </div>
            <div>
              <label style={{ ...sectionLabel }}>Date</label>
              <input type="date" value={billDate} onChange={e => setBillDate(e.target.value)} />
            </div>
            <div>
              <label style={{ ...sectionLabel }}>Paid By</label>
              <input value={paidBy} onChange={e => setPaidBy(e.target.value)} placeholder="Who paid?" />
            </div>
          </div>

          <div style={card}>
            <div style={cardHeader}>
              <p style={{ fontWeight: 700, fontSize: 14, color: 'var(--blue-header)' }}>Scanned Items</p>
              <p className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: '#991B1B' }}>{formatIDR(scanned.total)}</p>
            </div>
            {scanned.items?.map((item, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 16px', borderBottom: '1px solid var(--border)', fontSize: 14 }}>
                <span>{item.quantity > 1 ? `${item.quantity}× ` : ''}{item.name}</span>
                <span className="font-mono" style={{ fontSize: 13 }}>{formatIDR(item.total_price)}</span>
              </div>
            ))}
            {(scanned.tax > 0 || scanned.service > 0) && (
              <div style={{ padding: '10px 16px', background: 'var(--gold-soft)', fontSize: 13, color: 'var(--gold)' }}>
                {scanned.tax > 0 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Tax {scanned.tax_percent ? `(${scanned.tax_percent}%)` : ''}</span><span className="font-mono">{formatIDR(scanned.tax)}</span></div>}
                {scanned.service > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}><span>Service {scanned.service_percent ? `(${scanned.service_percent}%)` : ''}</span><span className="font-mono">{formatIDR(scanned.service)}</span></div>}
              </div>
            )}
          </div>

          <div style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ ...sectionLabel, marginBottom: 0 }}>People</span>
              <button onClick={addPerson} style={{ fontSize: 12, background: 'none', border: '1px solid var(--border)', borderRadius: 6, padding: '4px 10px', color: 'var(--blue-header)', fontWeight: 600 }}>+ Add</button>
            </div>
            {people.map((p, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <input value={p} onChange={e => updatePerson(i, e.target.value)} placeholder={`Person ${i + 1}`} />
                {people.length > 1 && <button onClick={() => removePerson(i)} style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 6, padding: '0 10px', color: 'var(--ink-muted)', flexShrink: 0 }}>✕</button>}
              </div>
            ))}
          </div>

          <div style={{ marginBottom: 20 }}>
            <span style={{ ...sectionLabel }}>Split Method</span>
            <div style={{ display: 'flex', gap: 10 }}>
              {[['equal', 'Split Equally'], ['itemized', 'By Menu Item']].map(([val, label]) => (
                <button key={val} onClick={() => setSplitMode(val)} style={{
                  flex: 1, padding: 10, borderRadius: 8, fontSize: 14,
                  fontWeight: splitMode === val ? 700 : 500,
                  border: splitMode === val ? `2px solid var(--blue-header)` : '1px solid var(--border)',
                  background: splitMode === val ? 'var(--accent-soft)' : 'var(--surface)',
                  color: splitMode === val ? 'var(--blue-header)' : 'var(--ink-muted)',
                }}>{label}</button>
              ))}
            </div>
          </div>

          {splitMode === 'itemized' && validPeople.length > 0 && (
            <div style={{ ...card }}>
              <div style={cardHeader}><p style={{ fontWeight: 700, fontSize: 14, color: 'var(--blue-header)' }}>Assign items to people</p></div>
              {scanned.items?.map((item, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 16px', borderBottom: '1px solid var(--border)', gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: 14 }}>{item.name}</p>
                    <p style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{formatIDR(item.total_price)}</p>
                  </div>
                  <select value={assignments[i] || ''} onChange={e => setAssignments({ ...assignments, [i]: e.target.value })} style={{ width: 140 }}>
                    <option value="">— assign —</option>
                    {validPeople.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}

          {validPeople.length > 0 && (
            <div style={card}>
              <div style={cardHeader}><p style={{ fontWeight: 700, fontSize: 14, color: 'var(--blue-header)' }}>Each person pays</p></div>
              {validPeople.map(person => (
                <div key={person} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 16px', borderBottom: '1px solid var(--border)', fontSize: 14, fontWeight: 600 }}>
                  <span>{person}</span>
                  <span className="font-mono" style={{ color: '#991B1B' }}>{formatIDR(splitMode === 'equal' ? calcEqualShare() : calcItemizedForPerson(person))}</span>
                </div>
              ))}
            </div>
          )}

          {error && <p style={{ color: '#991B1B', background: 'var(--red-bg)', borderRadius: 8, padding: '10px 14px', fontSize: 14, marginBottom: 12 }}>{error}</p>}

          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => { setStage('upload'); setScanned(null) }} style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 8, padding: '12px 20px', fontSize: 14, fontWeight: 600, color: 'var(--ink-soft)' }}>← Rescan</button>
            <button onClick={handleSave} disabled={saving} style={{ flex: 1, background: 'var(--blue-header)', color: '#fff', border: 'none', borderRadius: 8, padding: 12, fontSize: 15, fontWeight: 700, opacity: saving ? 0.7 : 1 }}>
              {saving ? 'Saving...' : 'Save Bill →'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
