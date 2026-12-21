import { useAuth } from "../../context/AuthContext.jsx";
import { useAction } from "../../hooks/useAction.js";
import { ActionError } from "./ActionError.jsx";
import { Button } from "../ui/button.jsx";

export function LoginRegisterForm({ register, setRegister }) {
  const a = useAction(),
    auth = useAuth();
  return (
    <>
      <form
        key={register}
        onSubmit={(e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          if (!data.phone) delete data.phone;
          a.run(() => (register ? auth.register(data) : auth.login(data)));
        }}
      >
        {register && (
          <>
            <label>
              First name
              <input name="firstName" required />
            </label>
            <label>
              Last name
              <input name="lastName" required />
            </label>
            <label>
              Phone (optional)
              <input
                name="phone"
                type="tel"
                placeholder="+212612345678"
                pattern="[+][1-9][0-9]{1,14}"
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
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={register ? "new-password" : "current-password"}
            minLength={register ? 8 : undefined}
            maxLength={72}
            required
          />
        </label>
        <Button disabled={a.busy}>
          {a.busy ? "Please wait…" : "Continue"}
        </Button>
      </form>
      <ActionError action={a} />
      <Button
        secondary
        disabled={a.busy}
        onClick={() => {
          a.setError("");
          setRegister(!register);
        }}
      >
        {register ? "Already have an account?" : "Create an account"}
      </Button>
    </>
  );
}
