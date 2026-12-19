import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { loginOrganiser } from '../services/picnicService';

interface OrganiserLoginProps {
  onLoginSuccess: (session: { token: string; username: string }) => void;
  onBackToPublic: () => void;
}

export function OrganiserLogin({
  onLoginSuccess,
  onBackToPublic,
}: OrganiserLoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError('Please enter both username and password.');
      return;
    }

    setSigningIn(true);
    try {
      const session = await loginOrganiser(username.trim(), password);
      onLoginSuccess(session);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Invalid username or password. Please try again.';
      setError(message);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col justify-between px-4 py-8">
      <div className="max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={onBackToPublic}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] transition-colors py-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to PicnicBites Menu
        </button>
      </div>

      <main className="max-w-md w-full mx-auto my-auto py-8">
        <div className="bg-white border border-[#E7E1D8] rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-[#EAF3EE] text-[#1B4332] flex items-center justify-center mb-5">
            <Lock className="w-6 h-6" aria-hidden="true" />
          </div>

          <p className="text-xs font-semibold text-[#1B4332] mb-1">PicnicBites Administration</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917] mb-2">
            Organiser Sign In
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed mb-6">
            Enter your organiser credentials to manage the menu, review private family
            contributions, plan serving quantities, and export final lists.
          </p>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {error && (
              <div
                role="alert"
                className="bg-[#D95D1E]/10 border border-[#D95D1E]/30 rounded-lg p-3.5 text-xs sm:text-sm text-[#9A3412]"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="organiser-username"
                className="block text-sm font-semibold text-[#1C1917] mb-1.5"
              >
                Username
              </label>
              <input
                id="organiser-username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter organiser username"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:bg-white focus:outline-none focus:border-[#1B4332] min-h-[46px]"
              />
            </div>

            <div>
              <label
                htmlFor="organiser-password"
                className="block text-sm font-semibold text-[#1C1917] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="organiser-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:bg-white focus:outline-none focus:border-[#1B4332] min-h-[46px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-md flex items-center justify-center text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#133124] transition-colors shadow-sm min-h-[48px] disabled:opacity-60 cursor-pointer mt-2"
            >
              {signingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign In to Dashboard</span>
              )}
            </button>
          </form>

          <p className="text-xs text-[#57534E] leading-relaxed pt-4 mt-5 border-t border-[#F0EAE1]">
            Students and parents do not need an account to explore the menu, vote on dishes, or
            suggest food ideas.
          </p>
        </div>
      </main>

      <footer className="max-w-md w-full mx-auto text-center text-xs text-[#57534E]">
        Protected Organiser Access · Server-Verified Session
      </footer>
    </div>
  );
}
