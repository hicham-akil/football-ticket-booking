import { useState } from "react";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { Button } from "../../../shared/ui/button.jsx";
import { Input, PasswordInput } from "../../../shared/ui/controls.jsx";
import { requestReset, resetPassword } from "../api/authService.js";

export const recoveryLink =
  "relative w-fit cursor-pointer text-meta font-medium text-ink-soft transition-colors hover:text-ink active:opacity-70 after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform hover:after:scale-x-100 focus-visible:after:scale-x-100 motion-reduce:after:transition-none disabled:cursor-not-allowed disabled:opacity-50";

export function PasswordRecovery({ onBack }) {
  const action = useAction();
  const flash = useFlash();
  const [email, setEmail] = useState("");
  const [requested, setRequested] = useState(false);
  function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    action.run(async () => {
      if (requested) {
        await resetPassword(data);
        flash.success("Password updated. Sign in with your new password.");
        onBack();
      } else {
        await requestReset(data.email);
        setEmail(data.email);
        setRequested(true);
      }
    });
  }
  return (
    <form className="grid gap-3" key={String(requested)} onSubmit={submit}>
      <h2>Reset password</h2>
      {requested ? (
        <>
          <p role="status" className="text-meta">
            If an account exists, check your email for a code. It expires in 15 minutes.
            Wait one minute before requesting another code.
          </p>
          <label>
            Reset code
            <Input
              name="code"
              autoComplete="one-time-code"
              required
              pattern="[a-f0-9]{32}"
              maxLength={32}
            />
          </label>
          <label>
            New password
            <PasswordInput
              name="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
            />
          </label>
        </>
      ) : (
        <label>
          Email
          <Input
            type="email"
            name="email"
            defaultValue={email}
            required
            autoComplete="email"
            maxLength={120}
          />
        </label>
      )}
      <ActionError action={action} />
      <Button busy={action.busy}>
        {requested ? "Update password" : "Send reset code"}
      </Button>
      {requested && (
        <button
          className={recoveryLink + " mx-auto"}
          type="button"
          disabled={action.busy}
          onClick={() => {
            action.setError("");
            setRequested(false);
          }}
        >
          Request another code
        </button>
      )}
      <button
        className={recoveryLink + " mx-auto"}
        type="button"
        disabled={action.busy}
        onClick={onBack}
      >
        Back to sign in
      </button>
    </form>
  );
}
