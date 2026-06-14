'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useDropzone } from 'react-dropzone';
import api, { apiGet } from '@/lib/api';
import { formatDate } from '@/lib/date';

interface ImportSession {
  id: string;
  filename: string;
  status: string;
  totalRows: number | null;
  flaggedRows: number;
  startedAt: string;
}

export default function ImportPage() {
  const params = useParams();
  const router = useRouter();
  const groupId = params.id as string;

  const [sessions, setSessions] = React.useState<ImportSession[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [uploading, setUploading] = React.useState(false);

  const fetchSessions = React.useCallback(async () => {
    try {
      const data = await apiGet<ImportSession[]>(`groups/${groupId}/import`);
      setSessions(data);
    } catch (error) {
      console.error('Failed to fetch import sessions:', error);
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  React.useEffect(() => {
    if (groupId) {
      fetchSessions();
    }
  }, [groupId, fetchSessions]);

  const onDrop = React.useCallback(
    async (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;
      setUploading(true);

      const file = acceptedFiles[0];
      const formData = new FormData();
      formData.append('file', file);

      try {
        const response = await api
          .post(`groups/${groupId}/import`, { body: formData })
          .json<{ data: { sessionId: string } }>();

        // Redirect to review page
        router.push(`/groups/${groupId}/import/${response.data.sessionId}`);
      } catch (error: any) {
        console.error('Failed to upload CSV:', error);
        if (error.response) {
          try {
            const errBody = await error.response.json();
            const errCode = errBody?.error?.code;
            const errDetails = errBody?.error?.details;
            
            if (errCode === 'IMPORT_IN_PROGRESS' && errDetails?.sessionId) {
              alert('This file is already being reviewed. Redirecting you to the active review page...');
              router.push(`/groups/${groupId}/import/${errDetails.sessionId}`);
              return;
            }
            
            if (errCode === 'DUPLICATE_IMPORT' && errDetails?.sessionId) {
              alert('This file has already been imported. Redirecting you to the report...');
              router.push(`/groups/${groupId}/import/${errDetails.sessionId}/report`);
              return;
            }
            
            if (errBody?.error?.message) {
              alert(`Failed to upload CSV: ${errBody.error.message}`);
              return;
            }
          } catch (e) {
            console.error('Failed to parse error response:', e);
          }
        }
        alert('Failed to upload CSV. Please make sure the file is valid.');
      } finally {
        setUploading(false);
      }
    },
    [groupId, router]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
    },
    multiple: false,
    disabled: uploading,
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl text-ink">Import Expenses</h1>
        <p className="text-muted text-sm mt-1">Upload a CSV file to bulk import expenses</p>
      </div>

      {/* Drop Zone */}
      <div
        {...getRootProps()}
        className={`bg-surface rounded-2xl border-2 border-dashed p-12 text-center cursor-pointer transition-colors ${
          isDragActive ? 'border-indigo bg-indigo/5' : 'border-border hover:border-indigo/50'
        } ${uploading ? 'opacity-50 pointer-events-none' : ''}`}
      >
        <input {...getInputProps()} />
        <div className="w-16 h-16 rounded-2xl bg-paper mx-auto flex items-center justify-center mb-4">
          <span className="text-3xl">📄</span>
        </div>
        <h3 className="font-medium text-ink mb-2">
          {uploading ? 'Uploading and analyzing...' : isDragActive ? 'Drop your CSV file now' : 'Drop your CSV file here'}
        </h3>
        <p className="text-muted text-sm mb-4">or click to browse</p>
        <p className="text-xs text-muted">
          Supports: date, description, paid_by, amount, currency, split_type, split_with, split_details, notes
        </p>
      </div>

      {/* Previous Imports */}
      <div>
        <h2 className="font-display text-lg text-ink mb-4">Previous Imports</h2>
        {loading ? (
          <div className="text-center py-8 text-muted">Loading previous sessions...</div>
        ) : sessions.length === 0 ? (
          <div className="bg-surface rounded-2xl border border-border p-8 text-center text-muted">
            <p>No imports yet</p>
          </div>
        ) : (
          <div className="bg-surface rounded-2xl border border-border overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-paper/50">
                  <th className="text-left px-6 py-3 text-xs font-semibold text-muted uppercase">File Name</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-muted uppercase">Uploaded</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-muted uppercase">Status</th>
                  <th className="text-right px-6 py-3 text-xs font-semibold text-muted uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {sessions.map((session) => (
                  <tr key={session.id}>
                    <td className="px-6 py-4 text-sm font-medium text-ink">{session.filename}</td>
                    <td className="px-6 py-4 text-sm text-muted">{formatDate(session.startedAt)}</td>
                    <td className="px-6 py-4 text-sm">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
                          session.status === 'completed'
                            ? 'badge-emerald'
                            : session.status === 'awaiting_review'
                            ? 'badge-amber'
                            : 'badge-muted'
                        }`}
                      >
                        {session.status.replace('_', ' ').toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-right">
                      {session.status === 'awaiting_review' ? (
                        <button
                          onClick={() => router.push(`/groups/${groupId}/import/${session.id}`)}
                          className="text-indigo hover:underline font-medium"
                        >
                          Review Review →
                        </button>
                      ) : (
                        <button
                          onClick={() => router.push(`/groups/${groupId}/import/${session.id}/report`)}
                          className="text-muted hover:text-ink font-medium"
                        >
                          View Report →
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
