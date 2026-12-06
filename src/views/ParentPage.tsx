import Link from "next/link";
import { parentPortalController, type ParentSection } from "@/controllers/parentPortalController";
import { requireUser } from "@/lib/session";

export async function ParentPage({ section }: { section: ParentSection }) {
  const user = await requireUser(["PARENT"]);
  const data = await parentPortalController.read(user, section);

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">BIMBEL CERDAS <span>·</span> PORTAL ORANG TUA</div>
          <h1>{data.title}</h1>
          <p>{data.description}</p>
        </div>
      </div>

      {data.summary.length ? (
        <div className="stats-grid">
          {data.summary.map((item, index) => (
            <article className="stat-card" key={item.label}>
              <div className="stat-top"><span>{item.label}</span><span className={`stat-icon ${["icon-lavender", "icon-mint", "icon-peach", "icon-rose"][index]}`}>{["♙", "▦", "▤", "▧"][index]}</span></div>
              <div className="stat-value">{item.value}</div>
              <div className="stat-foot">{item.detail}</div>
            </article>
          ))}
        </div>
      ) : null}

      {section === "dashboard" || section === "akademik" ? (
        <section className="panel data-panel" style={{ marginBottom: 14 }}>
          <div className="panel-head"><div><h2 className="panel-title">Grafik perkembangan nilai</h2><div className="panel-subtitle">Rata-rata hasil tryout anak per periode.</div></div></div>
          {data.graph.length ? (
            <div style={{ display: "grid", gap: 12, padding: "0 20px 20px" }}>
              {data.graph.map(item => (
                <div key={item.period} style={{ display: "grid", gridTemplateColumns: "minmax(92px, 140px) 1fr 52px", gap: 12, alignItems: "center" }}>
                  <span>{item.label}</span>
                  <div
                    role="img"
                    aria-label={`${item.label}: rata-rata ${item.average} dari 100, ${item.count} nilai`}
                    style={{ height: 12, borderRadius: 999, background: "#edf0f7", overflow: "hidden" }}
                  >
                    <div style={{ width: `${item.average}%`, height: "100%", borderRadius: 999, background: "linear-gradient(90deg, #7d76e8, #67c8b3)" }} />
                  </div>
                  <strong>{item.average}/100</strong>
                </div>
              ))}
            </div>
          ) : <div className="empty-state"><strong>Belum ada hasil evaluasi</strong>Grafik akan tampil setelah hasil tryout dicatat.</div>}
        </section>
      ) : null}

      {section === "laporan" ? (
        <section className="panel data-panel" style={{ marginBottom: 14 }}>
          <div className="panel-head"><div><h2 className="panel-title">Cetak laporan</h2><div className="panel-subtitle">Gunakan fitur cetak browser untuk menyimpan laporan sebagai PDF.</div></div></div>
          {data.reports.length ? (
            <div className="table-wrap">
              <table><thead><tr><th>Anak</th><th>Periode</th><th>Status</th><th>Laporan</th></tr></thead>
                <tbody>{data.reports.map(report => (
                  <tr key={`${report.studentId}-${report.period}`}>
                    <td>{report.studentName}</td>
                    <td>{report.period}</td>
                    <td>{report.status}</td>
                    <td><Link className="btn btn-small" href={`/reports/print?studentId=${encodeURIComponent(report.studentId)}&period=${encodeURIComponent(report.period)}`}>Buka laporan</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="empty-state"><strong>Laporan belum tersedia</strong>Tambahkan anak ke keluarga ini terlebih dahulu.</div>}
        </section>
      ) : null}

      {section === "pembayaran" ? (
        <section className="panel data-panel" style={{ marginBottom: 14 }}>
          <div className="panel-head">
            <div><h2 className="panel-title">Riwayat transaksi</h2><div className="panel-subtitle">Struk tersedia untuk pembayaran yang telah diverifikasi.</div></div>
          </div>
          {data.paymentHistory.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Tanggal</th><th>Anak</th><th>Periode</th><th>Metode</th><th>Jumlah</th><th>Status</th><th>Struk</th></tr></thead>
                <tbody>{data.paymentHistory.map(payment => (
                  <tr key={payment.id}>
                    <td>{payment.date}</td>
                    <td>{payment.students}</td>
                    <td>{payment.periods}</td>
                    <td>{payment.method === "TRANSFER" ? "Transfer" : "Tunai"}</td>
                    <td>Rp {payment.amount.toLocaleString("id-ID")}</td>
                    <td>{payment.status}</td>
                    <td>{payment.receiptHref
                      ? <Link className="btn btn-small btn-secondary" href={payment.receiptHref}>Cetak struk</Link>
                      : "—"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="empty-state"><strong>Belum ada transaksi</strong>Riwayat pembayaran anak akan tampil setelah Admin mencatat atau memverifikasi pembayaran.</div>}
        </section>
      ) : null}

      {section !== "laporan" && section !== "pengumuman" ? (
        <section className="panel data-panel" style={{ marginBottom: 14 }}>
          <div className="panel-head">
            <div><h2 className="panel-title">{section === "dashboard" ? "Jadwal anak" : data.title}</h2><div className="panel-subtitle">{data.caption}</div></div>
          </div>
          {data.rows.length && data.columns.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr>{data.columns.map(column => <th key={column}>{column}</th>)}</tr></thead>
                <tbody>{data.rows.map((row, rowIndex) => (
                  <tr key={`${row[0] || "row"}-${rowIndex}`}>
                    {row.map((cell, cellIndex) => <td key={`${rowIndex}-${cellIndex}`}>{cell || "—"}</td>)}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="empty-state"><strong>Data belum tersedia</strong>{data.emptyMessage}</div>}
        </section>
      ) : null}

      {section === "dashboard" || section === "pengumuman" ? (
        <section className="panel data-panel">
          <div className="panel-head"><div><h2 className="panel-title">{section === "dashboard" ? "Informasi terbaru" : "Pengumuman & Notifikasi"}</h2><div className="panel-subtitle">Pengumuman, status administrasi, akademik, absensi, dan perubahan jadwal.</div></div></div>
          {data.notices.length ? (
            <div className="table-wrap">
              <table><thead><tr><th>Jenis</th><th>Informasi</th><th>Tanggal</th></tr></thead>
                <tbody>{data.notices.slice(0, section === "dashboard" ? 6 : 30).map((notice, index) => (
                  <tr key={`${notice.kind}-${notice.title}-${index}`}>
                    <td>{notice.kind}</td><td>{notice.title}<small>{notice.body}</small></td>
                    <td>{notice.date.toLocaleDateString("id-ID", { timeZone: "UTC" })}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="empty-state"><strong>Belum ada informasi terbaru</strong>Pengumuman dari bimbel dan pembaruan kegiatan anak akan tampil di sini.</div>}
        </section>
      ) : null}

      {section === "kontak" ? (
        <div className="field-help" style={{ marginTop: 12 }}>
          {data.contacts.phone ? <a href={`https://wa.me/${data.contacts.phone.replace(/\D/g, "").replace(/^0/, "62")}`}>Hubungi melalui WhatsApp</a> : "Silakan hubungi Admin melalui nomor atau email yang tertera di atas."}
        </div>
      ) : null}
    </>
  );
}
