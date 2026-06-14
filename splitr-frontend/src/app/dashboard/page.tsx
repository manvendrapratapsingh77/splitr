'use client';

import { useState } from 'react';
import Sidebar from '../../components/Sidebar';
import Navbar from '../../components/Navbar';
import KpiCard from '../../components/KpiCard';
import ChartComponent from '../../components/ChartComponent';
import DataTable from '../../components/DataTable';
import ActivityFeed from '../../components/ActivityFeed';
import {
  CurrencyRupeeIcon,
  UserGroupIcon,
  CheckCircleIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';

const tableColumns = [
  { header: 'ID',      accessor: 'id',      sortable: true },
  { header: 'Name',    accessor: 'name',    sortable: true },
  { header: 'Amount',  accessor: 'amount',  sortable: true },
  { header: 'Status',  accessor: 'status',  sortable: true },
  { header: 'Date',    accessor: 'date' },
];

const tableData = [
  { id: '#001', name: 'Goa Trip – Flights',  amount: '₹12,400', status: 'Active',    date: 'Jun 12' },
  { id: '#002', name: 'Dinner – Hakkasan',   amount: '₹3,800',  status: 'Completed', date: 'Jun 10' },
  { id: '#003', name: 'Uber Pool – Airport', amount: '₹650',    status: 'Pending',   date: 'Jun 9'  },
  { id: '#004', name: 'Hotel – Taj Colaba',  amount: '₹28,000', status: 'Active',    date: 'Jun 8'  },
  { id: '#005', name: 'Groceries – BigBaz',  amount: '₹1,200',  status: 'Completed', date: 'Jun 7'  },
];

export default function DashboardPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="flex h-screen" style={{ background: '#050505' }}>
      <Sidebar open={sidebarOpen} toggle={() => setSidebarOpen(!sidebarOpen)} />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar />

        <main
          className="flex-1 overflow-y-auto p-6"
          style={{ background: '#080808' }}
        >
          {/* Page Header */}
          <div className="mb-6 animate-fade-in">
            <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Syne, sans-serif' }}>
              Dashboard
            </h1>
            <p className="text-sm mt-1" style={{ color: '#555' }}>
              Welcome back, Aman — here&apos;s what&apos;s happening today.
            </p>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
            <KpiCard
              title="Total Expenses"
              value="₹46,250"
              trend="up"
              change="+8.4%"
              subtitle="vs last month"
              icon={<CurrencyRupeeIcon className="h-4 w-4" style={{ color: '#E03131' }} />}
            />
            <KpiCard
              title="Amount Settled"
              value="₹38,100"
              trend="up"
              change="+12.1%"
              subtitle="vs last month"
              icon={<CheckCircleIcon className="h-4 w-4" style={{ color: '#E03131' }} />}
            />
            <KpiCard
              title="Active Groups"
              value="7"
              trend="up"
              change="+2"
              subtitle="this week"
              icon={<UserGroupIcon className="h-4 w-4" style={{ color: '#E03131' }} />}
            />
            <KpiCard
              title="Pending Splits"
              value="₹8,150"
              trend="down"
              change="-3.2%"
              subtitle="vs last month"
              icon={<ClockIcon className="h-4 w-4" style={{ color: '#E03131' }} />}
            />
          </div>

          {/* Charts + Activity side by side */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-6">
            {/* Charts span 2/3 */}
            <div className="xl:col-span-2 card p-6 animate-slide-up">
              <ChartComponent />
            </div>

            {/* Activity Feed spans 1/3 */}
            <div className="card p-6 animate-slide-up" style={{ animationDelay: '0.1s' }}>
              <ActivityFeed />
            </div>
          </div>

          {/* Data Table */}
          <div className="card p-6 animate-slide-up" style={{ animationDelay: '0.2s' }}>
            <DataTable
              title="Recent Expenses"
              columns={tableColumns}
              data={tableData}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
