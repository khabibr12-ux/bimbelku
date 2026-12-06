import { PaymentReceiptView } from "@/views/PaymentReceiptView";

export const dynamic = "force-dynamic";

export default async function StudentPaymentReceiptPage({
  params,
}: {
  params: Promise<{ paymentId: string }>;
}) {
  const { paymentId } = await params;
  return <PaymentReceiptView paymentId={paymentId} />;
}
