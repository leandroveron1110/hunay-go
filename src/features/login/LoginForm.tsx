"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { login } from "@/mini-back/infrastructure/network/logistics-origin/logistcs-origin.api";

export function LoginForm() {
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedUsername = username.trim();

    if (!trimmedUsername || !password) {
      setErrorMessage("Ingresá tu usuario y contraseña.");
      return;
    }

    setIsSubmitting(true);

    try {
      await login(trimmedUsername, password);
      router.replace("/");
    } catch (error) {
      if (error instanceof Error && error.message) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Usuario o contraseña incorrectos.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#4A0638]/15 bg-white shadow-sm">
      <div className="h-1.5 w-full bg-[#4A0638]" />

      <div className="p-6 sm:p-8">
        <div className="mb-6">
          <div className="inline-flex items-center gap-2 rounded-lg bg-[#4A0638]/8 px-2.5 py-1 text-xs font-extrabold tracking-wider text-[#4A0638]">
            <span>HUNAY GO</span>
          </div>

          <h1 className="mt-3 text-xl font-bold tracking-tight text-neutral-900">
            Acceso al panel de envíos
          </h1>

          <p className="mt-1 text-xs text-neutral-500">
            Ingresá con el usuario asignado a tu local.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="hunay-go-username"
              className="mb-1.5 block text-xs font-semibold text-neutral-800"
            >
              Usuario del local
            </label>
            <input
              id="hunay-go-username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="ej: baru_go"
              className="w-full rounded-xl border border-neutral-200 bg-[#FAF7F9] px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 transition focus:border-[#4A0638] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A0638]/15"
            />
          </div>

          <div>
            <label
              htmlFor="hunay-go-password"
              className="mb-1.5 block text-xs font-semibold text-neutral-800"
            >
              Contraseña
            </label>
            <input
              id="hunay-go-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-neutral-200 bg-[#FAF7F9] px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 transition focus:border-[#4A0638] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A0638]/15"
            />
          </div>

          {errorMessage && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-[#4A0638] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#360428] active:scale-[0.99] disabled:opacity-50"
          >
            {isSubmitting ? "Ingresando..." : "Ingresar"}
          </button>
        </form>
      </div>
    </div>
  );
}