import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { KeyRound, Lock, Mail, Phone, Shield, User, X } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useStore } from '@/context/StoreContext';

export function AuthModal() {
  const { authModalMode, setAuthModalMode, refreshAuth, refreshCart, pushToast } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!authModalMode) return null;

  const isRegister = authModalMode === 'register';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (isRegister) {
        await apiRequest('/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, phone, password }),
        });
        pushToast({
          type: 'success',
          title: 'BRO TECH Account Created',
          description: 'Welcome to Dark Neon Elite.',
        });
      } else {
        await apiRequest('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        pushToast({
          type: 'success',
          title: 'Signed In',
          description: 'Your session and bag have been synced.',
        });
      }
      await refreshAuth();
      await refreshCart();
      setAuthModalMode(null);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setAuthModalMode(null)}
          className="fixed inset-0 bg-black/80 backdrop-blur-md"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl glass-panel-neon p-6 sm:p-8"
        >
          <button
            type="button"
            onClick={() => setAuthModalMode(null)}
            aria-label="Close sign in dialog"
            className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-600/30 to-cyan-500/20 text-cyan-300 ring-1 ring-purple-500/40">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                {isRegister ? 'Join BRO TECH Elite' : 'Sign In to BRO TECH'}
              </h2>
              <p className="text-xs text-slate-400">
                Secure Cloudflare-grade session authentication
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {isRegister && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Full Name</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Mohanty"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pl-10 pr-3 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Email Address</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pl-10 pr-3 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            {isRegister && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Mobile Number (Optional)
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pl-10 pr-3 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars with letter & number"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pl-10 pr-3 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="neon-cta-primary mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              {submitting ? 'Authenticating...' : isRegister ? 'Create Account' : 'Sign In'}
            </button>
          </form>

          {/* Helpful Demo Account Fill Buttons (Clearly labeled Demo Credentials) */}
          {!isRegister && (
            <div className="mt-5 rounded-2xl border border-slate-800 bg-slate-950/75 p-3 text-xs text-slate-400">
              <p className="mb-2 font-semibold uppercase tracking-wider text-cyan-300">
                Demo Seed Accounts
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEmail('customer@brotech.in');
                    setPassword('BroTechUser!2026');
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-left hover:border-cyan-400/50 hover:text-white"
                >
                  <div className="font-semibold text-slate-200">Customer Demo</div>
                  <div className="truncate text-[10px] text-slate-400">customer@brotech.in</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('admin@brotech.in');
                    setPassword('BroTechAdmin!2026');
                  }}
                  className="rounded-lg border border-purple-500/40 bg-purple-950/40 px-2.5 py-1.5 text-left hover:border-purple-400 hover:text-white"
                >
                  <div className="font-semibold text-purple-200">Admin Demo</div>
                  <div className="truncate text-[10px] text-purple-300/80">admin@brotech.in</div>
                </button>
              </div>
            </div>
          )}

          <div className="mt-5 text-center text-xs text-slate-400">
            {isRegister ? (
              <>
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setAuthModalMode('login');
                  }}
                  className="font-semibold text-cyan-300 hover:underline"
                >
                  Sign In
                </button>
              </>
            ) : (
              <>
                New to BRO TECH?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setAuthModalMode('register');
                  }}
                  className="font-semibold text-cyan-300 hover:underline"
                >
                  Create Account
                </button>
              </>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
