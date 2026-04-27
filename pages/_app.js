import '../styles/globals.css'
import Layout from '../components/Layout'
import { AdminProvider } from '../lib/adminContext'

export default function App({ Component, pageProps }) {
  return (
    <AdminProvider>
      <Layout>
        <Component {...pageProps} />
      </Layout>
    </AdminProvider>
  )
}
