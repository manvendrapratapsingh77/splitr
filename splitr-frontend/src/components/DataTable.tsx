'use client';

import React from 'react';
import { ChevronUpDownIcon } from '@heroicons/react/24/outline';

interface TableColumn {
  header:   string;
  accessor: string;
  sortable?: boolean;
  render?:  (val: any, row: any) => React.ReactNode;
}

interface DataTableProps {
  columns: TableColumn[];
  data:    Record<string, any>[];
  title?:  string;
}

const statusColors: Record<string, string> = {
  Active:    'badge-green',
  Pending:   'badge-red',
  Completed: 'badge-gray',
};

export default function DataTable({ columns, data, title }: DataTableProps) {
  return (
    <div>
      {title && (
        <h3
          className="text-white font-semibold text-base mb-4"
          style={{ fontFamily: 'Syne, sans-serif' }}
        >{title}</h3>
      )}
      <div className="overflow-x-auto rounded-xl" style={{ border: '1px solid #1E1E1E' }}>
        <table className="min-w-full table-dark">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.accessor} className="whitespace-nowrap">
                  <div className="flex items-center gap-1">
                    {col.header}
                    {col.sortable && (
                      <ChevronUpDownIcon className="h-3 w-3 text-[#444]" />
                    )}
                  </div>
                </th>
              ))}
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row, idx) => (
              <tr key={idx}>
                {columns.map((col) => (
                  <td key={col.accessor}>
                    {col.render
                      ? col.render(row[col.accessor], row)
                      : col.accessor === 'status'
                        ? (
                          <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${statusColors[row[col.accessor]] ?? 'badge-gray'}`}>
                            {row[col.accessor]}
                          </span>
                        )
                        : row[col.accessor]
                    }
                  </td>
                ))}
                <td>
                  <div className="flex items-center gap-2">
                    <button className="text-xs px-3 py-1 rounded-lg transition-colors"
                      style={{ color: '#E03131', border: '1px solid rgba(224,49,49,0.3)' }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'rgba(224,49,49,0.08)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                    >View</button>
                    <button className="text-xs px-3 py-1 rounded-lg transition-colors"
                      style={{ color: '#555', border: '1px solid #1E1E1E' }}
                      onMouseEnter={e => (e.currentTarget.style.color = '#888')}
                      onMouseLeave={e => (e.currentTarget.style.color = '#555')}
                    >Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
