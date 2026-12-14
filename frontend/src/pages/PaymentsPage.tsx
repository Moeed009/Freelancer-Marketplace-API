import { useCallback, useEffect, useState } from 'react';
import { FileText, Printer, RotateCcw } from 'lucide-react';
import { paymentsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, Modal, SkeletonList, statusVariant } from '../components/UI';
import type { InvoiceOut, PaymentRecord } from '../types/api';

export function PaymentsPage() {
  const { user } = useAuth();
  const { notify } = useToast();

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [invoice, setInvoice] = useState<InvoiceOut | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPayments(await paymentsApi.history());
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load payment history', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRefund = async (paymentId: string) => {
    try {
      await paymentsApi.refund(paymentId);
      notify('Payment refunded!');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Refund failed', 'error');
    }
  };

  const openInvoice = async (paymentId: string) => {
    try {
      setInvoice(await paymentsApi.invoice(paymentId));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load invoice', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Payments, Fees & Invoices
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Track milestone payments, 10% platform commission, net freelancer payouts, refunds, and invoices.
        </p>
      </div>

      {loading ? (
        <SkeletonList count={3} />
      ) : payments.length === 0 ? (
        <EmptyState
          title="No payments yet"
          description="Milestone payments initiated from Contracts will appear here with fee breakdowns and invoices."
        />
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-100 dark:border-slate-800 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Gross</th>
                <th className="px-5 py-3">Platform Fee</th>
                <th className="px-5 py-3">Net Payout</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                    {new Date(p.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-3.5 font-semibold">${Number(p.amount).toFixed(2)}</td>
                  <td className="px-5 py-3.5 text-slate-500">
                    ${Number(p.platform_fee_amount).toFixed(2)}
                  </td>
                  <td className="px-5 py-3.5 font-medium text-emerald-600">
                    ${Number(p.freelancer_payout_amount).toFixed(2)}
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant={statusVariant(p.status)}>{p.status}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-2">
                    <button
                      onClick={() => openInvoice(p.id)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Invoice
                    </button>
                    {p.status === 'PAID' &&
                      (user?.id === p.client_id || user?.role === 'ADMIN') && (
                        <button
                          onClick={() => handleRefund(p.id)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-rose-200 text-rose-600 text-xs font-medium hover:bg-rose-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Refund
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!invoice} title={`Invoice ${invoice?.invoice_number ?? ''}`} onClose={() => setInvoice(null)}>
        {invoice && (
          <div className="space-y-4 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Status</span>
              <Badge variant={statusVariant(invoice.status)}>{invoice.status}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Milestone</span>
              <span className="font-medium">{invoice.milestone_title}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Client</span>
              <span>{invoice.client_email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Freelancer</span>
              <span>{invoice.freelancer_email}</span>
            </div>
            <div className="border-t border-slate-100 pt-3 space-y-2">
              <div className="flex justify-between">
                <span>Gross Amount</span>
                <span className="font-semibold">
                  {invoice.currency} ${Number(invoice.gross_amount).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Platform Fee</span>
                <span>-${Number(invoice.platform_fee_amount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-bold text-base pt-1 border-t border-slate-100">
                <span>Freelancer Payout</span>
                <span>${Number(invoice.freelancer_payout_amount).toFixed(2)}</span>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / Save PDF
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
