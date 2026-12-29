import { useState } from "react";
import { PasswordRecovery, recoveryLink } from "./PasswordRecovery.jsx";
import { Link, useLocation } from "react-router-dom";
import { Input, PasswordInput } from "../../../shared/ui/controls.jsx";
import { phonePattern } from "../../../shared/lib/formFields.js";
import { useAuth } from "../hooks/AuthContext.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { Button, buttonVariants } from "../../../shared/ui/button.jsx";

export function LoginRegisterForm({ register, onAuthenticated, onSwitch }) {
  const [recovering, setRecovering] = useState(false);
  const { pathname, search, state } = useLocation();
  const action = useAction(),
    auth = useAuth(),
    flash = useFlash();
  if (recovering) return <PasswordRecovery onBack={() => setRecovering(false)} />;
  return (
    <>
      <form
        aria-busy={action.busy}
        className="grid grid-cols-2 max-[400px]:grid-cols-1 gap-2.5 [&>label]:m-0 [&_input]:h-touch"
        onInvalid={(event) => {
          // Native validation does not consistently focus the first invalid field.
          // React bubbles an invalid event for every failing control.
          if (event.target === event.currentTarget.querySelector(":invalid"))
            event.target.focus();
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          if (!data.phone) delete data.phone;
          action.run(async () => {
            const account = await (register ? auth.register(data) : auth.login(data));
            onAuthenticated?.(account);
            flash.success(
              register
                ? "Account created. Welcome to FootPass!"
                : "Signed in successfully.",
            );
          });
        }}
      >
        {register && (
          <>
            <label>
              First name
              <Input autoComplete="given-name" name="firstName" maxLength={60} required />
            </label>
            <label>
              Last name
              <Input autoComplete="family-name" name="lastName" maxLength={60} required />
            </label>
            <label className="col-span-full">
              Phone (optional)
              <Input
                autoComplete="tel"
                name="phone"
                type="tel"
                placeholder="+212612345678"
                pattern={phonePattern}
                onInvalid={(event) => {
                  event.currentTarget.setCustomValidity(
                    "Enter + followed by 2 to 15 digits, starting with a nonzero digit. Example: +212612345678.",
                  );
                }}
                onInput={(event) => event.currentTarget.setCustomValidity("")}
              />
            </label>
          </>
        )}
        <label className="col-span-full">
          Email
          <Input
            name="email"
            maxLength={120}
            type="email"
            autoComplete="email"
            required
          />
        </label>
        <label className="col-span-full">
          Password
          <PasswordInput
            name="password"
            autoComplete={register ? "new-password" : "current-password"}
            minLength={register ? 8 : undefined}
            maxLength={72}
            required
          />
        </label>
        <Button
          className="col-span-full mt-2 h-touch"
          busy={action.busy}
          loadingLabel="Please wait…"
        >
          Continue
        </Button>
      </form>
      <ActionError action={action} />
      {!register && (
        <button
          type="button"
          className={recoveryLink + " mt-3"}
          disabled={action.busy}
          onClick={() => setRecovering(true)}
        >
          Forgot password?
        </button>
      )}
      <div className="mt-2.5">
        {onSwitch ? (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={action.busy}
            onClick={onSwitch}
          >
            {register ? "Already have an account?" : "Create an account"}
          </Button>
        ) : (
          <Link
            to={{ pathname, search, hash: register ? "" : "#register" }}
            replace
            state={state}
            aria-disabled={action.busy || undefined}
            onClick={(event) => {
              if (action.busy) event.preventDefault();
            }}
            className={
              buttonVariants({ variant: "outline" }) +
              " flex h-touch w-full aria-disabled:pointer-events-none aria-disabled:opacity-50"
            }
          >
            {register ? "Already have an account?" : "Create an account"}
          </Link>
        )}
      </div>
    </>
  );
}
