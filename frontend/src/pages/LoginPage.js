import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { motion } from 'framer-motion';
import { Eye, EyeSlash, CurrencyBtc } from '@phosphor-icons/react';

export default function LoginPage() {
  const { login, register } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const result = isLogin ? await login(email, password) : await register(email, password, name);
    setLoading(false);
    if (!result.success) setError(result.error);
  };

  return (
    <div className="min-h-screen bg-bg-primary flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, type: 'spring' }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent/10 border border-accent/20 mb-4"
          >
            <CurrencyBtc size={32} weight="bold" className="text-accent" />
          </motion.div>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-white">
            Folio<span className="text-accent">Pulse</span>
          </h1>
          <p className="text-[#A1A1AA] mt-2 font-body text-sm">Portfolio tracking, reimagined</p>
        </div>

        <div className="glass rounded-2xl p-8">
          <div className="flex mb-6 bg-white/5 rounded-xl p-1">
            <button
              data-testid="login-tab"
              onClick={() => { setIsLogin(true); setError(''); }}
              className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-all ${isLogin ? 'bg-accent text-bg-primary' : 'text-[#A1A1AA] hover:text-white'}`}
            >
              Sign In
            </button>
            <button
              data-testid="register-tab"
              onClick={() => { setIsLogin(false); setError(''); }}
              className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-all ${!isLogin ? 'bg-accent text-bg-primary' : 'text-[#A1A1AA] hover:text-white'}`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label className="text-xs tracking-[0.2em] uppercase text-[#A1A1AA] mb-1.5 block">Name</label>
                <input
                  data-testid="register-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-[#A1A1AA]/50 focus:ring-2 focus:ring-accent/50 focus:border-transparent focus:outline-none transition-all font-body"
                  placeholder="Your name"
                />
              </div>
            )}
            <div>
              <label className="text-xs tracking-[0.2em] uppercase text-[#A1A1AA] mb-1.5 block">Email</label>
              <input
                data-testid="login-email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-[#A1A1AA]/50 focus:ring-2 focus:ring-accent/50 focus:border-transparent focus:outline-none transition-all font-body"
                placeholder="you@example.com"
                required
              />
            </div>
            <div>
              <label className="text-xs tracking-[0.2em] uppercase text-[#A1A1AA] mb-1.5 block">Password</label>
              <div className="relative">
                <input
                  data-testid="login-password-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 pr-12 text-white placeholder-[#A1A1AA]/50 focus:ring-2 focus:ring-accent/50 focus:border-transparent focus:outline-none transition-all font-body"
                  placeholder="Min 6 characters"
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  data-testid="toggle-password"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white transition-colors"
                >
                  {showPassword ? <EyeSlash size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                data-testid="auth-error"
                className="text-negative text-sm bg-negative/10 border border-negative/20 rounded-lg px-4 py-2"
              >
                {error}
              </motion.div>
            )}

            <button
              data-testid="login-form-submit-button"
              type="submit"
              disabled={loading}
              className="w-full bg-accent text-bg-primary font-bold py-3 rounded-xl hover:bg-accent/80 hover:shadow-[0_0_20px_rgba(0,240,255,0.4)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-bg-primary border-t-transparent rounded-full animate-spin" />
                  {isLogin ? 'Signing in...' : 'Creating account...'}
                </span>
              ) : (
                isLogin ? 'Sign In' : 'Create Account'
              )}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
