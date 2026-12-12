import { useState, type FormEventHandler } from "react";

interface LoginViewProps {
  authError: string;
  authBusy: boolean;
  email: string;
  password: string;
  showDemoQuickFill: boolean;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onRegister: (body: {
    name: string;
    email: string;
    studentId: string;
    password: string;
  }) => Promise<void>;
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
  onRegister,
  onQuickFill,
}: LoginViewProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [regName, setRegName] = useState("");
  const [regStudentId, setRegStudentId] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");

  const handleRegisterSubmit: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    await onRegister({
      name: regName,
      email: regEmail,
      studentId: regStudentId,
      password: regPassword,
    });
  };

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--text-primary)] flex items-center justify-center p-4">
      <div className="cpe-card w-full max-w-md p-8">
        <div className="flex flex-col items-center text-center mb-5">
          <div className="w-12 h-12 rounded-lg bg-[var(--surface-control)] border border-[var(--border-strong)] flex items-center justify-center font-bold text-[var(--text-primary)] text-lg mb-3">
            UB
          </div>
          <h1 className="text-xl font-bold text-white">Repository System V2</h1>
          <p className="text-xs text-slate-400 mt-1">
            University of Batangas Lipa Campus • Engineering Repository
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--surface-3)] border border-[var(--border-subtle)] mb-5">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`py-2 rounded-lg text-xs font-semibold transition ${
              mode === "login"
                ? "bg-[var(--accent)] text-white"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`py-2 rounded-lg text-xs font-semibold transition ${
              mode === "register"
                ? "bg-[var(--accent)] text-white"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            Student Sign-Up
          </button>
        </div>

        {authError && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300"
          >
            {authError}
          </div>
        )}

        {mode === "login" ? (
          <>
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
              <div className="mt-6 pt-5 border-t border-[var(--border-subtle)]">
                <p className="text-[11px] text-slate-400 text-center mb-2.5">
                  Quick Fill Demo Accounts:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onQuickFill("student")}
                    className="py-2 px-3 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] text-xs text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                  >
                    Student Account
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickFill("admin")}
                    className="py-2 px-3 rounded-lg bg-[var(--accent-subtle)] hover:bg-[var(--accent-subtle)] text-xs text-[var(--accent-text)] border border-[var(--accent)]"
                  >
                    Admin / Prof Account
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-name" className="block text-xs text-slate-300 mb-1">
                  Full Name *
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={regName}
                  onChange={(event) => setRegName(event.target.value)}
                  placeholder="Juan Dela Cruz"
                  required
                  className="cpe-field w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="reg-student-id" className="block text-xs text-slate-300 mb-1">
                  Student ID *
                </label>
                <input
                  id="reg-student-id"
                  type="text"
                  value={regStudentId}
                  onChange={(event) => setRegStudentId(event.target.value)}
                  placeholder="2320554"
                  required
                  className="cpe-field w-full px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="reg-email" className="block text-xs text-slate-300 mb-1">
                UB Institutional Email *
              </label>
              <input
                id="reg-email"
                type="email"
                value={regEmail}
                onChange={(event) => setRegEmail(event.target.value)}
                placeholder="2320554@ub.edu.ph"
                required
                className="cpe-field w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="reg-password" className="block text-xs text-slate-300 mb-1">
                Password (min. 6 characters) *
              </label>
              <input
                id="reg-password"
                type="password"
                value={regPassword}
                onChange={(event) => setRegPassword(event.target.value)}
                placeholder="••••••••"
                minLength={6}
                required
                className="cpe-field w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="cpe-button cpe-button-primary w-full"
            >
              {authBusy ? "Creating Account..." : "Create Student Account"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
