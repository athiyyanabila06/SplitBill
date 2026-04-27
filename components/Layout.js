import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useAdmin } from '../lib/adminContext'
import Head from 'next/head'

export default function Layout({ children }) {
  const router = useRouter()
  const { isAdmin, login, logout } = useAdmin()
  const [showLogin, setShowLogin] = useState(false)
  const [pw, setPw] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoggingIn(true)
    setLoginError('')
    const ok = await login(pw)
    setLoggingIn(false)
    if (ok) { setShowLogin(false); setPw('') }
    else setLoginError('Wrong password')
  }

  return (
    <>
      <Head>
        <title>SORH IT SplitBill</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </Head>

      <div style={{ minHeight: '100vh', background: 'var(--bg-page)', display: 'flex', flexDirection: 'column' }}>

        {/* ── TOP HEADER ── */}
        <header style={{
          background: 'var(--blue-header)',
          height: 56,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0 28px',
          flexShrink: 0,
        }}>
          <Link href="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 30, height: 30, borderRadius: 8,
              background: 'rgba(255,255,255,0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 14, fontWeight: 800, color: '#fff',
            }}>S</div>
            <span style={{ fontSize: 17, fontWeight: 800, color: '#fff', letterSpacing: '-0.3px' }}>
              SORH IT <span style={{ fontWeight: 400, opacity: 0.85 }}>SplitBill</span>
            </span>
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {isAdmin ? (
              <>
                <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)' }}>Admin Mode</span>
                <button onClick={logout} style={{
                  background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.3)',
                  borderRadius: 6, padding: '5px 14px', fontSize: 12, color: '#fff', fontWeight: 600,
                }}>Exit</button>
              </>
            ) : (
              <button onClick={() => setShowLogin(true)} style={{
                background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.3)',
                borderRadius: 6, padding: '6px 16px', fontSize: 13, color: '#fff', fontWeight: 700,
              }}>Admin Login</button>
            )}
          </div>
        </header>

        {/* ── ADMIN TAB BAR (only when admin) ── */}
        {isAdmin && (
          <div style={{
            background: 'var(--blue-sidebar)',
            display: 'flex', alignItems: 'center',
            padding: '0 28px',
            gap: 4,
          }}>
            {[
              { href: '/scan', label: '⊡  Scan Bill' },
              { href: '/add',  label: '⊕  Add Expense' },
            ].map(item => {
              const active = router.pathname === item.href
              return (
                <Link key={item.href} href={item.href} style={{ textDecoration: 'none' }}>
                  <div style={{
                    padding: '10px 18px',
                    fontSize: 13, fontWeight: active ? 700 : 600,
                    color: active ? 'var(--blue-header)' : 'rgba(255,255,255,0.85)',
                    background: active ? '#fff' : 'transparent',
                    borderRadius: active ? '6px 6px 0 0' : 0,
                    borderBottom: active ? 'none' : '2px solid transparent',
                    transition: 'all 0.15s',
                    marginBottom: active ? 0 : undefined,
                  }}>
                    {item.label}
                  </div>
                </Link>
              )
            })}

            {/* History tab for admin */}
            <Link href="/history" style={{ textDecoration: 'none' }}>
              <div style={{
                padding: '10px 18px',
                fontSize: 13, fontWeight: router.pathname === '/history' ? 700 : 600,
                color: router.pathname === '/history' ? 'var(--blue-header)' : 'rgba(255,255,255,0.85)',
                background: router.pathname === '/history' ? '#fff' : 'transparent',
                borderRadius: router.pathname === '/history' ? '6px 6px 0 0' : 0,
                transition: 'all 0.15s',
              }}>
                ≡  History
              </div>
            </Link>
          </div>
        )}

        {/* ── INFO BANNER (non-admin only) ── */}
        {!isAdmin && (
          <div style={{
            background: 'var(--banner-yellow)',
            borderBottom: '1px solid #D4E000',
            padding: '8px 28px',
            fontSize: 13, color: 'var(--banner-yellow-text)', fontWeight: 600,
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <span>ℹ</span> Select your name from the dropdown below to see your personal bill breakdown.
          </div>
        )}

        {/* ── MAIN ── */}
        <main style={{ flex: 1, maxWidth: 860, width: '100%', margin: '0 auto', padding: '36px 28px 80px' }}>
          {children}
        </main>
      </div>

      {/* ── LOGIN MODAL ── */}
      {showLogin && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(8,20,60,0.55)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999,
        }} onClick={e => { if (e.target === e.currentTarget) setShowLogin(false) }}>
          <div style={{
            background: 'var(--surface)', borderRadius: 14,
            padding: '36px 32px', width: '100%', maxWidth: 360,
            border: '1px solid var(--border)',
          }} className="animate-fade-in">
            <div style={{
              background: 'var(--banner-yellow)', borderRadius: 8,
              padding: '10px 14px', fontSize: 12,
              color: 'var(--banner-yellow-text)', fontWeight: 600, marginBottom: 20,
            }}>
              ★ Only the admin can add or edit expenses
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--blue-header)', marginBottom: 6 }}>Admin Login</h2>
            <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginBottom: 20 }}>Enter your password to unlock editing features</p>
            <form onSubmit={handleLogin}>
              <input type="password" placeholder="Password" value={pw} onChange={e => setPw(e.target.value)} autoFocus style={{ marginBottom: 8 }} />
              {loginError && <p style={{ fontSize: 12, color: '#991B1B', marginBottom: 8 }}>{loginError}</p>}
              <button type="submit" disabled={loggingIn} style={{
                width: '100%', background: 'var(--blue-header)', color: '#fff',
                border: 'none', borderRadius: 8, padding: '11px',
                fontSize: 14, fontWeight: 700, marginTop: 8, opacity: loggingIn ? 0.7 : 1,
              }}>
                {loggingIn ? 'Checking...' : 'Enter →'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
