import { useState } from 'react'
import { PageHeading, Button, Notice, Metric, Tabs, Table, Empty } from '../../features/governance/Workbench'
import RecordDialog from '../../features/governance/RecordDialog'
import Modal from '../../components/feedback/Modal'
import { downloadCsv } from '../../features/governance/demo'
import { formatMoney } from '../../utils/format'

export default function MasterPage({
  mode,
  role,
  units,
  accounts,
  onSave,
  search,
  onAudit,
  subcomponentRecords
}) {
  const [parent, setParent] = useState('051.A')
  const [status, setStatus] = useState('ALL')
  const [tab, setTab] = useState('units')
  const [dialog, setDialog] = useState(null)
  const [confirm, setConfirm] = useState(null)

  // --- Derived Data ---
  const subcomponents = subcomponentRecords.map(r => [r.id, r.name])
  const hierarchy = mode === 'master'
  const admin = role === 'ADMIN'
  const canAdd = admin || (hierarchy && role === 'OPERATOR')
  const entity = hierarchy || tab === 'accounts' ? 'accounts' : 'units'

  const rows = (hierarchy || tab === 'accounts' ? accounts : units).filter(
    r =>
      (!hierarchy || r.parent === parent) &&
      (status === 'ALL' || r.active === (status === 'ACTIVE')) &&
      `${r.id || r.code} ${r.name}`.toLowerCase().includes(search.toLowerCase())
  )

  const fields =
    entity === 'accounts'
      ? [
          { name: 'code', label: 'Kode MAK 6 digit', required: true, readOnly: !!dialog?.item },
          { name: 'name', label: 'Uraian akun', required: true },
          {
            name: 'parent',
            label: 'Subkomponen induk',
            options: dialog?.item
              ? subcomponents.filter(s => s[0] === dialog.item.parent)
              : subcomponents
          },
          {
            name: 'type',
            label: 'Jenis belanja',
            options: [
              'Operasional',
              'Non-Operasional',
              'Perjalanan',
              'Modal',
              'Pemeliharaan',
              'Jasa',
              'Honor',
              'Persediaan'
            ].map(v => [v, v])
          }
        ]
      : [
          { name: 'id', label: 'Kode unit', required: true, readOnly: !!dialog?.item },
          { name: 'name', label: 'Nama unit kerja', required: true },
          {
            name: 'type',
            label: 'Tipe unit',
            options: ['Jurusan', 'Bagian', 'UPA', 'Lembaga'].map(v => [v, v])
          },
          { name: 'leader', label: 'Pimpinan / penanggung jawab', required: true }
        ]

  // --- Handlers ---
  function save(values) {
    if (entity === 'accounts' && !/^\d{6}$/.test(values.code)) {
      throw new Error('Kode MAK harus terdiri dari 6 digit.')
    }
    if (!values.name.trim()) {
      throw new Error('Nama wajib diisi.')
    }

    const key = entity === 'accounts' ? 'code' : 'id'
    if (
      !dialog?.item &&
      (entity === 'accounts' ? accounts : units).some(
        r => r[key] === values[key] && (entity !== 'accounts' || r.parent === values.parent)
      )
    ) {
      throw new Error('Kode sudah digunakan pada induk yang sama.')
    }

    onSave(entity, {
      ...dialog?.item,
      ...values,
      active: dialog?.item?.active ?? true,
      bopts: dialog?.item?.bopts || 0,
      pnbp: dialog?.item?.pnbp || 0
    })
  }

  // --- Render ---
  return (
    <div className="governance-page">
      <PageHeading
        eyebrow="MODUL TATA KELOLA MASTER DATA"
        title={
          hierarchy
            ? 'Master Hierarki Anggaran & Kode Akun (MAK)'
            : 'Master Unit Kerja & Jenis Belanja'
        }
        description={
          hierarchy
            ? 'Kelola struktur kodifikasi anggaran dari program hingga akun. Snapshot lama tetap mempertahankan nama saat pengajuan.'
            : 'Pengelolaan unit, penanggung jawab, dan referensi klasifikasi belanja institusi.'
        }
      >
        {admin && (
          <Button secondary icon="clock" onClick={onAudit}>
            Audit Riwayat
          </Button>
        )}
        <Button
          secondary
          icon="download"
          onClick={() =>
            downloadCsv(
              hierarchy ? 'master-akun' : 'master-unit',
              entity === 'accounts'
                ? ['Kode', 'Nama', 'Induk', 'Jenis', 'Aktif']
                : ['Kode', 'Nama', 'Tipe', 'Pimpinan', 'Aktif'],
              rows.map(r =>
                entity === 'accounts'
                  ? [r.code, r.name, r.parent, r.type, r.active]
                  : [r.id, r.name, r.type, r.leader, r.active]
              )
            )
          }
        >
          Ekspor Daftar
        </Button>
        {canAdd && (
          <Button icon="plus" onClick={() => setDialog({})}>
            Tambah {entity === 'accounts' ? 'Akun' : 'Unit'}
          </Button>
        )}
      </PageHeading>

      <Notice>
        <strong>Integritas data master & konsistensi riwayat</strong>
        <p>
          Master yang pernah digunakan hanya dinonaktifkan, tanpa menghapus histori. Data ini adalah
          referensi contoh; sinkronisasi SAKTI belum terhubung.
        </p>
      </Notice>

      {!hierarchy && (
        <>
          <div className="work-stats">
            <Metric
              label="Unit kerja terdaftar"
              value={units.length}
              detail="Jurusan, bagian, lembaga, dan UPA"
              icon="building"
            />
            <Metric
              label="Alokasi awal contoh"
              value={formatMoney(units.reduce((n, u) => n + u.bopts + u.pnbp, 0))}
              detail="Perubahan pagu dikelola pada menu Pagu & IKU"
              icon="coin"
            />
            <Metric
              label="Kategori belanja"
              value={new Set(accounts.map(a => a.type)).size}
              detail={`${accounts.length} akun referensi`}
              icon="tree"
            />
            <Metric
              label="Unit aktif"
              value={`${units.filter(u => u.active).length} / ${units.length}`}
              detail="Nonaktif tidak menghapus riwayat"
              tone="success"
              icon="shield"
            />
          </div>

          <Tabs
            items={[
              ['units', 'Daftar Unit Kerja'],
              ['accounts', 'Klasifikasi Jenis Belanja']
            ]}
            value={tab}
            onChange={setTab}
          />
        </>
      )}

      <div className={hierarchy ? 'work-tree-grid' : ''}>
        {hierarchy && (
          <section className="dash-card work-panel">
            <div className="work-section-title">
              <h2>Hierarki Kodifikasi</h2>
            </div>

            <div className="work-tree">
              <p>023.17.WA · Program Pendidikan Tinggi Vokasi</p>
              <p>↳ 2144 · Peningkatan Kualitas Pendidikan</p>
              <p> ↳ 2144.QMA · Layanan Pendidikan</p>
              <p>  ↳ 2144.QMA.001 · Operasional Perkuliahan</p>

              {subcomponents.map(([id, name]) => (
                <button
                  className={id === parent ? 'selected' : ''}
                  key={id}
                  onClick={() => setParent(id)}
                >
                  <strong>
                    Komponen {id.split('.')[0]} / Subkomponen {id.split('.')[1]}
                  </strong>
                  <small>{name}</small>
                </button>
              ))}

              {canAdd && (
                <Button secondary icon="plus" onClick={() => setDialog({ subcomponent: true })}>
                  Tambah Subkomponen
                </Button>
              )}
            </div>

            <p>
              Tujuh tingkat: Program → Kegiatan → Output → Suboutput → Komponen → Subkomponen →
              Akun.
            </p>
          </section>
        )}

        <section className="dash-card">
          <div className="work-panel work-section-title">
            <div>
              <h2>
                {hierarchy
                  ? subcomponents.find(r => r[0] === parent)?.[1]
                  : tab === 'units'
                    ? 'Daftar Unit Kerja'
                    : 'Klasifikasi Jenis Belanja'}
              </h2>
              <p>{rows.length} entitas hasil filter</p>
            </div>

            <Tabs
              items={[
                ['ALL', 'Semua Status'],
                ['ACTIVE', 'Hanya Aktif'],
                ['INACTIVE', 'Nonaktif']
              ]}
              value={status}
              onChange={setStatus}
            />
          </div>

          <Table
            caption={entity === 'accounts' ? 'Daftar akun belanja' : 'Daftar unit kerja'}
            headers={
              entity === 'accounts'
                ? ['Kode MAK', 'Uraian Akun Belanja', 'Jenis Belanja', 'Subkomponen', 'Status', 'Tindakan']
                : ['Kode Unit', 'Nama Unit & Klasifikasi', 'Penanggung Jawab', 'Status', 'Tindakan']
            }
          >
            {rows.map(r => (
              <tr key={r.id || `${r.parent}-${r.code}`}>
                <td>
                  <strong>{r.id || r.code}</strong>
                </td>
                <td className={r.active ? '' : 'work-inactive'}>
                  {r.name}
                  <small>{r.type}</small>
                </td>
                <td>{entity === 'accounts' ? r.type : r.leader}</td>
                {entity === 'accounts' && <td>{r.parent}</td>}
                <td>
                  <span className={`work-pill ${r.active ? 'green' : 'gray'}`}>
                    {r.active ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td>
                  <div className="work-actions">
                    {admin ? (
                      <>
                        <Button secondary icon="edit" onClick={() => setDialog({ item: r })}>
                          Ubah
                        </Button>
                        <Button secondary onClick={() => setConfirm(r)}>
                          {r.active ? 'Nonaktifkan' : 'Aktifkan'}
                        </Button>
                      </>
                    ) : (
                      <span className="work-pill gray">Baca saja</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </Table>

          {!rows.length && <Empty />}

          <div className="work-panel">
            <small>Seluruh hasil ditampilkan · referensi contoh TA 2027.</small>
          </div>
        </section>
      </div>

      {dialog && !dialog.subcomponent && (
        <RecordDialog
          title={`${dialog.item ? 'Ubah' : 'Tambah'} ${
            entity === 'accounts' ? 'Akun Belanja' : 'Unit Kerja'
          }`}
          fields={fields}
          initial={dialog.item || { parent }}
          onSave={save}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.subcomponent && (
        <RecordDialog
          title="Tambah Subkomponen"
          fields={[
            {
              name: 'component',
              label: 'Komponen induk',
              options: [
                ['051', '051 · Sarana Prasarana'],
                ['052', '052 · Pembelajaran'],
                ['053', '053 · Akreditasi']
              ]
            },
            { name: 'code', label: 'Kode subkomponen (A–Z)', required: true },
            { name: 'name', label: 'Nama subkomponen', required: true }
          ]}
          onClose={() => setDialog(null)}
          onSave={v => {
            if (!/^[A-Z]$/.test(v.code)) {
              throw new Error('Gunakan satu huruf kapital A–Z.')
            }
            const id = `${v.component}.${v.code}`
            if (subcomponents.some(r => r[0] === id)) {
              throw new Error('Kode subkomponen sudah ada pada komponen ini.')
            }
            setParent(id)
            onSave('subcomponents', { id, name: v.name })
          }}
        />
      )}

      {confirm && (
        <Modal title="Konfirmasi Status Master" onClose={() => setConfirm(null)}>
          <p>
            Ubah {confirm.name} menjadi {confirm.active ? 'nonaktif' : 'aktif'}? Riwayat pemakaian dan
            snapshot lama tetap tersimpan.
          </p>
          <div className="modal-actions">
            <Button secondary onClick={() => setConfirm(null)}>
              Batal
            </Button>
            <Button
              onClick={() => {
                onSave(entity, { ...confirm, active: !confirm.active })
                setConfirm(null)
              }}
            >
              Konfirmasi
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}