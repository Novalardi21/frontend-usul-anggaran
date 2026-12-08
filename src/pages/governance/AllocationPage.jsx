import { useState } from 'react'
import { PageHeading, Button, Metric, Notice, Tabs, Table, Empty } from '../../features/governance/Workbench'
import RecordDialog from '../../features/governance/RecordDialog'
import { allocationUsage, downloadCsv } from '../../features/governance/demo'
import { formatMoney } from '../../utils/format'

export default function AllocationPage({
  allocations,
  units,
  ikus,
  proposals,
  role,
  year,
  search,
  onSave,
  onAudit,
  notify
}) {
  const [tab, setTab] = useState('allocations')
  const [source, setSource] = useState('ALL')
  const [dialog, setDialog] = useState(null)

  // --- Derived Data ---
  const scoped = ['OPERATOR', 'PIMPINAN'].includes(role)
  const admin = role === 'ADMIN'
  const rows = allocations.filter(
    a =>
      a.year === year &&
      (!scoped || a.unitId === 'TI') &&
      (source === 'ALL' || a.source === source) &&
      `${units.find(u => u.id === a.unitId)?.name} ${a.activity}`
        .toLowerCase()
        .includes(search.toLowerCase())
  )
  const total = rows.reduce((n, a) => n + a.amount, 0)

  // --- Handlers ---
  function save(v) {
    const amount = Number(v.amount)
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new Error('Nominal harus berupa rupiah bulat dan tidak negatif.')
    }

    const existing = allocations.find(
      a =>
        a.unitId === v.unitId &&
        a.source === v.source &&
        a.year === year &&
        a.activity === v.activity
    )
    if (existing && existing.id !== dialog?.id) {
      throw new Error('Alokasi unit, kegiatan, tahun, dan sumber sudah ada.')
    }

    const record = {
      ...v,
      id: dialog?.id || `${v.unitId}-${v.source}-${v.activity}`,
      year,
      amount
    }
    const use = allocationUsage(proposals, record)
    if (use.remaining < 0) {
      throw new Error(
        `Pagu kurang dari nilai terikat ${formatMoney(use.validated + use.committed)}.`
      )
    }

    onSave('allocations', record)
  }

  // --- Render ---
  return (
    <div className="governance-page">
      <PageHeading
        title="Alokasi Pagu Anggaran & Sasaran Target IKU"
        description="Penetapan plafon per unit, kegiatan, tahun, dan sumber dana. Saldo BOPTN dan PNBP diperiksa terpisah."
      >
        <Button
          secondary
          icon="download"
          onClick={() =>
            downloadCsv(
              'matriks-alokasi',
              ['Unit', 'Kegiatan', 'Sumber', 'Tahun', 'Pagu', 'Tervalidasi', 'Komitmen', 'Sisa'],
              rows.map(a => {
                const u = allocationUsage(proposals, a)
                return [
                  a.unitId,
                  a.activity,
                  a.source,
                  a.year,
                  a.amount,
                  u.validated,
                  u.committed,
                  u.remaining
                ]
              })
            )
          }
        >
          Unduh Matriks Alokasi
        </Button>
        <Button
          secondary
          icon="shield"
          onClick={() =>
            notify(
              rows.some(a => allocationUsage(proposals, a).remaining < 0)
                ? 'Ditemukan alokasi di bawah komitmen. Periksa baris defisit.'
                : 'Pemeriksaan hitung contoh: seluruh sisa alokasi dalam filter tidak negatif.'
            )
          }
        >
          Validasi Keseimbangan
        </Button>
        {admin && (
          <Button icon="plus" onClick={() => setDialog({})}>
            Alokasikan Pagu Baru
          </Button>
        )}
      </PageHeading>

      <Tabs
        items={[
          ['allocations', 'Alokasi Pagu Unit & Kegiatan'],
          ['ikus', 'Master Target IKU 1–8'],
          ['history', 'Riwayat Penyesuaian']
        ]}
        value={tab}
        onChange={setTab}
      />

      <div className="work-stats">
        <Metric
          label="Total plafon dalam cakupan"
          value={formatMoney(total)}
          detail={`TA ${year} · ${rows.length} alokasi`}
        />
        <Metric
          label="Pagu BOPTN"
          value={formatMoney(rows.filter(a => a.source === 'BOPTN').reduce((n, a) => n + a.amount, 0))}
          detail="Operasional dan praktikum"
          icon="coin"
        />
        <Metric
          label="Pagu PNBP"
          value={formatMoney(rows.filter(a => a.source === 'PNBP').reduce((n, a) => n + a.amount, 0))}
          detail="Pengembangan dan layanan"
          icon="wallet"
        />
        <Metric
          label="Kendali saldo"
          value="Per Sumber"
          detail="Perubahan di bawah komitmen ditolak"
          icon="lock"
          tone="success"
        />
      </div>

      {tab === 'allocations' ? (
        <div className="work-two-column">
          <section className="dash-card">
            <div className="work-panel work-section-title">
              <h2>Distribusi Pagu Unit & Kegiatan</h2>
              <select
                value={source}
                aria-label="Sumber alokasi"
                onChange={e => setSource(e.target.value)}
              >
                <option value="ALL">Semua sumber</option>
                <option>BOPTN</option>
                <option>PNBP</option>
              </select>
            </div>

            <Table
              caption="Distribusi alokasi pagu"
              headers={[
                'Unit & Kegiatan',
                'Sumber',
                'Pagu Plafon',
                'Tervalidasi',
                'Komitmen Berjalan',
                'Sisa Dapat Diajukan',
                'Aksi'
              ]}
            >
              {rows.map(a => {
                const u = allocationUsage(proposals, a)
                return (
                  <tr key={a.id}>
                    <td>
                      <strong>{units.find(r => r.id === a.unitId)?.name || a.unitId}</strong>
                      <small>
                        {a.activity} · TA {a.year}
                      </small>
                    </td>
                    <td>
                      <span className="source-pill">{a.source}</span>
                    </td>
                    {[a.amount, u.validated, u.committed, u.remaining].map((n, i) => (
                      <td key={i} className="numeric">
                        {formatMoney(n)}
                      </td>
                    ))}
                    <td>
                      {admin ? (
                        <Button secondary onClick={() => setDialog(a)}>
                          Ubah
                        </Button>
                      ) : (
                        <span className="work-pill gray">Baca saja</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </Table>

            {!rows.length && <Empty />}
          </section>

          <section className="dash-card work-panel">
            <h2>Target IKU Terhubung</h2>
            <p>Rencana dukungan; capaian aktual belum terhubung.</p>

            <div className="work-stack">
              {ikus
                .filter(i => i.year === year)
                .slice(0, 4)
                .map(i => (
                  <div className="work-iku-card" key={i.code}>
                    <strong>
                      {i.code}: {i.name}
                    </strong>
                    <p>
                      Target {i.target}
                      {i.unit}
                    </p>
                    <div className="meter">
                      <span style={{ width: `${i.target}%` }} />
                    </div>
                  </div>
                ))}
              <Button secondary onClick={() => setTab('ikus')}>
                Detail Lengkap 8 IKU
              </Button>
            </div>
          </section>
        </div>
      ) : tab === 'ikus' ? (
        <section className="dash-card work-panel">
          <div className="work-section-title">
            <h2>Master Target IKU Tahun {year}</h2>
          </div>

          <Table
            caption="Master target IKU"
            headers={['Kode', 'Nama Indikator', 'Tahun', 'Target', 'Satuan / Metode', 'Aksi']}
          >
            {ikus
              .filter(i => i.year === year)
              .map(i => (
                <tr key={i.code}>
                  <td>{i.code}</td>
                  <td>{i.name}</td>
                  <td>{i.year}</td>
                  <td className="numeric">{i.target}</td>
                  <td>
                    {i.unit}
                    <small>{i.method}</small>
                  </td>
                  <td>
                    {admin ? (
                      <Button secondary onClick={() => setDialog({ iku: i })}>
                        Ubah Target
                      </Button>
                    ) : (
                      'Baca saja'
                    )}
                  </td>
                </tr>
              ))}
          </Table>

          <Notice>
            Definisi kontribusi dan satuan target perlu disahkan pemilik proses. Target contoh
            tidak diperlakukan sebagai bukti capaian IKU.
          </Notice>
        </section>
      ) : (
        <section className="dash-card work-panel">
          <h2>Riwayat Penyesuaian Pagu</h2>
          <p>
            Setiap perubahan nominal dan target dalam sesi ini tercatat beserta waktu dan peran pada
            Audit Aktivitas.
          </p>
          <Button secondary icon="clock" onClick={onAudit}>
            Buka Audit Aktivitas
          </Button>
        </section>
      )}

      <Notice>
        <strong>Aturan validasi ketat pagu</strong>
        <p>
          Nominal baru tidak boleh lebih kecil dari tervalidasi + komitmen berjalan pada sumber yang
          sama. Draf dan koreksi yang sampai Operator melepaskan komitmen. Hanya Administrator yang
          mengelola data pagu dalam prototipe ini.
        </p>
      </Notice>

      {dialog && !dialog.iku && (
        <RecordDialog
          title={dialog.id ? 'Ubah Alokasi Pagu' : 'Alokasikan Pagu Baru'}
          onClose={() => setDialog(null)}
          initial={dialog}
          fields={[
            {
              name: 'unitId',
              label: 'Unit kerja',
              options: units
                .filter(u => u.active && (!dialog.id || u.id === dialog.unitId))
                .map(u => [u.id, u.name])
            },
            { name: 'activity', label: 'Kode kegiatan', required: true, readOnly: !!dialog.id },
            {
              name: 'source',
              label: 'Sumber dana',
              options: dialog.id
                ? [[dialog.source, dialog.source]]
                : [
                    ['BOPTN', 'BOPTN'],
                    ['PNBP', 'PNBP']
                  ]
            },
            { name: 'amount', label: 'Pagu (Rp)', type: 'number', required: true, min: 0, step: 1 }
          ]}
          onSave={save}
        />
      )}

      {dialog?.iku && (
        <RecordDialog
          title={`Ubah Target ${dialog.iku.code}`}
          initial={dialog.iku}
          fields={[
            {
              name: 'target',
              label: `Target ${year} (${dialog.iku.unit})`,
              type: 'number',
              min: 0,
              step: 0.1,
              required: true
            }
          ]}
          onClose={() => setDialog(null)}
          onSave={v => {
            const target = Number(v.target)
            if (!Number.isFinite(target) || target < 0 || target > 100) {
              throw new Error('Target persen harus antara 0 dan 100.')
            }

            const contributions = proposals
              .filter(p => p.status !== 'DRAF' && !(p.status === 'KOREKSI' && p.stage === 'OPERATOR'))
              .flatMap(p => p.reviewSnapshot?.items || [])
              .filter(i => i.iku === dialog.iku.code)
              .reduce((n, i) => n + Number(i.contribution || 0), 0)

            if (target < contributions) {
              throw new Error(`Target lebih kecil dari kontribusi terikat (${contributions}).`)
            }

            onSave('ikus', { ...dialog.iku, target })
          }}
        />
      )}
    </div>
  )
}