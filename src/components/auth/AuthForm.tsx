"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
type AuthFormProps = { mode: "login" | "register" };
export default function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [submitting, setSubmitting] = useState(false);
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSubmitting(true); setError(""); setFieldErrors({});
    try {
      const response = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ ...(isRegister ? { name } : {}), email, password, ...(isRegister ? { password_confirmation: passwordConfirmation } : {}) }) });
      const result = await response.json();
      if (!response.ok) { setFieldErrors(result?.errors ?? {}); setError(result?.message ?? "Please check your details and try again."); return; }
      router.replace("/dashboard"); router.refresh();
    } catch { setError("Unable to connect right now. Please try again."); }
    finally { setSubmitting(false); }
  }
  function fieldError(field: string) { return fieldErrors[field]?.[0]; }
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-indigo-600 text-sm font-extrabold text-white shadow-lg shadow-indigo-200">UBW</div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Universal Business Workspace</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{isRegister ? "Create your account" : "Welcome back"}</h1>
          <p className="mt-2 text-sm text-slate-500">{isRegister ? "Create a private workspace for your connected accounts." : "Sign in to continue to your workspace."}</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">{error}</div>}
          {isRegister && <div><label htmlFor="name" className="mb-1.5 block text-xs font-semibold text-slate-700">Full name</label><input id="name" name="name" autoComplete="name" required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" placeholder="Your name" />{fieldError("name") && <p className="mt-1 text-xs text-rose-600">{fieldError("name")}</p>}</div>}
          <div><label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-slate-700">Email address</label><input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" placeholder="you@example.com" />{fieldError("email") && <p className="mt-1 text-xs text-rose-600">{fieldError("email")}</p>}</div>
          <div><label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label><div className="relative"><input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete={isRegister ? "new-password" : "current-password"} required minLength={isRegister ? 8 : 1} value={password} onChange={(event) => setPassword(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 py-2 pl-3 pr-11 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" placeholder={isRegister ? "At least 8 characters" : "Your password"} /><button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-slate-500 transition hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500">{showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button></div>{fieldError("password") && <p className="mt-1 text-xs text-rose-600">{fieldError("password")}</p>}{isRegister && <p className="mt-1 text-[11px] text-slate-400">Use at least 8 characters, including letters and numbers.</p>}</div>
          {isRegister && <div><label htmlFor="password_confirmation" className="mb-1.5 block text-xs font-semibold text-slate-700">Confirm password</label><div className="relative"><input id="password_confirmation" name="password_confirmation" type={showPasswordConfirmation ? "text" : "password"} autoComplete="new-password" required value={passwordConfirmation} onChange={(event) => setPasswordConfirmation(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 py-2 pl-3 pr-11 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" placeholder="Enter password again" /><button type="button" onClick={() => setShowPasswordConfirmation((visible) => !visible)} aria-label={showPasswordConfirmation ? "Hide confirm password" : "Show confirm password"} aria-pressed={showPasswordConfirmation} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-slate-500 transition hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500">{showPasswordConfirmation ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button></div>{fieldError("password_confirmation") && <p className="mt-1 text-xs text-rose-600">{fieldError("password_confirmation")}</p>}</div>}
          <button type="submit" disabled={submitting} className="flex h-11 w-full items-center justify-center rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">{submitting ? "Please wait…" : isRegister ? "Create account" : "Sign in"}</button>
          <p className="pt-1 text-center text-sm text-slate-500">{isRegister ? "Already have an account?" : "New to Business Portal?"} <Link href={isRegister ? "/login" : "/register"} className="font-semibold text-indigo-600 hover:text-indigo-800">{isRegister ? "Sign in" : "Create account"}</Link></p>
        </form>
        <p className="mt-5 text-center text-[11px] text-slate-400">Your LinkedIn password is never requested or stored here.</p>
      </div>
    </main>
  );
}
