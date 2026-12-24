import { useEffect, useState } from "preact/hooks";
import { GAME_NAME } from "@kingsbridge/shared";
import { needsInvite, signIn } from "../net.ts";

export function SignIn() {
  const [isNew, setIsNew] = useState(false);
  const [invite, setInvite] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    needsInvite().then(setInvite, () => undefined);
  }, []);

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget as HTMLFormElement)) as Record<string, string>;
    setBusy(true);
    setError("");
    signIn(isNew ? "/register" : "/login", fields).catch((reason: Error) => {
      setError(reason.message);
      setBusy(false);
    });
  };

  return (
    <main class="setup">
      <h1>{GAME_NAME}</h1>
      <form onSubmit={submit}>
        <h2>{isNew ? "Create an account" : "Sign in"}</h2>
        <label>Name<input name="username" autocomplete="username" autocapitalize="none" spellcheck={false} required minLength={3} maxLength={20} pattern="[A-Za-z0-9_\-]+" title="Letters, digits, - and _" /></label>
        <label>
          Password
          <input name="password" type="password" autocomplete={isNew ? "new-password" : "current-password"} required minLength={isNew ? 8 : undefined} maxLength={200} />
          {isNew && <small>At least 8 characters. If you forget it, only the person who runs this server can set a new one.</small>}
        </label>
        {isNew && invite && <label>Invite code<input name="invite" required autocomplete="off" /></label>}
        {error && <p class="problem" role="alert">{error}</p>}
        <button class="primary" disabled={busy}>{isNew ? "Create account" : "Sign in"}</button>
        <button type="button" class="link" onClick={() => { setIsNew(!isNew); setError(""); }}>
          {isNew ? "I already have an account" : "I'm new here: create an account"}
        </button>
      </form>
      <p><a href="/local">Play on this screen</a> without an account, or <a href="/cards">see all cards</a>.</p>
    </main>
  );
}
