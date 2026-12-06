"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type PayrollOption = { id: string; name: string; sessions: number; rate: number; earned: number; paid: number; due: number };
const expenseCategories = ["Honor tentor", "Pembelian modul & kaos", "Listrik & air", "Internet", "Perlengkapan", "Perawatan ruangan", "Operasional lain"];
const incomeCategories = ["Pendapatan lain", "Penjualan modul/kaos", "Pemasukan operasional"];

function today() {
  return new Date().toISOString().slice(0, 10);
}

function money(amount: number) {
  return new Intl.NumberFormat("id-ID").format(amount);
}

function TransactionForm({ kind }: { kind: "expense" | "income" }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const categories = kind === "expense" ? expenseCategories : incomeCategories;
  const title = kind === "expense" ? "Catat pengeluaran" : "Catat pemasukan lain";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const file = form.get("proof");
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(kind === "expense" ? "/api/finance/expenses" : "/api/finance/income", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: String(form.get("date") || ""),
          category: String(form.get("category") || ""),
          description: String(form.get("description") || ""),
          amount: Number(form.get("amount")),
          proofName: file instanceof File ? file.name : "",
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(result.error || `${title} gagal disimpan.`);
        return;
      }
      formElement.reset();
      setMessage(`${title} berhasil disimpan.`);
      router.refresh();
    } catch {
      setMessage("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel data-panel">
      <div className="panel-head"><div><h2 className="panel-title">{title}</h2><div className="panel-subtitle">Data bukti transaksi menyimpan nama file saja.</div></div></div>
      <form className="form-grid" style={{ padding: "0 20px 18px" }} onSubmit={submit}>
        <div className="field"><label htmlFor={`${kind}Date`}>Tanggal</label><input id={`${kind}Date`} name="date" type="date" defaultValue={today()} required /></div>
        <div className="field"><label htmlFor={`${kind}Category`}>{kind === "expense" ? "Kategori" : "Sumber pemasukan"}</label><select id={`${kind}Category`} name="category">{categories.map(category => <option key={category}>{category}</option>)}</select></div>
        <div className="field"><label htmlFor={`${kind}Amount`}>Nominal (Rp)</label><input id={`${kind}Amount`} name="amount" type="number" min="1" step="1" required /></div>
        <div className="field"><label htmlFor={`${kind}Description`}>Keterangan</label><input id={`${kind}Description`} name="description" minLength={2} maxLength={300} required /></div>
        <div className="field full"><label htmlFor={`${kind}Proof`}>Bukti transaksi {kind === "expense" ? "(wajib)" : "(opsional)"}</label><input id={`${kind}Proof`} name="proof" type="file" accept="image/*,application/pdf" required={kind === "expense"} /></div>
        <div className="field full" style={{ display: "flex", alignItems: "center", gap: 12 }}><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Simpan"}</button>{message ? <span role="status" className="field-help">{message}</span> : null}</div>
      </form>
    </section>
  );
}

export function TutorPayrollForm() {
  const router = useRouter();
  const [payroll, setPayroll] = useState<PayrollOption[]>([]);
  const [message, setMessage] = useState("Memuat ringkasan honor…");
  const [saving, setSaving] = useState(false);

  async function load() {
    const response = await fetch("/api/finance/payroll");
    const result = await response.json() as { payroll?: PayrollOption[]; error?: string };
    if (!response.ok) throw new Error(result.error || "Ringkasan honor tidak dapat dimuat.");
    setPayroll(result.payroll || []);
    setMessage("");
  }

  useEffect(() => {
    let active = true;
    load().catch(error => {
      if (active) setMessage(error instanceof Error ? error.message : "Ringkasan honor tidak dapat dimuat.");
    });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/finance/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tutorId: String(form.get("tutorId") || ""),
          date: String(form.get("date") || ""),
          amount: Number(form.get("amount")),
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(result.error || "Pembayaran honor gagal disimpan.");
        return;
      }
      formElement.reset();
      await load();
      setMessage("Pembayaran honor berhasil dicatat sebagai pengeluaran.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Tidak dapat menghubungi server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel data-panel">
      <div className="panel-head"><div><h2 className="panel-title">Bayar honor tentor</h2><div className="panel-subtitle">Honor dihitung dari sesi selesai × tarif, dikurangi pembayaran terdahulu.</div></div></div>
      {payroll.some(tutor => tutor.due > 0) ? (
        <form className="form-grid" style={{ padding: "0 20px 18px" }} onSubmit={submit}>
          <div className="field"><label htmlFor="payrollTutor">Tentor</label><select id="payrollTutor" name="tutorId" required defaultValue=""><option value="" disabled>Pilih tentor</option>{payroll.filter(tutor => tutor.due > 0).map(tutor => <option key={tutor.id} value={tutor.id}>{tutor.name} · {tutor.sessions} sesi · sisa Rp{money(tutor.due)}</option>)}</select></div>
          <div className="field"><label htmlFor="payrollDate">Tanggal pembayaran</label><input id="payrollDate" name="date" type="date" defaultValue={today()} required /></div>
          <div className="field"><label htmlFor="payrollAmount">Nominal dibayar (Rp)</label><input id="payrollAmount" name="amount" type="number" min="1" step="1" required /></div>
          <div className="field full" style={{ display: "flex", alignItems: "center", gap: 12 }}><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Catat pembayaran honor"}</button>{message ? <span role="status" className="field-help">{message}</span> : null}</div>
        </form>
      ) : <div className="empty-state"><strong>Tidak ada honor yang perlu dibayar</strong>{message || "Sesi mengajar yang sudah tercatat akan dihitung di sini."}</div>}
    </section>
  );
}

export function FinanceEntryForms() {
  return (
    <div style={{ display: "grid", gap: 14, marginBottom: 14 }}>
      <div className="two-column"><TransactionForm kind="expense" /><TransactionForm kind="income" /></div>
      <TutorPayrollForm />
    </div>
  );
}
