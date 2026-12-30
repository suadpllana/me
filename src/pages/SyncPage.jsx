import LinkData from '../components/LinkData'
import DataSafety from '../components/DataSafety'

// Sync codes, recovery password and backups for the hosted apps.
export default function SyncPage() {
  return (
    <div className="sync-page">
      <h1>Sync &amp; backup</h1>
      <LinkData />
      <DataSafety />
    </div>
  )
}
