import { useState } from 'react'
import Modal from '../../components/feedback/Modal'
import { PageHeading, Button, Metric, Notice, Table, Empty } from '../../features/governance/Workbench'
import { downloadCsv } from '../../features/governance/demo'
import { ROLE_NAMES } from '../../features/dashboard/demoData'

export default function AuditPage({ events, search, year, live = false, onReload }) {
  const [module, setModule] = useState('ALL')
  const [role, setRole] = useState('ALL')
  const [page, setPage] = useState(1)
  const [detail, setDetail] = useState(null)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  // --- Derived Data ---
  const rows = events.filter(
    e =>
      (live || year === '2027') &&
      (module === 'ALL' || e.module === module) &&
      (role === 'ALL' || e.role === role) &&
      (!from || (e.day || e.iso.slice(0, 10)) >= from) &&
      (!to || (e.day || e.iso.slice(0, 10)) <= to) &&
      `${e.actor} ${e.target} ${e.action} ${e.note}`.toLowerCase().includes(search.toLowerCase())
  )
  const pages = Math.max(1, Math.ceil(rows.length / 8))
  const active = Math.min(page, pages)

  // --- Handlers ---
  const exportRows = () =>
    downloadCsv(
      'audit-aktivitas',
      ['Waktu ISO', 'Waktu WIB', 'Aktor', 'Peran', 'Modul', 'Aksi', 'Target', 'Catatan'],
      rows.map(e => [e.iso, e.time, e.actor, e.role, e.module, e.action, e.target, e.note]),
      { demo: !live }
    )

  // --- Render ---
  return (
    <div className="governance-page">
      {live ? (
        <section className="dash-card work-heading">
          <div>
            <span className="work-eyebrow">JEJAK AKTIVITAS</span>
            <h1>Audit Aktivitas</h1>
            <p>Menampilkan hingga 200 aktivitas terbaru dalam cakupan akses Anda.</p>
          </div>
          <div className="work-actions">
            <Button secondary onClick={onReload}>
              Muat ulang
            </Button>
            <Button icon="download" disabled={!rows.length} onClick={exportRows}>
              Unduh CSV
            </Button>
          </div>
        </section>
      ) : (
        <>
          <PageHeading
            eyebrow="TRANSPARANSI & JEJAK AKTIVITAS"
            title="Audit Log & Jejak Aktivitas Sistem"
            description="Kronologi keputusan, koreksi, perubahan master, pagu, dan penugasan pengguna pada sesi simulasi."
          >
            <Button icon="download" onClick={exportRows}>
              Unduh Log Audit Contoh
            </Button>
          </PageHeading>
          <Notice>
            <strong>Riwayat aktivitas prototipe</strong>
            <p>
              Log menampilkan aksi contoh dan perubahan lokal. Penyimpanan permanen, hash SHA-256,
              enkripsi ledger, serta verifikasi integritas server belum tersedia; tidak ditampilkan
              sebagai klaim kepatuhan.
            </p>
          </Notice>
        </>
      )}

      <div className="work-stats">
        <Metric
          label="Aktivitas dalam filter"
          value={rows.length}
          detail={live ? 'Entri audit tersimpan' : 'Entri data contoh'}
          icon="file"
        />
        <Metric
          label="Keputusan pemeriksaan"
          value={rows.filter(e => e.module === 'Pemeriksaan').length}
          detail="Persetujuan, verifikasi, dan validasi"
          icon="review"
        />
        <Metric
          label="Perubahan tata kelola"
          value={rows.filter(e => ['Master', 'Pagu', 'Pengguna'].includes(e.module)).length}
          detail="Master, pagu, IKU, pengguna"
          icon="tree"
        />
        <Metric
          label="Zona waktu tampilan"
          value="Asia/Jakarta"
          detail="WIB · UTC+07:00"
          icon="clock"
        />
      </div>

      <section className="dash-card work-panel">
        <div className="work-filters">
          <label>
            Modul
            <select
              value={module}
              onChange={e => {
                setModule(e.target.value)
                setPage(1)
              }}
            >
              <option value="ALL">Semua modul</option>
              {[...new Set(events.map(e => e.module))].map(m => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>

          <label>
            Peran
            <select
              value={role}
              onChange={e => {
                setRole(e.target.value)
                setPage(1)
              }}
            >
              <option value="ALL">Semua peran</option>
              {Object.entries(ROLE_NAMES).map(([id, name]) => (
                <option value={id} key={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Dari tanggal
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} />
          </label>

          <label>
            Sampai tanggal
            <input type="date" min={from} value={to} onChange={e => setTo(e.target.value)} />
          </label>

          <Button
            secondary
            onClick={() => {
              setModule('ALL')
              setRole('ALL')
              setFrom('')
              setTo('')
              setPage(1)
            }}
          >
            Reset
          </Button>
        </div>
      </section>

      <section className="dash-card">
        <div className="work-panel work-section-title">
          <h2>Buku Catatan Aktivitas</h2>
          <span className="work-pill">{rows.length} entri</span>
        </div>

        <Table
          caption={live ? 'Audit aktivitas' : 'Audit aktivitas contoh'}
          headers={[
            'Waktu & Tanggal (WIB)',
            'Aktor & Identitas',
            'Modul',
            'Aksi Dilakukan',
            'Target / Entitas',
            'Rincian'
          ]}
        >
          {rows.slice((active - 1) * 8, active * 8).map(e => (
            <tr key={e.id}>
              <td>
                {e.time}
                <small>{e.iso}</small>
              </td>
              <td>
                <strong>{e.actor}</strong>
                <small>{ROLE_NAMES[e.role] || e.role}</small>
              </td>
              <td>{e.module}</td>
              <td>
                <span className="work-pill">{e.action}</span>
              </td>
              <td>{e.target}</td>
              <td>
                <Button secondary icon="eye" onClick={() => setDetail(e)}>
                  Lihat Detail
                </Button>
              </td>
            </tr>
          ))}
        </Table>

        {!rows.length && (
          <Empty>
            {live && !events.length ? 'Belum ada aktivitas audit yang tercatat.' : undefined}
          </Empty>
        )}

        <div className="work-panel work-section-title">
          <small>
            Halaman {active} dari {pages} · {rows.length} aktivitas
          </small>
          <div className="work-actions">
            <Button secondary disabled={active <= 1} onClick={() => setPage(active - 1)}>
              Sebelumnya
            </Button>
            <Button secondary disabled={active >= pages} onClick={() => setPage(active + 1)}>
              Selanjutnya
            </Button>
          </div>
        </div>
      </section>

      {detail && (
        <Modal
          title="Detail Aktivitas Audit"
          eyebrow={live ? 'SIPADU · AUDIT AKTIVITAS' : undefined}
          onClose={() => setDetail(null)}
        >
          <div className="work-form">
            <span className="work-pill">{detail.action}</span>
            <p>
              <strong>{detail.target}</strong>
              <br />
              {detail.actor} · {ROLE_NAMES[detail.role] || detail.role}
              <br />
              {detail.time}
            </p>
            {detail.note && <p>{detail.note}</p>}
            {(detail.before || detail.after) && (
              <Notice>
                <strong>Sebelum → Sesudah</strong>
                <p>
                  {detail.before || '—'} → {detail.after || '—'}
                </p>
              </Notice>
            )}
            <small>
              {!live && 'Data contoh · '}ID {detail.id}
            </small>
          </div>
        </Modal>
      )}
    </div>
  )
}