import { getBudgetSettings, checkBudget, getCostSummary } from '@/app/app/actions';
import { formatCurrency } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';
import { EmptyState } from '@/components/ui/empty-state';
import { UsageCharts } from '@/components/app/UsageCharts';

export default async function UsagePage() {
  const monthSummary = await getCostSummary('month');
  const budgetSettings = await getBudgetSettings();
  const budgetStatus = await checkBudget();

  if (monthSummary.total_cost === 0 && monthSummary.total_requests === 0) {
    return (
      <div className="p-6">
        <EmptyState title="No usage yet" description="Start chatting to see your usage analytics here." />
      </div>
    );
  }

  const totalRequests = monthSummary.total_requests;
  const avgCost = totalRequests > 0 ? monthSummary.total_cost / totalRequests : 0;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Usage & Costs</h1>

      {budgetStatus.alerts.length > 0 && (
        <Alert variant="warning">{budgetStatus.alerts.join(' • ')}</Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-gray-500">Total Spend</p>
          <p className="text-xl font-semibold">{formatCurrency(monthSummary.total_cost)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-gray-500">Total Tokens</p>
          <p className="text-xl font-semibold">{monthSummary.total_tokens}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-gray-500">Total Requests</p>
          <p className="text-xl font-semibold">{totalRequests}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-gray-500">Avg Cost/Request</p>
          <p className="text-xl font-semibold">{formatCurrency(avgCost)}</p>
        </Card>
      </div>

      {budgetSettings && (
        <Card className="p-4 space-y-3">
          <h2 className="text-sm font-semibold">Budget Limits</h2>
          {[
            { label: 'Daily', limit: budgetSettings.daily_limit, spent: budgetStatus.daily_spent },
            { label: 'Weekly', limit: budgetSettings.weekly_limit, spent: budgetStatus.weekly_spent },
            { label: 'Monthly', limit: budgetSettings.monthly_limit, spent: budgetStatus.monthly_spent },
          ].map((row) => {
            if (!row.limit) return null;
            const percent = Math.min(100, (row.spent / row.limit) * 100);
            return (
              <div key={row.label}>
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>{row.label} Budget</span>
                  <span>{formatCurrency(row.spent)} / {formatCurrency(row.limit)}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-gray-100">
                  <div className="h-2 rounded-full bg-brand-500" style={{ width: `${percent}%` }} />
                </div>
              </div>
            );
          })}
        </Card>
      )}

      <UsageCharts costSummary={monthSummary} budgetSettings={budgetSettings} />
    </div>
  );
}
