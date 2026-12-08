import { useState } from 'react'
import Icon from '../../components/ui/Icon'
import Modal from '../../components/feedback/Modal'
import RecordDialog from '../../features/governance/RecordDialog'
import { PageHeading, Button, Metric, Notice, Table, Empty } from '../../features/governance/Workbench'
import { ROLE_NAMES } from '../../features/dashboard/demoData'
import { downloadCsv } from '../../features/governance/demo'

const matrix = [
  ['Penyusunan Usulan Belanja', ['full', 'read', 'read', 'read', 'read', 'read']],
  ['Perbaikan Usulan (Revisi)', ['full', 'read', 'none', 'none', 'none', 'read']],
  ['Persetujuan Unit', ['none', 'full', 'read', 'read', 'read', 'read']],
  ['Verifikasi IKU & Efektivitas', ['none', 'read', 'full', 'read', 'read', 'read']],
  ['Pemeriksaan Kepatuhan SBM & MAK', ['none', 'read', 'read', 'full', 'read', 'read']],
  ['Validasi Akhir Usulan', ['none', 'none', 'none', 'none', 'full', 'read']],
  ['Master Pagu, Unit & Pengguna', ['none', 'none', 'none', 'none', 'read', 'full']]
]

export default function UsersPage({ users, units, onSave, search, onAudit, role }) {
  const [filter, setFilter] = useState('ALL')
  const [unit, setUnit] = useState('ALL')
  const [status, setStatus] = useState('ALL')
  const [dialog, setDialog] = useState(null)
  const [confirm, setConfirm] = useState(null)

  // --- Derived Data ---
  const rows = users.filter(
    u =>
      (filter === 'ALL' || u.role === filter) &&
      (unit === 'ALL' || u.unitId === unit) &&
      (status === 'ALL' || u.active === (status === 'ACTIVE')) &&
      `${u.name} ${u.email}`.toLowerCase().includes(search.toLowerCase())
  )

  // --- Guards ---
  if (role !== 'ADMIN') {
    return <Notice>Akses pengelolaan pengguna hanya tersedia untuk Administrator.</Notice>
  }

  // --- Handlers ---
  function save(v) {
    if (!v.name.trim()) {
      throw new Error('Nama wajib diisi.')
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) {
      throw new Error('Email tidak valid.')
    }
    if (users.some(u => u.email.toLowerCase() === v.email.toLowerCase() && u.id !== dialog?.id)) {
      throw new Error('Email sudah terdaftar.')
    }
    if (['OPERATOR', 'PIMPINAN'].includes(v.role) && !v.unitId) {
      throw new Error('Operator dan Pimpinan wajib memiliki unit.')
    }

    onSave('users', {
      ...dialog,
      ...v,
      id: dialog?.id || `USR-${users.length + 1}`,
      active: dialog?.active ?? true
    })
  }

  // --- Render ---
  return (
    <div className="governance-page">
      <PageHeading
        title="Manajemen Pengguna & Otoritas Akses"
        description="Pengelolaan akun contoh, penugasan unit, dan matriks hak akses berdasarkan enam peran institusional."
      >
        <Button
          secondary
          icon="download"
          onClick={() =>
            downloadCsv(
              'matriks-hak-akses',
              ['Modul', ...Object.values(ROLE_NAMES)],
              matrix.map(([name, permissions]) => [name, ...permissions])
            )
          }
        >
          Ekspor Matriks Akses
        </Button>
        <Button secondary icon="clock" onClick={onAudit}>
          Audit Aktivitas
        </Button>
        <Button icon="users" onClick={() => setDialog({})}>
          Tambah Pengguna Baru
        </Button>
      </PageHeading>

      <div className="work-stats">
        <Metric
          label="Total akun terdaftar"
          value={users.length}
          detail={`${users.filter(u => u.active).length} aktif · ${users.filter(u => !u.active).length} nonaktif`}
          icon="user"
        />
        <Metric
          label="Verifikator berjenjang"
          value={users.filter(u => ['PIMPINAN', 'SAKIP', 'SPI', 'KPA'].includes(u.role) && u.active).length}
          detail="Pimpinan, SAKIP, SPI, KPA"
          icon="shield"
        />
        <Metric
          label="Unit terpetakan"
          value={new Set(users.map(u => u.unitId)).size}
          detail="Penugasan akun contoh"
          icon="building"
        />
        <Metric
          label="Kendali akses"
          value="6 Peran"
          detail="Otorisasi produksi memerlukan backend"
          icon="lock"
          tone="success"
        />
      </div>

      <section className="dash-card work-panel">
        <div className="work-filters">
          <label>
            Peran
            <select value={filter} onChange={e => setFilter(e.target.value)}>
              <option value="ALL">Semua peran</option>
              {Object.entries(ROLE_NAMES).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Unit kerja
            <select value={unit} onChange={e => setUnit(e.target.value)}>
              <option value="ALL">Semua unit kerja</option>
              {units.map(u => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Status
            <select value={status} onChange={e => setStatus(e.target.value)}>
              <option value="ALL">Semua status</option>
              <option value="ACTIVE">Aktif</option>
              <option value="INACTIVE">Nonaktif</option>
            </select>
          </label>
        </div>
      </section>

      <section className="dash-card">
        <div className="work-panel work-section-title">
          <h2>Daftar Akun & Penetapan Wewenang</h2>
          <span className="work-pill">{rows.length} akun contoh</span>
        </div>

        <Table
          caption="Daftar akun contoh"
          headers={[
            'Pengguna & Identitas',
            'Role / Peran',
            'Unit Kerja',
            'Kewenangan Utama',
            'Status',
            'Tindakan'
          ]}
        >
          {rows.map(u => (
            <tr key={u.id}>
              <td>
                <strong>{u.name}</strong>
                <small>{u.email}</small>
                <small>{u.id}</small>
              </td>
              <td>
                <span className="work-pill">{ROLE_NAMES[u.role]}</span>
              </td>
              <td>{units.find(r => r.id === u.unitId)?.name || 'Lintas unit'}</td>
              <td>
                {u.role === 'OPERATOR'
                  ? 'Buat draf · perbaiki koreksi'
                  : u.role === 'ADMIN'
                    ? 'Master · pagu · pengguna'
                    : u.role === 'KPA'
                      ? 'Validasi akhir usulan'
                      : 'Pemeriksaan sesuai tahap aktif'}
              </td>
              <td>
                <span className={`work-pill ${u.active ? 'green' : 'gray'}`}>
                  {u.active ? 'Aktif' : 'Nonaktif'}
                </span>
              </td>
              <td>
                <div className="work-actions">
                  <Button secondary icon="edit" onClick={() => setDialog(u)}>
                    Ubah
                  </Button>
                  <Button secondary disabled={u.role === 'ADMIN'} onClick={() => setConfirm(u)}>
                    {u.active ? 'Nonaktifkan' : 'Aktifkan'}
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>

        {!rows.length && <Empty />}
      </section>

      <section className="dash-card work-panel work-matrix">
        <div className="work-section-title">
          <h2>Matriks Hak Akses & Otoritas Berjenjang</h2>
          <small>✓ Izin penuh · ◉ Baca saja · ⦸ Dibatasi</small>
        </div>

        <Table caption="Matriks hak akses" headers={['Modul & Fungsi', ...Object.values(ROLE_NAMES)]}>
          {matrix.map(([name, permissions]) => (
            <tr key={name}>
              <td>
                <strong>{name}</strong>
              </td>
              {permissions.map((p, i) => (
                <td key={i}>
                  <span
                    className={`work-pill ${p === 'full' ? 'green' : p === 'read' ? '' : 'gray'}`}
                    title={p === 'full' ? 'Izin penuh' : p === 'read' ? 'Baca saja' : 'Dibatasi'}
                  >
                    <Icon name={p === 'full' ? 'check' : p === 'read' ? 'eye' : 'lock'} />
                    <span className="sr-only">
                      {p === 'full' ? 'Izin penuh' : p === 'read' ? 'Baca saja' : 'Dibatasi'}
                    </span>
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </Table>
      </section>

      <Notice>
        <strong>Protokol RBAC</strong>
        <p>
          Admin mengelola akun tanpa hak persetujuan otomatis. Perubahan penugasan di sini adalah
          simulasi; LDAP, reset sandi, dan penegakan izin server belum terhubung. Data sandi tidak
          ditampilkan atau disimpan.
        </p>
      </Notice>

      {dialog && (
        <RecordDialog
          title={dialog.id ? 'Ubah Pengguna & Penetapan' : 'Tambah Pengguna & Penetapan Hak Akses'}
          initial={dialog}
          fields={[
            { name: 'name', label: 'Nama lengkap', required: true },
            { name: 'email', label: 'Email institusi', type: 'email', required: true },
            { name: 'role', label: 'Peran', options: Object.entries(ROLE_NAMES) },
            {
              name: 'unitId',
              label: 'Unit kerja',
              options: units.filter(u => u.active).map(u => [u.id, u.name])
            }
          ]}
          onClose={() => setDialog(null)}
          onSave={save}
        />
      )}

      {confirm && (
        <Modal title="Ubah Status Akun" onClose={() => setConfirm(null)}>
          <p>
            {confirm.active ? 'Nonaktifkan' : 'Aktifkan'} akun contoh {confirm.name}? Riwayat
            aktivitas tetap tersedia.
          </p>
          <div className="modal-actions">
            <Button secondary onClick={() => setConfirm(null)}>
              Batal
            </Button>
            <Button
              onClick={() => {
                onSave('users', { ...confirm, active: !confirm.active })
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