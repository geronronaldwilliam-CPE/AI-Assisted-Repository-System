import type { FormEventHandler } from "react";

interface LoginViewProps {
  authError: string;
  authBusy: boolean;
  email: string;
  password: string;
  showDemoQuickFill: boolean;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onQuickFill: (role: "student" | "admin") => void;
}

export default function LoginView({
  authError,
  authBusy,
  email,
  password,
  showDemoQuickFill,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  onQuickFill,
}: LoginViewProps) {
  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex items-center justify-center p-4">
      <div className="cpe-card w-full max-w-md p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-white text-lg mb-3">
            UB
          </div>
          <h1 className="text-xl font-bold text-white">Repository System V2</h1>
          <p className="text-xs text-slate-400 mt-1">
            University of Batangas Lipa Campus • Engineering Repository
          </p>
        </div>

        {authError && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300"
          >
            {authError}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs text-slate-300 mb-1">
              UB Institutional Email
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              required
              className="cpe-field w-full px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="block text-xs text-slate-300 mb-1">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(event) => onPasswordChange(event.target.value)}
              placeholder="••••••••"
              required
              className="cpe-field w-full px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={authBusy}
            className="cpe-button cpe-button-primary w-full"
          >
            {authBusy ? "Signing In..." : "Sign In"}
          </button>
        </form>

        {showDemoQuickFill && (
          <div className="mt-6 pt-5 border-t border-slate-800/80">
            <p className="text-[11px] text-slate-400 text-center mb-2.5">
              Quick Fill Demo Accounts:
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onQuickFill("student")}
                className="py-2 px-3 rounded-lg bg-slate-800/70 hover:bg-slate-800 text-xs text-slate-200 border border-slate-700"
              >
                Student Account
              </button>
              <button
                type="button"
                onClick={() => onQuickFill("admin")}
                className="py-2 px-3 rounded-lg bg-indigo-950/60 hover:bg-indigo-900/60 text-xs text-indigo-300 border border-indigo-800/60"
              >
                Admin / Prof Account
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
