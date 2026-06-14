'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('auth/register', { json: { email, password, displayName } });
      router.push('/dashboard');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Registration failed. Please try again.';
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
            <p className="brand-tagline">Split smarter.<br /><span>Settle faster.</span></p>

            <ul className="auth-features">
              <li className="auth-feature">
                <span className="auth-feature-icon">₹</span>
                <div>
                  <p className="auth-feature-title">Multi-currency support</p>
                  <p className="auth-feature-desc">INR, USD, EUR — auto-converted at live rates</p>
                </div>
              </li>
              <li className="auth-feature">
                <span className="auth-feature-icon">⚖</span>
                <div>
                  <p className="auth-feature-title">Flexible splits</p>
                  <p className="auth-feature-desc">Equal, unequal, percentage, or share-based</p>
                </div>
              </li>
              <li className="auth-feature">
                <span className="auth-feature-icon">📊</span>
                <div>
                  <p className="auth-feature-title">Real-time balances</p>
                  <p className="auth-feature-desc">Always know who owes what, instantly</p>
                </div>
              </li>
            </ul>
          </div>
        </div>

        {/* Right Panel — form */}
        <div className="auth-right">
          <div className="auth-form-wrapper">
            <div className="auth-form-header">
              <h2 className="auth-form-title">Create account</h2>
              <p className="auth-form-subtitle">Join Splitr — it&apos;s free forever</p>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
              {error && (
                <div className="auth-error">
                  <span>⚠</span> {error}
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="register-name" className="auth-label">Display name</label>
                <input
                  id="register-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  required
                  className="auth-input"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="register-email" className="auth-label">Email address</label>
                <input
                  id="register-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="auth-input"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="register-password" className="auth-label">Password</label>
                <input
                  id="register-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  required
                  minLength={8}
                  className="auth-input"
                />
              </div>

              <button type="submit" disabled={loading} className="auth-btn-primary">
                {loading ? (
                  <span className="auth-btn-loading">
                    <span className="auth-spinner" />
                    Creating account...
                  </span>
                ) : 'Create account →'}
              </button>

              <p className="auth-terms">
                By creating an account you agree to our{' '}
                <a href="#" className="auth-link">Terms</a> &amp;{' '}
                <a href="#" className="auth-link">Privacy Policy</a>.
              </p>

              <p className="auth-switch">
                Already have an account?{' '}
                <Link href="/login" className="auth-link">Sign in</Link>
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
          position: absolute; inset: 0;
          background-image:
            linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px);
          background-size: 60px 60px;
          z-index: 0; pointer-events: none;
        }

        .auth-container { display: flex; width: 100%; position: relative; z-index: 1; }

        .auth-left {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 3rem;
          border-right: 1px solid rgba(255,255,255,0.05);
        }
        .auth-left-inner { max-width: 440px; }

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

        .auth-features { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 1.5rem; }
        .auth-feature {
          display: flex;
          align-items: flex-start;
          gap: 1rem;
          padding: 1.25rem;
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.06);
          border-radius: 14px;
          transition: border-color 0.2s;
        }
        .auth-feature:hover { border-color: rgba(224,49,49,0.2); }
        .auth-feature-icon {
          width: 40px; height: 40px;
          background: rgba(224,49,49,0.1);
          border: 1px solid rgba(224,49,49,0.2);
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1rem;
          color: #E03131;
          flex-shrink: 0;
        }
        .auth-feature-title { color: white; font-size: 0.9rem; font-weight: 600; margin: 0 0 0.2rem 0; }
        .auth-feature-desc { color: #555; font-size: 0.8rem; margin: 0; line-height: 1.5; }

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
        .auth-form-subtitle { color: #555; font-size: 0.9rem; margin: 0; }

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

        .auth-label {
          font-size: 0.82rem;
          font-weight: 500;
          color: #888;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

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
          display: flex; align-items: center; justify-content: center; gap: 0.5rem;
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

        .auth-terms {
          text-align: center;
          font-size: 0.78rem;
          color: #444;
          margin: 0;
        }

        .auth-switch { text-align: center; font-size: 0.85rem; color: #555; margin: 0; }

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
