import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

// Sample trend data
const trendData = [
  { month: 'Jan', value: 4000 },
  { month: 'Feb', value: 3000 },
  { month: 'Mar', value: 4500 },
  { month: 'Apr', value: 3500 },
  { month: 'May', value: 5000 },
  { month: 'Jun', value: 6000 },
];

export default function TrendGraph() {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={trendData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
        <defs>
          <linearGradient id="colorTrend" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#FF7FA3" stopOpacity={0.8} />
            <stop offset="95%" stopColor="#FF7FA3" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
        <XAxis dataKey="month" stroke="rgba(255,255,255,0.7)" />
        <YAxis stroke="rgba(255,255,255,0.7)" />
        <Tooltip contentStyle={{ backgroundColor: 'rgba(255,255,255,0.9)', border: 'none' }} />
        <Area type="monotone" dataKey="value" stroke="#FF7FA3" fillOpacity={1} fill="url(#colorTrend)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
