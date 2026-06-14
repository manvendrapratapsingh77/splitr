import React, { useState } from 'react';
import { ArrowLeftOnRectangleIcon, UserIcon } from '@heroicons/react/solid';

interface AuthFormProps {
  type: 'login' | 'signup';
}

export default function AuthForm({ type }: AuthFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Placeholder – in a real app you would call an auth API
    console.log({ type, name, email, password });
  };

  return (
    <div className="bg-pink-glass border border-pink-200 rounded-2xl shadow-xl p-8 w-96">
      <h2 className="text-2xl font-display text-pink-800 mb-6 text-center">
        {type === 'login' ? 'Welcome Back' : 'Create Account'}
      </h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        {type === 'signup' && (
          <div>
            <label className="block text-sm font-medium text-pink-600" htmlFor="name">
              Name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="mt-1 block w-full rounded-md border-pink-200 focus:border-pink-400 bg-white/70 backdrop-blur p-2"
            />
          </div>
        )}
        <div>
          <label className="block text-sm font-medium text-pink-600" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="mt-1 block w-full rounded-md border-pink-200 focus:border-pink-400 bg-white/70 backdrop-blur p-2"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-pink-600" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="mt-1 block w-full rounded-md border-pink-200 focus:border-pink-400 bg-white/70 backdrop-blur p-2"
          />
        </div>
        <button
          type="submit"
          className="w-full bg-pinkAccent text-white py-2 rounded-md hover:bg-pinkAccent/90 transition"
        >
          {type === 'login' ? 'Sign In' : 'Register'}
        </button>
      </form>
      {type === 'login' && (
        <p className="mt-4 text-center text-sm text-pink-600">
          Don’t have an account?{' '}
          <a href="/signup" className="text-pink-800 underline">
            Sign up
          </a>
        </p>
      )}
    </div>
  );
}
