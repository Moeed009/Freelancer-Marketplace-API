import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';

export function PaymentResultPage({ success }: { success: boolean }) {
  return (
    <div className="min-h-[65vh] flex items-center justify-center">
      <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
        {success ? (
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
        ) : (
          <XCircle className="w-12 h-12 text-rose-500 mx-auto" />
        )}
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          {success ? 'Payment Successful!' : 'Payment Cancelled'}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {success
            ? 'Your Stripe payment was completed. Your milestone payment record and invoice will update shortly.'
            : 'Checkout was cancelled before payment completed. You can retry anytime from Contracts.'}
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link
            to="/payments"
            className="px-4 py-2 rounded-xl bg-[var(--accent-forest)] text-white text-sm font-medium hover:bg-[var(--accent-forest-hover)]"
          >
            View Payments
          </Link>
          <Link
            to="/contracts"
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
          >
            Back to Contracts
          </Link>
        </div>
      </div>
    </div>
  );
}
