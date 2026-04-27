import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { formatIDR, formatDate } from '../lib/utils'
import { useAdmin } from '../lib/adminContext'

export default function History() {
  const { isAdmin } = useAdmin()
  const [bills, setBills] = useState([])
  const [settlements, setSettlements] = useState([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState(null)
  const [tab, setTab] = useState('bills')

  useEffect(() => { loadData() }, [])

  const loadData = async () => {
    const [billsRes, settleRes] = await Promise.all([
      supabase.from('bills').select('*, bill_items(*)').eq('settled', true).order('settled_at', { ascending: false }),
      supabase.from('settlement_history').select('*').order('settled_at', { ascending: false }),
    ])
    setBills(billsRes.data || [])
    setSettlements(settleRes.data || [])
    setLoading(false)
  }

  const handleDelete = async (billId) => {
    if (!confirm('Delete this bill permanently?')) return
    await supabase.from('bills').delete().eq('id', billId)
    setBills(bills.filter(b => b.id !== billId))
  }

  if (!isAdmin) return (
    <div style={{ textAlign: 'center', padding: '80px 0' }}>
      <div style={{ background: 'var(--banner-yellow)', borderRadius: 10, padding: '14px 20px', fontSize: 13, color: 'var(--banner-yellow-text)', fontWeight: 600, maxWidth: 360, margin: '0 auto', textAlign: 'left' }}>
        ★ Admin access is required to view history
      </div>
    </div>
  )

  if (loading) return <div style={{ textAlign: 'center', padding: '80px 0' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>

  return (
    <div className="animate-fade-in">
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--blue-header)', letterSpacing: '-0.5px', marginBottom: 4 }}>History</h1>
        <p style={{ color: 'var(--ink-muted)', fontSize: 14 }}>Past settled bills and monthly snapshots</p>
      </div>

      <div style={{ display: 'flex', gap: 0, borderBottom: '2px solid var(--border)', marginBottom: 24 }}>
        {[['bills', `Settled Bills (${bills.length})`], ['settlements', `Settlements (${settlements.length})`]].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} style={{
            background: 'none', border: 'none', padding: '10px 20px',
            fontSize: 14, fontWeight: tab === id ? 700 : 500,
            color: tab === id ? 'var(--blue-header)' : 'var(--ink-muted)',
            borderBottom: tab === id ? '2px solid var(--blue-header)' : '2px solid transparent',
            marginBottom: -2, cursor: 'pointer', transition: 'all 0.15s',
          }}>{label}</button>
        ))}
      </div>

      {tab === 'bills' && (
        bills.length === 0
          ? <p style={{ color: 'var(--ink-muted)', textAlign: 'center', padding: '48px 0' }}>No settled bills yet</p>
          : bills.map(bill => (
            <div key={bill.id} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, marginBottom: 10, overflow: 'hidden' }}>
              <div style={{ padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }} onClick={() => setExpanded(expanded === bill.id ? null : bill.id)}>
                <div>
                  <p style={{ fontWeight: 700, fontSize: 15 }}>{bill.name}</p>
                  <p style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{formatDate(bill.date)} · Paid by {bill.paid_by}</p>
                </div>
                <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="font-mono" style={{ fontSize: 15, fontWeight: 700 }}>{formatIDR(bill.total_amount)}</span>
                  <span style={{ fontSize: 11, background: 'var(--green-bg)', color: 'var(--green-text)', padding: '3px 10px', borderRadius: 20, fontWeight: 700 }}>Settled</span>
                  <span style={{ color: 'var(--ink-muted)', fontSize: 16 }}>{expanded === bill.id ? '↑' : '↓'}</span>
                </div>
              </div>
              {expanded === bill.id && (
                <div style={{ borderTop: '1px solid var(--border)', background: 'var(--surface-raised)' }}>
                  {bill.bill_items?.map(item => (
                    <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 16px', fontSize: 13, borderBottom: '1px solid var(--border)', color: 'var(--ink-soft)' }}>
                      <span>{item.person} — {item.description || '—'}</span>
                      <span className="font-mono">{formatIDR(item.amount)}</span>
                    </div>
                  ))}
                  <div style={{ padding: '10px 16px', textAlign: 'right' }}>
                    <button onClick={() => handleDelete(bill.id)} style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 12px', fontSize: 12, color: '#991B1B', fontWeight: 600 }}>Delete permanently</button>
                  </div>
                </div>
              )}
            </div>
          ))
      )}

      {tab === 'settlements' && (
        settlements.length === 0
          ? <p style={{ color: 'var(--ink-muted)', textAlign: 'center', padding: '48px 0' }}>No settlements recorded yet</p>
          : settlements.map(s => {
            const summary = s.summary || {}
            const date = new Date(s.settled_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
            return (
              <div key={s.id} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, marginBottom: 10, overflow: 'hidden' }}>
                <div style={{ padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }} onClick={() => setExpanded(expanded === s.id ? null : s.id)}>
                  <div>
                    <p style={{ fontWeight: 700, fontSize: 15 }}>Settlement — {date}</p>
                    <p style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{Object.keys(summary).length} people</p>
                  </div>
                  <span style={{ color: 'var(--ink-muted)', fontSize: 16 }}>{expanded === s.id ? '↑' : '↓'}</span>
                </div>
                {expanded === s.id && (
                  <div style={{ borderTop: '1px solid var(--border)', background: 'var(--surface-raised)' }}>
                    {Object.values(summary).map(({ person, net, totalPaid, totalOwed }) => (
                      <div key={person} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 16px', fontSize: 13, borderBottom: '1px solid var(--border)' }}>
                        <span style={{ fontWeight: 700 }}>{person}</span>
                        <div style={{ textAlign: 'right' }}>
                          <p style={{ color: 'var(--ink-muted)', fontSize: 12 }}>Spent {formatIDR(totalOwed)} · Paid {formatIDR(totalPaid)}</p>
                          <p className="font-mono" style={{ fontWeight: 800, color: net >= 0 ? 'var(--green-text)' : '#991B1B' }}>
                            {net >= 0 ? '+' : ''}{formatIDR(net)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })
      )}
    </div>
  )
}
