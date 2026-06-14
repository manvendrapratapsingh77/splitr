'use client';

import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';

const monthlyData = [
  { month: 'Jan', expenses: 4200, settled: 3800 },
  { month: 'Feb', expenses: 5100, settled: 4900 },
  { month: 'Mar', expenses: 3800, settled: 3500 },
  { month: 'Apr', expenses: 6200, settled: 5800 },
  { month: 'May', expenses: 7100, settled: 6500 },
  { month: 'Jun', expenses: 5900, settled: 5400 },
  { month: 'Jul', expenses: 8400, settled: 7800 },
];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div style={{
        background: '#111', border: '1px solid #1E1E1E',
        borderRadius: 12, padding: '10px 16px', fontSize: 13
      }}>
        <p style={{ color: '#888', fontFamily: 'Syne, sans-serif', marginBottom: 6, fontWeight: 600 }}>{label}</p>
        {payload.map((p: any) => (
          <p key={p.dataKey} style={{ color: p.color, marginBottom: 2 }}>
            {p.name}: <strong>₹{p.value.toLocaleString()}</strong>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export default function ChartComponent() {
  return (
    <div className="flex flex-col gap-6">
      {/* Area Chart */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-white font-semibold text-base" style={{ fontFamily: 'Syne, sans-serif' }}>
              Expense Trends
            </h3>
            <p className="text-xs mt-0.5" style={{ color: '#555' }}>Monthly breakdown over 7 months</p>
          </div>
          <div className="flex items-center gap-4 text-xs" style={{ color: '#666' }}>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full inline-block" style={{ background: '#E03131' }} />
              Expenses
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full inline-block" style={{ background: '#444' }} />
              Settled
            </span>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={monthlyData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%"   stopColor="#E03131" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#E03131" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="setGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%"   stopColor="#444444" stopOpacity={0.4} />
                <stop offset="100%" stopColor="#444444" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
            <XAxis dataKey="month" stroke="#444" tick={{ fill: '#555', fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis stroke="#444" tick={{ fill: '#555', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="settled"  name="Settled"  stroke="#444" strokeWidth={2} fill="url(#setGrad)" />
            <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#E03131" strokeWidth={2} fill="url(#expGrad)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Bar Chart */}
      <div>
        <h3 className="text-white font-semibold text-base mb-4" style={{ fontFamily: 'Syne, sans-serif' }}>
          Monthly Comparison
        </h3>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={monthlyData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
            <XAxis dataKey="month" stroke="#444" tick={{ fill: '#555', fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis stroke="#444" tick={{ fill: '#555', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="expenses" name="Expenses" fill="#E03131" radius={[4,4,0,0]} maxBarSize={28} />
            <Bar dataKey="settled"  name="Settled"  fill="#2A2A2A"  radius={[4,4,0,0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
