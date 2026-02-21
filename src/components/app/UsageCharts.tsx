'use client';

import { useEffect, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, BarChart, Bar } from 'recharts';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { getCostSummary, updateBudgetSettings } from '@/app/app/actions';
import { formatCurrency } from '@/lib/utils';

const providerColors: Record<string, string> = {
  openai: '#22c55e',
  anthropic: '#f97316',
  google: '#3b82f6',
  mistral: '#a855f7',
  groq: '#ef4444',
  meta: '#14b8a6',
};

interface UsageChartsProps {
  costSummary: any;
  budgetSettings: any;
}

export function UsageCharts({ costSummary, budgetSettings }: UsageChartsProps) {
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('month');
  const [data, setData] = useState(costSummary);
  const [limits, setLimits] = useState({
    daily_limit: budgetSettings?.daily_limit ?? '',
    weekly_limit: budgetSettings?.weekly_limit ?? '',
    monthly_limit: budgetSettings?.monthly_limit ?? '',
  });
  const [alert, setAlert] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const summary = await getCostSummary(period);
      setData(summary);
    })();
  }, [period]);

  const handleSave = async () => {
    await updateBudgetSettings({
      daily_limit: limits.daily_limit === '' ? null : Number(limits.daily_limit),
      weekly_limit: limits.weekly_limit === '' ? null : Number(limits.weekly_limit),
      monthly_limit: limits.monthly_limit === '' ? null : Number(limits.monthly_limit),
    });
    setAlert('Budget settings saved.');
  };

  return (
    <div className="space-y-6">
      <Tabs defaultValue="month">
        <TabsList>
          <TabsTrigger value="day" onClick={() => setPeriod('day')}>Day</TabsTrigger>
          <TabsTrigger value="week" onClick={() => setPeriod('week')}>Week</TabsTrigger>
          <TabsTrigger value="month" onClick={() => setPeriod('month')}>Month</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card className="p-4">
        <h3 className="text-sm font-semibold">Daily Spending</h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.daily_breakdown}>
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip formatter={(value: number) => formatCurrency(Number(value))} />
              <Area type="monotone" dataKey="cost" stroke="#6366f1" fill="#6366f1" fillOpacity={0.15} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-4">
          <h3 className="text-sm font-semibold">Cost by Provider</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.by_provider} dataKey="cost" nameKey="provider" outerRadius={100}>
                  {data.by_provider?.map((entry: any) => (
                    <Cell key={entry.provider} fill={providerColors[entry.provider] ?? '#94a3b8'} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => formatCurrency(Number(value))} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="text-sm font-semibold">Cost by Model</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.by_model} layout="vertical">
                <XAxis type="number" />
                <YAxis dataKey="model" type="category" width={120} />
                <Tooltip formatter={(value: number) => formatCurrency(Number(value))} />
                <Bar dataKey="cost" fill="#6366f1" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="p-4">
        <h3 className="text-sm font-semibold">Daily Requests</h3>
        <div className="h-[200px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.daily_breakdown}>
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="request_count" fill="#a5b4fc" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-4 space-y-3">
        <h3 className="text-sm font-semibold">Budget Settings</h3>
        {alert && <Alert variant="success">{alert}</Alert>}
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Daily Limit ($)"
            type="number"
            value={limits.daily_limit}
            onChange={(e) => setLimits((prev) => ({ ...prev, daily_limit: e.target.value }))}
          />
          <Input
            label="Weekly Limit ($)"
            type="number"
            value={limits.weekly_limit}
            onChange={(e) => setLimits((prev) => ({ ...prev, weekly_limit: e.target.value }))}
          />
          <Input
            label="Monthly Limit ($)"
            type="number"
            value={limits.monthly_limit}
            onChange={(e) => setLimits((prev) => ({ ...prev, monthly_limit: e.target.value }))}
          />
        </div>
        <Button size="sm" onClick={handleSave}>Save</Button>
      </Card>
    </div>
  );
}
