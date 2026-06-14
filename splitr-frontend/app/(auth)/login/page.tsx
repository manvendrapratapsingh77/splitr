'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('auth/login', { json: { email, password } });
      router.push('/dashboard');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Login failed. Please try again.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-root">
      {/* Ambient glow blobs */}
      <div className="glow-blob glow-blob-1" />
      <div className="glow-blob glow-blob-2" />

      {/* Grid overlay */}
      <div className="grid-overlay" />

      <div className="auth-container">
        {/* Left Panel — branding */}
        <div className="auth-left">
          <div className="auth-left-inner">
            <div className="brand-logo">S</div>
            <h1 className="brand-title">Splitr</h1>
            <p className="brand-tagline">Every rupee,<br />accounted for.</p>

            <div className="auth-stats">
              <div className="auth-stat">
                <span className="auth-stat-value">28+</span>
                <span className="auth-stat-label">Expenses tracked</span>
              </div>
              <div className="auth-stat">
                <span className="auth-stat-value">5</span>
                <span className="auth-stat-label">Flatmates synced</span>
              </div>
              <div className="auth-stat">
                <span className="auth-stat-value">₹0</span>
                <span className="auth-stat-label">Disputes this month</span>
              </div>
            </div>

            <div className="auth-testimonial">
              <p className="auth-testimonial-text">&ldquo;Finally, a way to split bills without the awkward WhatsApp conversations.&rdquo;</p>
              <div className="auth-testimonial-author">
                <div className="auth-avatar">A</div>
                <div>
                  <p className="auth-author-name">Aisha</p>
                  <p className="auth-author-role">Flatmates Group Admin</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel — form */}
        <div className="auth-right">
          <div className="auth-form-wrapper">
            <div className="auth-form-header">
              <h2 className="auth-form-title">Welcome back</h2>
              <p className="auth-form-subtitle">Sign in to your Splitr account</p>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
              {error && (
                <div className="auth-error">
                  <span>⚠</span> {error}
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="login-email" className="auth-label">Email address</label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="auth-input"
                />
              </div>

              <div className="auth-field">
                <div className="auth-label-row">
                  <label htmlFor="login-password" className="auth-label">Password</label>
                  <a href="#" className="auth-forgot">Forgot password?</a>
                </div>
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="auth-input"
                />
              </div>

              <button type="submit" disabled={loading} className="auth-btn-primary">
                {loading ? (
                  <span className="auth-btn-loading">
                    <span className="auth-spinner" />
                    Signing in...
                  </span>
                ) : 'Sign in'}
              </button>

              <p className="auth-switch">
                Don&apos;t have an account?{' '}
                <Link href="/register" className="auth-link">Create one free</Link>
              </p>
            </form>
          </div>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=Inter:wght@300;400;500;600&display=swap');

        .auth-root {
          min-height: 100vh;
          background: #050505;
          display: flex;
          align-items: stretch;
          position: relative;
          overflow: hidden;
          font-family: 'Inter', sans-serif;
        }

        .glow-blob {
          position: absolute;
          border-radius: 50%;
          filter: blur(120px);
          pointer-events: none;
          z-index: 0;
        }
        .glow-blob-1 {
          width: 600px; height: 600px;
          background: radial-gradient(circle, rgba(224,49,49,0.18) 0%, transparent 70%);
          top: -200px; left: -100px;
          animation: floatA 8s ease-in-out infinite alternate;
        }
        .glow-blob-2 {
          width: 400px; height: 400px;
          background: radial-gradient(circle, rgba(224,49,49,0.1) 0%, transparent 70%);
          bottom: -100px; right: 100px;
          animation: floatB 10s ease-in-out infinite alternate;
        }

        @keyframes floatA {
          from { transform: translate(0, 0) scale(1); }
          to   { transform: translate(40px, 30px) scale(1.1); }
        }
        @keyframes floatB {
          from { transform: translate(0, 0) scale(1); }
          to   { transform: translate(-30px, -20px) scale(1.08); }
        }

        .grid-overlay {
          position: absolute;
          inset: 0;
          background-image:
            linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px);
          background-size: 60px 60px;
          z-index: 0;
          pointer-events: none;
        }

        .auth-container {
          display: flex;
          width: 100%;
          position: relative;
          z-index: 1;
        }

        /* ── Left Panel ── */
        .auth-left {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 3rem;
          border-right: 1px solid rgba(255,255,255,0.05);
          position: relative;
        }

        .auth-left-inner {
          max-width: 440px;
        }

        .brand-logo {
          width: 56px; height: 56px;
          background: linear-gradient(135deg, #E03131 0%, #7B0000 100%);
          border-radius: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.5rem;
          font-weight: 800;
          color: white;
          font-family: 'Syne', sans-serif;
          margin-bottom: 1.5rem;
          box-shadow: 0 0 40px rgba(224,49,49,0.4);
        }

        .brand-title {
          font-family: 'Syne', sans-serif;
          font-size: 2rem;
          font-weight: 800;
          color: white;
          margin: 0 0 1rem 0;
          letter-spacing: -0.02em;
        }

        .brand-tagline {
          font-size: 3rem;
          font-weight: 700;
          font-family: 'Syne', sans-serif;
          color: white;
          line-height: 1.15;
          margin: 0 0 3rem 0;
        }
        .brand-tagline span { color: #E03131; }

        .auth-stats {
          display: flex;
          gap: 2rem;
          margin-bottom: 3rem;
          padding-bottom: 2rem;
          border-bottom: 1px solid rgba(255,255,255,0.07);
        }
        .auth-stat-value {
          display: block;
          font-family: 'Syne', sans-serif;
          font-size: 1.5rem;
          font-weight: 800;
          color: #E03131;
        }
        .auth-stat-label {
          display: block;
          font-size: 0.72rem;
          color: #555;
          margin-top: 2px;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .auth-testimonial {
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.06);
          border-radius: 16px;
          padding: 1.5rem;
        }
        .auth-testimonial-text {
          color: #999;
          font-size: 0.9rem;
          line-height: 1.6;
          margin: 0 0 1rem 0;
          font-style: italic;
        }
        .auth-testimonial-author {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }
        .auth-avatar {
          width: 36px; height: 36px;
          border-radius: 50%;
          background: linear-gradient(135deg, #E03131, #7B0000);
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-weight: 700;
          font-size: 0.85rem;
          flex-shrink: 0;
        }
        .auth-author-name {
          color: white;
          font-weight: 600;
          font-size: 0.85rem;
          margin: 0;
        }
        .auth-author-role {
          color: #555;
          font-size: 0.75rem;
          margin: 0;
        }

        /* ── Right Panel ── */
        .auth-right {
          width: 480px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 3rem;
          background: rgba(255,255,255,0.015);
        }

        .auth-form-wrapper { width: 100%; }

        .auth-form-header { margin-bottom: 2rem; }
        .auth-form-title {
          font-family: 'Syne', sans-serif;
          font-size: 2rem;
          font-weight: 800;
          color: white;
          margin: 0 0 0.5rem 0;
          letter-spacing: -0.02em;
        }
        .auth-form-subtitle {
          color: #555;
          font-size: 0.9rem;
          margin: 0;
        }

        .auth-form { display: flex; flex-direction: column; gap: 1.25rem; }

        .auth-error {
          background: rgba(224,49,49,0.08);
          border: 1px solid rgba(224,49,49,0.25);
          color: #FF6B6B;
          font-size: 0.85rem;
          padding: 0.75rem 1rem;
          border-radius: 10px;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .auth-field { display: flex; flex-direction: column; gap: 0.5rem; }

        .auth-label-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .auth-label {
          font-size: 0.82rem;
          font-weight: 500;
          color: #888;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .auth-forgot {
          font-size: 0.8rem;
          color: #E03131;
          text-decoration: none;
          transition: opacity 0.2s;
        }
        .auth-forgot:hover { opacity: 0.7; }

        .auth-input {
          width: 100%;
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 12px;
          padding: 0.85rem 1rem;
          color: white;
          font-size: 0.95rem;
          font-family: 'Inter', sans-serif;
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
          box-sizing: border-box;
        }
        .auth-input::placeholder { color: #333; }
        .auth-input:focus {
          border-color: rgba(224,49,49,0.5);
          box-shadow: 0 0 0 3px rgba(224,49,49,0.1);
          background: rgba(255,255,255,0.06);
        }

        .auth-btn-primary {
          width: 100%;
          padding: 0.9rem;
          background: linear-gradient(135deg, #E03131 0%, #9B0000 100%);
          color: white;
          font-weight: 600;
          font-size: 0.95rem;
          font-family: 'Inter', sans-serif;
          border: none;
          border-radius: 12px;
          cursor: pointer;
          transition: opacity 0.2s, transform 0.2s, box-shadow 0.2s;
          box-shadow: 0 4px 24px rgba(224,49,49,0.35);
          margin-top: 0.25rem;
        }
        .auth-btn-primary:hover:not(:disabled) {
          opacity: 0.92;
          transform: translateY(-1px);
          box-shadow: 0 8px 32px rgba(224,49,49,0.45);
        }
        .auth-btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

        .auth-btn-loading {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
        }

        .auth-spinner {
          width: 16px; height: 16px;
          border: 2px solid rgba(255,255,255,0.3);
          border-top-color: white;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
          display: inline-block;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        .auth-switch {
          text-align: center;
          font-size: 0.85rem;
          color: #555;
          margin: 0;
        }

        .auth-link {
          color: #E03131;
          font-weight: 600;
          text-decoration: none;
          transition: opacity 0.2s;
        }
        .auth-link:hover { opacity: 0.75; }

        @media (max-width: 900px) {
          .auth-left { display: none; }
          .auth-right { width: 100%; }
        }
      `}</style>
    </div>
  );
}
