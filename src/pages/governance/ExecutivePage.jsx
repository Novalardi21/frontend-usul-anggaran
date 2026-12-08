import { useState } from 'react'
import { PageHeading, Button, Metric, Notice, Table, Empty } from '../../features/governance/Workbench'
import { allocationUsage, downloadCsv, unitName } from '../../features/governance/demo'
import { formatMoney } from '../../utils/format'
import { getBudgetSummary } from '../../features/dashboard/demoData'
import Modal from '../../components/feedback/Modal'

export default function ExecutivePage({
  proposals,
  allocations,
  ikus,
  year,
  role,
  onDecision,
  onDetail
}) {
  const [source, setSource] = useState('ALL')
  const [selected, setSelected] = useState([])
  const [dialog, setDialog] = useState(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  // --- Derived Data ---
  const rows =
    year === '2027'
      ? proposals.filter(
          p =>
            p.status === 'DALAM_PROSES' &&
            p.stage === 'KPA' &&
            (source === 'ALL' || p.source === source)
        )
      : []
  const chosen = rows.filter(p => selected.includes(p.id))
  const total = allocations.filter(a => a.year === year).reduce((n, a) => n + a.amount, 0)
  const { validated, committed } = getBudgetSummary(year === '2027' ? proposals : [])

  // --- Handlers ---
  function decide() {
    if (dialog === 'return' && !note.trim()) {
      setError('Alasan pengembalian wajib diisi.')
      return
    }

    try {
      onDecision(
        chosen.map(p => p.id),
        dialog,
        note
      )
      setSelected([])
      setDialog(null)
      setNote('')
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  // --- Render ---
  return (
    <div className="governance-page">
      <PageHeading
        eyebrow="OTORITAS AKHIR · KPA / DIREKTUR"
        title="Dashboard Eksekutif & Validasi KPA"
        description="Kendali pagu lintas unit, rencana dukungan IKU, dan antrean pengesahan akhir."
      >
        <Button
          secondary
          icon="download"
          onClick={() =>
            downloadCsv(
              'ringkasan-eksekutif',
              ['Unit', 'Sumber', 'Pagu', 'Tervalidasi', 'Komitmen', 'Sisa'],
              allocations
                .filter(a => a.year === year)
                .map(a => {
                  const s = allocationUsage(proposals, a)
                  return [unitName(a.unitId), a.source, a.amount, s.validated, s.committed, s.remaining]
                })
            )
          }
        >
          Unduh Ringkasan RKA-K/L
        </Button>
        <Button
          icon="check"
          disabled={role !== 'KPA' || !chosen.length}
          onClick={() => setDialog('approve')}
        >
          Validasi Terpilih ({chosen.length})
        </Button>
      </PageHeading>

      {role !== 'KPA' && (
        <Notice>Pratinjau eksekutif baca saja. Validasi akhir hanya tersedia untuk akun KPA.</Notice>
      )}

      <div className="work-stats">
        <Metric
          label="Pagu contoh POLINDRA"
          value={formatMoney(total)}
          detail={`${allocations.filter(a => a.year === year).length} alokasi sumber dana`}
        />
        <Metric
          label="Usulan tervalidasi"
          value={formatMoney(validated)}
          detail="Pengesahan final KPA"
          tone="success"
          icon="check"
        />
        <Metric
          label="Sisa bebas komitmen"
          value={formatMoney(total - validated - committed)}
          detail="Draf dan koreksi Operator tidak mengikat"
          tone="warning"
          icon="savings"
        />
        <Metric
          label="Antrean validasi KPA"
          value={`${rows.length} Paket`}
          detail={`${formatMoney(rows.reduce((n, p) => n + p.amount, 0))} menunggu validasi`}
          icon="review"
        />
      </div>

      <div className="work-two-column">
        <section className="dash-card work-panel">
          <h2>Komparasi Sumber Dana Makro</h2>
          <p>Alokasi perencanaan lintas unit TA {year}.</p>

          {['BOPTN', 'PNBP'].map(s => {
            const funds = allocations.filter(a => a.year === year && a.source === s)
            const ceiling = funds.reduce((n, a) => n + a.amount, 0)
            const usage = funds.map(a => allocationUsage(proposals, a))
            const bound = usage.reduce((n, a) => n + a.validated + a.committed, 0)

            return (
              <div className="work-source-row" key={s}>
                <div>
                  <strong>{s}</strong>
                  <strong>{formatMoney(ceiling)}</strong>
                </div>
                <div className="meter">
                  <span style={{ width: `${ceiling ? (bound / ceiling) * 100 : 0}%` }} />
                </div>
                <p>
                  Terikat: {formatMoney(bound)} · Sisa: {formatMoney(ceiling - bound)}
                </p>
              </div>
            )
          })}

          <Notice>Angka menunjukkan alokasi dan komitmen usulan; transaksi realisasi belum terhubung.</Notice>
        </section>

        <section className="dash-card work-panel">
          <div className="work-section-title">
            <h2>Target IKU {year}</h2>
            <span className="work-pill">8 indikator</span>
          </div>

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
                    {i.unit} · Rencana dukungan anggaran
                  </p>
                  <div className="meter">
                    <span style={{ width: `${i.target}%` }} />
                  </div>
                  <small>Target contoh, bukan klaim capaian aktual.</small>
                </div>
              ))}
          </div>
        </section>
      </div>

      <section className="dash-card">
        <div className="work-panel work-section-title">
          <div>
            <h2>Antrean Pengesahan & Otorisasi KPA</h2>
            <p>Usulan telah melewati tahap SPI.</p>
          </div>

          <select
            aria-label="Sumber antrean KPA"
            value={source}
            onChange={e => {
              setSource(e.target.value)
              setSelected([])
            }}
          >
            <option value="ALL">Semua sumber</option>
            <option>BOPTN</option>
            <option>PNBP</option>
          </select>
        </div>

        <Table
          caption="Antrean validasi akhir"
          headers={[
            <input
              key="select-all"
              type="checkbox"
              aria-label="Pilih semua usulan KPA"
              checked={!!rows.length && chosen.length === rows.length}
              onChange={e => setSelected(e.target.checked ? rows.map(p => p.id) : [])}
            />,
            'No. Usulan & Unit',
            'Program Prioritas',
            'Sumber',
            'Nominal',
            'Tindakan'
          ]}
        >
          {rows.map(p => (
            <tr key={p.id}>
              <td>
                <input
                  type="checkbox"
                  aria-label={`Pilih ${p.id}`}
                  checked={selected.includes(p.id)}
                  onChange={e =>
                    setSelected(
                      e.target.checked
                        ? [...selected, p.id]
                        : selected.filter(id => id !== p.id)
                    )
                  }
                />
              </td>
              <td>
                <strong>{p.id}</strong>
                <small>{unitName(p.unitId)}</small>
              </td>
              <td>
                {p.title}
                <small>MAK {p.account} · Tahap SPI selesai</small>
              </td>
              <td>
                <span className="source-pill">{p.source}</span>
              </td>
              <td className="numeric">{formatMoney(p.amount)}</td>
              <td>
                <Button secondary icon="eye" onClick={() => onDetail(p)}>
                  Tinjau
                </Button>
              </td>
            </tr>
          ))}
        </Table>

        {!rows.length && <Empty>Tidak ada usulan menunggu KPA pada filter ini.</Empty>}

        <div className="work-panel work-section-title">
          <strong>Total terpilih: {formatMoney(chosen.reduce((n, p) => n + p.amount, 0))}</strong>
          <div className="work-actions">
            <Button
              secondary
              disabled={role !== 'KPA' || !chosen.length}
              onClick={() => setDialog('return')}
            >
              Kembalikan Terpilih
            </Button>
            <Button
              disabled={role !== 'KPA' || !chosen.length}
              onClick={() => setDialog('approve')}
            >
              Validasi Akhir Terpilih
            </Button>
          </div>
        </div>
      </section>

      <Notice>
        <strong>Otorisasi simulasi</strong>
        <p>
          Validasi mencatat keputusan contoh dan mengunci rincian. Penerbitan SK Direktur dan tanda
          tangan digital belum tersedia.
        </p>
      </Notice>

      {dialog && (
        <Modal
          title={dialog === 'return' ? 'Kembalikan ke SPI' : 'Konfirmasi Validasi Akhir'}
          onClose={() => {
            setDialog(null)
            setError('')
          }}
        >
          <div className="work-form">
            <p>
              {chosen.length} usulan · {formatMoney(chosen.reduce((n, p) => n + p.amount, 0))}.{' '}
              {dialog === 'return'
                ? 'Catatan diteruskan ke SPI melalui jalur koreksi.'
                : 'Pastikan seluruh rincian telah ditinjau sebelum validasi.'}
            </p>
            <label>
              Catatan {dialog === 'return' ? '(wajib)' : '(opsional)'}
              <textarea value={note} onChange={e => setNote(e.target.value)} rows={4} />
            </label>
            {error && (
              <p className="work-error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <Button secondary onClick={() => setDialog(null)}>
                Batal
              </Button>
              <Button onClick={decide}>Konfirmasi</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}