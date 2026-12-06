"use client";

import { useMemo, useState } from "react";

type Props = {
  columns: string[];
  rows: string[][];
  emptyMessage: string;
};

const statuses = [
  { value: "Aktif", label: "Aktif" },
  { value: "Calon", label: "Calon" },
  { value: "Nonaktif sementara", label: "Nonaktif sementara" },
  { value: "Lulus", label: "Lulus" },
];

export function StudentRosterTable({ columns, rows, emptyMessage }: Props) {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState("");
  const visibleRows = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("id-ID");
    return rows.filter(row => {
      const matchesSearch = !search || row.join(" ").toLocaleLowerCase("id-ID").includes(search);
      const matchesLevel = !level || row[2]?.startsWith(level);
      const matchesStatus = !status || row[4] === status;
      return matchesSearch && matchesLevel && matchesStatus;
    });
  }, [level, query, rows, status]);

  return (
    <section className="panel data-panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Daftar peserta</h2>
          <div className="panel-subtitle">Cari nama, keluarga, jenjang, atau nomor telepon; gunakan filter untuk mempersempit daftar.</div>
        </div>
      </div>
      <div className="form-grid" style={{ padding: "0 20px 16px" }}>
        <div className="field full">
          <label htmlFor="studentRosterSearch">Cari peserta</label>
          <input
            id="studentRosterSearch"
            type="search"
            value={query}
            onChange={event => setQuery(event.currentTarget.value)}
            placeholder="Nama peserta, keluarga, atau nomor telepon"
          />
        </div>
        <div className="field">
          <label htmlFor="studentRosterLevel">Jenjang</label>
          <select id="studentRosterLevel" value={level} onChange={event => setLevel(event.currentTarget.value)}>
            <option value="">Semua jenjang</option>
            <option value="SD">SD</option>
            <option value="SMP">SMP</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="studentRosterStatus">Status peserta</label>
          <select id="studentRosterStatus" value={status} onChange={event => setStatus(event.currentTarget.value)}>
            <option value="">Semua status</option>
            {statuses.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
      </div>
      <div className="table-caption">
        <strong>Peserta terdaftar</strong>
        <span>{visibleRows.length} dari {rows.length} peserta</span>
      </div>
      {visibleRows.length && columns.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr>{columns.map(column => <th key={column}>{column}</th>)}</tr></thead>
            <tbody>
              {visibleRows.map((row, rowIndex) => (
                <tr key={`${row[0] ?? "peserta"}-${rowIndex}`}>
                  {row.map((cell, cellIndex) => <td key={`${cellIndex}-${rowIndex}`}>{cell || "—"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <strong>{rows.length ? "Peserta tidak ditemukan" : "Belum ada peserta"}</strong>
          {rows.length ? "Coba ubah kata kunci atau filter yang dipilih." : emptyMessage}
        </div>
      )}
    </section>
  );
}
