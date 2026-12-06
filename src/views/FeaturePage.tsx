import { featureController } from "@/controllers/featureController";
import { StudentRosterTable } from "@/components/StudentRosterTable";
import { PaymentWorkflow } from "@/components/forms/PaymentWorkflow";
import { PaymentReviewQueue } from "@/components/forms/PaymentReviewQueue";
import { StudentManagementForm } from "@/components/forms/StudentManagementForm";
import { ParentAccountManagement } from "@/components/forms/ParentAccountManagement";
import { AnnouncementManagementForm } from "@/components/forms/AnnouncementManagementForm";
import { AdminAccountManagement } from "@/components/forms/AdminAccountManagement";
import { InvoiceManagementForm } from "@/components/forms/InvoiceManagementForm";
import { AcademicEntryForm } from "@/components/forms/AcademicEntryForm";
import { TutorManagementForm } from "@/components/forms/TutorManagementForm";
import { TutorAccountManagement } from "@/components/forms/TutorAccountManagement";
import { SettingsForm } from "@/components/forms/SettingsForm";
import { ScheduleManagementForm } from "@/components/forms/ScheduleManagementForm";
import { ScheduleEnrollment } from "@/components/forms/ScheduleEnrollment";
import { FinanceEntryForms, TutorPayrollForm } from "@/components/forms/FinanceEntryForms";
import { ReportManagement } from "@/components/forms/ReportManagement";
import { TutorSubstitutionManagement } from "@/components/forms/TutorSubstitutionManagement";

export async function FeaturePage({ title, description }: { title: string; description: string }) {
  const data = await featureController.read(title);
  const isStudentList = title === "Daftar Peserta" || title === "Data Murid";
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">BIMBEL CERDAS <span>·</span> {title.toUpperCase()}</div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </div>
      {isStudentList && data.canCreateStudent ? <StudentManagementForm /> : null}
      {isStudentList && data.registrationPayments?.length ? (
        <PaymentReviewQueue title="Verifikasi pembayaran pendaftaran murid baru" payments={data.registrationPayments} />
      ) : null}
      {isStudentList ? (
        <StudentRosterTable
          columns={data.columns}
          rows={data.rows}
          emptyMessage={data.emptyMessage}
        />
      ) : null}
      {data.paymentWorkflow ? <PaymentWorkflow {...data.paymentWorkflow} /> : null}
      {data.paymentWorkflow && !data.paymentWorkflow.isStudent ? <InvoiceManagementForm /> : null}
      {!isStudentList && data.canCreateStudent ? <StudentManagementForm /> : null}
      {!isStudentList && data.canCreateStudent ? <ParentAccountManagement /> : null}
      {data.canCreateTutor ? <TutorManagementForm /> : null}
      {data.canCreateTutor ? <TutorAccountManagement /> : null}
      {title === "Pengaturan Sistem" ? <SettingsForm /> : null}
      {title === "Pengaturan Sistem" ? <AdminAccountManagement /> : null}
      {data.canManageFinance ? <FinanceEntryForms /> : null}
      {data.canPayTutor ? <div style={{ marginBottom: 14 }}><TutorPayrollForm /></div> : null}
      {data.canManageReports ? <ReportManagement /> : null}
      {data.canManageReports ? <AnnouncementManagementForm /> : null}
      {data.canManageSchedules ? <ScheduleManagementForm /> : null}
      {data.canManageSchedules ? <TutorSubstitutionManagement /> : null}
      {data.canEnrollSchedules ? <ScheduleEnrollment /> : null}
      {data.canRecordAttendance ? <AcademicEntryForm kind="attendance" /> : null}
      {data.canRecordTryout ? <AcademicEntryForm kind="tryout" /> : null}
      {data.summary?.length ? (
        <div className="stats-grid">
          {data.summary.map((item, index) => (
            <article className="stat-card" key={item.label}>
              <div className="stat-top"><span>{item.label}</span><span className="stat-icon icon-lavender">{index === 0 ? "▤" : index === 1 ? "▦" : "✓"}</span></div>
              <div className="stat-value">{item.value}</div>
              <div className="stat-foot">{title}</div>
            </article>
          ))}
        </div>
      ) : null}
      {!isStudentList && data.showDataTable !== false ? <section className="panel data-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{title}</h2>
            <div className="panel-subtitle">Data tersimpan di PostgreSQL dan dibatasi sesuai akses akun.</div>
          </div>
        </div>
        <div className="table-caption">
          <strong>{title}</strong>
          <span>{data.caption}</span>
        </div>
        {data.rows.length && data.columns.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr>{data.columns.map(column => <th key={column}>{column}</th>)}</tr></thead>
              <tbody>
                {data.rows.map((row, rowIndex) => (
                  <tr key={`${row[0] ?? "row"}-${rowIndex}`}>
                    {row.map((cell, cellIndex) => <td key={`${cellIndex}-${rowIndex}`}>{cell || "—"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state"><strong>Belum ada data</strong>{data.emptyMessage}</div>
        )}
      </section> : null}
      {isStudentList && data.canCreateStudent ? <ParentAccountManagement /> : null}
    </>
  );
}
