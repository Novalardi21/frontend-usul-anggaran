import { useState } from 'react'
import { PageHeading, Button, Notice, Metric, Tabs, Table, Empty } from '../../features/governance/Workbench'
import { forwardCorrection } from '../../features/governance/workflow'
import { getReviewHistory } from '../../features/approvals/reviewData'
import { ROLE_NAMES, STAGES } from '../../features/dashboard/demoData'
import { formatMoney } from '../../utils/format'
import Modal from '../../components/feedback/Modal'
import SnapshotViewer from '../../features/governance/SnapshotViewer'
import ProposalWorkspace from '../../features/governance/ProposalWorkspace'

export default function CorrectionsPage({
  proposals,
  allocations,
  accounts,
  ikus,
  role,
  year,
  search,
  onUpdate,
  onSaveForm
}) {
  const [tab, setTab] = useState('ALL')
  const [source, setSource] = useState('ALL')
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  // --- Derived Data ---
  const rows = proposals.filter(
    p =>
      p.status === 'KOREKSI' &&
      year === '2027' &&
      (source === 'ALL' || p.source === source) &&
      (tab === 'ALL' || p.stage === role) &&
      `${p.id} ${p.title}`.toLowerCase().includes(search.toLowerCase())
  )
  const proposal = rows.find(p => p.id === selected) || rows[0]
  const operator = role === 'OPERATOR'
  const canForward = proposal?.stage === role && ['PIMPINAN', 'SAKIP', 'SPI'].includes(role)
  const canEdit = operator && proposal?.stage === 'OPERATOR'

  // --- Handlers ---
  function forward() {
    try {
      onUpdate(forwardCorrection(proposal, role, note), 'TERUSKAN_KOREKSI')
      setDialog(null)
      setNote('')
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  // --- Render ---
  if (editing && proposal) {
    return (
      <ProposalWorkspace
        key={proposal.id}
        proposal={proposal}
        proposals={proposals}
        allocations={allocations}
        accounts={accounts}
        ikus={ikus}
        role={role}
        onCancel={() => setEditing(false)}
        onSave={(p, submit) => {
          onSaveForm(p, submit)
          setEditing(false)
        }}
      />
    )
  }

  return (
    <div className="governance-page">
      <PageHeading
        eyebrow="WORKFLOW PASCA-REVIEW · JALUR KOREKSI"
        title={
          operator
            ? 'Antrean Koreksi & Perbaikan Usulan Unit'
            : 'Antrean Koreksi & Pengembalian Berkas Anggaran'
        }
        description="Tindak lanjuti catatan pemeriksa melalui jalur mundur berjenjang sebelum diajukan kembali."
      >
        <Button secondary icon="clock" onClick={() => setDialog('history')}>
          Log Siklus Lengkap
        </Button>
      </PageHeading>

      <Notice warning>
        <strong>Aturan bisnis koreksi bertingkat</strong>
        <p>
          Perantara meneruskan catatan satu tahap ke belakang tanpa mengubah rincian. Operator
          memperbaiki setelah berkas diterima. Pengajuan ulang dimulai dari Pimpinan sebagai siklus
          baru.
        </p>
      </Notice>

      <div className="work-stats three">
        <Metric
          label="Usulan dalam koreksi"
          value={`${rows.length} Berkas`}
          detail="Dalam cakupan akun dan filter"
          icon="alert"
          tone="warning"
        />
        <Metric
          label="Total pagu dalam perbaikan"
          value={formatMoney(rows.reduce((n, p) => n + p.amount, 0))}
          detail="Koreksi di Operator tidak mengikat pagu"
        />
        <Metric
          label="Menunggu tindakan Anda"
          value={rows.filter(p => p.stage === role).length}
          detail={`Peran aktif: ${ROLE_NAMES[role]}`}
          icon="edit"
        />
      </div>

      <div className="work-section-title">
        <Tabs
          items={[
            ['ALL', `Semua Koreksi (${rows.length})`],
            ['MINE', 'Tugas Saya']
          ]}
          value={tab}
          onChange={setTab}
        />
        <select
          aria-label="Sumber koreksi"
          value={source}
          onChange={e => setSource(e.target.value)}
        >
          <option value="ALL">Semua sumber dana</option>
          <option>BOPTN</option>
          <option>PNBP</option>
        </select>
      </div>

      {proposal ? (
        <>
          <section className="dash-card work-panel">
            <div className="work-section-title">
              <div>
                <span className="work-pill amber">PERLU KOREKSI · {proposal.id}</span>
                <h2 style={{ marginTop: 12 }}>{proposal.title}</h2>
                <p>
                  {proposal.source} TA {year} · MAK {proposal.account} · Siklus {proposal.cycle || 1}
                </p>
              </div>
              <div>
                <strong>{formatMoney(proposal.amount)}</strong>
                <p>Posisi berkas: {STAGES[proposal.stage]}</p>
              </div>
            </div>

            <div className="work-note">
              <strong>Catatan pengembalian wajib ditindaklanjuti</strong>
              <blockquote>{proposal.note}</blockquote>
            </div>

            <h3 style={{ marginTop: 24 }}>Jalur Timeline Pengembalian Berjenjang</h3>
            <div className="work-timeline">
              {['SPI', 'SAKIP', 'PIMPINAN', 'OPERATOR'].map(stage => (
                <div key={stage} className={proposal.stage === stage ? 'active' : ''}>
                  <span className="work-eyebrow">
                    {stage === proposal.stage ? 'Tahap aktif' : 'Jalur mundur'}
                  </span>
                  <strong>{STAGES[stage]}</strong>
                  <p>
                    {stage === 'OPERATOR'
                      ? 'Memperbaiki item, IKU, dan jadwal lalu mengajukan ulang.'
                      : 'Meneruskan catatan tanpa mengubah rincian anggaran.'}
                  </p>
                  <small>
                    {stage === proposal.stage ? 'Menunggu tindakan' : 'Mengikuti urutan koreksi'}
                  </small>
                </div>
              ))}
            </div>

            <div className="work-actions">
              <Button secondary icon="eye" onClick={() => setDialog('snapshot')}>
                Lihat Snapshot Siklus {proposal.cycle || 1}
              </Button>
              <Button secondary icon="file" onClick={() => window.print()}>
                Cetak Lembar Koreksi
              </Button>
              {canEdit && (
                <Button icon="edit" onClick={() => setEditing(true)}>
                  Perbaiki & Ajukan Ulang
                </Button>
              )}
              {canForward && (
                <Button icon="arrow" onClick={() => setDialog('forward')}>
                  Teruskan Catatan Koreksi
                </Button>
              )}
            </div>

            {!canEdit && !canForward && (
              <p>Anda memiliki akses baca saja. Tugas aktif berada pada {STAGES[proposal.stage]}.</p>
            )}
          </section>

          <section className="dash-card">
            <div className="work-panel">
              <h2>Daftar Usulan Dalam Jalur Koreksi</h2>
            </div>

            <Table
              caption="Daftar usulan koreksi"
              headers={[
                'Nomor Usulan & Kegiatan',
                'Sumber',
                'Siklus',
                'Posisi Berkas',
                'Pagu Usulan',
                'Tindakan'
              ]}
            >
              {rows.map(p => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.id}</strong>
                    <small>{p.title}</small>
                  </td>
                  <td>{p.source}</td>
                  <td>{p.cycle || 1}</td>
                  <td>
                    <span className="work-pill amber">{STAGES[p.stage]}</span>
                  </td>
                  <td className="numeric">{formatMoney(p.amount)}</td>
                  <td>
                    <Button secondary onClick={() => setSelected(p.id)}>
                      Pilih Usulan
                    </Button>
                  </td>
                </tr>
              ))}
            </Table>
          </section>
        </>
      ) : (
        <section className="dash-card">
          <Empty>Tidak ada usulan koreksi pada filter ini.</Empty>
        </section>
      )}

      {dialog === 'forward' && proposal && (
        <Modal title="Teruskan Koreksi Satu Tahap" onClose={() => setDialog(null)}>
          <div className="work-form">
            <p>Catatan asli tetap tersimpan. Rincian anggaran tidak berubah.</p>
            <label>
              Catatan klarifikasi tambahan (opsional)
              <textarea rows={4} value={note} onChange={e => setNote(e.target.value)} />
            </label>
            {error && (
              <p role="alert" className="work-error">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <Button secondary onClick={() => setDialog(null)}>
                Batal
              </Button>
              <Button onClick={forward}>Konfirmasi Teruskan</Button>
            </div>
          </div>
        </Modal>
      )}

      {dialog === 'history' && (
        <Modal title="Riwayat Pengembalian & Siklus" wide onClose={() => setDialog(null)}>
          {proposal ? (
            getReviewHistory(proposal).map((e, i) => (
              <article className="work-audit-event" key={i}>
                <strong>
                  Siklus {e.cycle} · {e.action} · {STAGES[e.stage]}
                </strong>
                <small>
                  {e.actor} · {e.time}
                </small>
                <p>{e.note}</p>
              </article>
            ))
          ) : (
            <Empty />
          )}
        </Modal>
      )}

      {dialog === 'snapshot' && proposal && (
        <Modal title="Snapshot Usulan · Baca Saja" wide onClose={() => setDialog(null)}>
          <SnapshotViewer proposal={proposal} />
        </Modal>
      )}
    </div>
  )
}