"use client";

import { useActionState } from "react";
import { setPassword } from "./actions";

const input = "rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";

export function PasswordForm() {
  const [state, action, pending] = useActionState(setPassword, undefined);
  const describedBy = state?.error ? "password-error" : undefined;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="password" className="text-sm font-medium">
          New password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
          aria-invalid={state?.error ? true : undefined}
          aria-describedby={describedBy ? `password-hint ${describedBy}` : "password-hint"}
          className={input}
        />
        <p id="password-hint" className="text-sm text-zinc-600 dark:text-zinc-400">
          At least 10 characters.
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="confirm" className="text-sm font-medium">
          Confirm password
        </label>
        <input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={state?.error ? true : undefined}
          aria-describedby={describedBy}
          className={input}
        />
      </div>
      {state?.error && (
        <p id="password-error" role="alert" className="text-sm text-red-700 dark:text-red-400">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-zinc-900 px-4 py-2 font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {pending ? "Saving…" : "Save password"}
      </button>
    </form>
  );
}
