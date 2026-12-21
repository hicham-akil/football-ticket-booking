import { phonePattern } from "../../../shared/lib/formFields.js";
import { Button } from "../../../shared/ui/button.jsx";

export function ProfileForm({ profile, busy, disabled, onSave, onChange }) {
  return (
    <form
      key={profile.updatedAt}
      onChange={onChange}
      onSubmit={(e) => {
        e.preventDefault();
        if (disabled || busy) return;
        const d = Object.fromEntries(new FormData(e.currentTarget));
        if (!d.password) delete d.password;
        onSave(d);
      }}
    >
      <label>
        First name
        <input
          name="firstName"
          maxLength={60}
          defaultValue={profile.firstName}
          required
        />
      </label>
      <label>
        Last name
        <input name="lastName" maxLength={60} defaultValue={profile.lastName} required />
      </label>
      <label>
        Email
        <input value={profile.email} readOnly />
      </label>
      <label>
        Phone
        <input
          name="phone"
          type="tel"
          pattern={phonePattern}
          title="Use international format, for example +212612345678"
          defaultValue={profile.phone || ""}
        />
      </label>
      <label>
        New password (optional)
        <input
          type="password"
          name="password"
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
        />
      </label>
      <Button busy={busy} disabled={disabled}>
        Save
      </Button>
    </form>
  );
}
