import { useState } from "react";
import { Field, Input, PasswordInput } from "../../../shared/ui/controls.jsx";
import { phonePattern } from "../../../shared/lib/formFields.js";
import { Button } from "../../../shared/ui/button.jsx";

export function ProfileForm({ profile, busy, disabled, onSave, onChange }) {
  const [changingPassword, setChangingPassword] = useState(false);
  return (
    <form
      key={profile.updatedAt}
      onChange={onChange}
      onSubmit={(e) => {
        e.preventDefault();
        if (disabled || busy) return;
        const d = Object.fromEntries(new FormData(e.currentTarget));
        if (!d.password) {
          delete d.password;
          delete d.currentPassword;
        }
        onSave(d);
      }}
    >
      <h2 className="mb-3 text-subsection font-bold">Personal information</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name">
          <Input
            name="firstName"
            maxLength={60}
            defaultValue={profile.firstName}
            required
          />
        </Field>
        <Field label="Last name">
          <Input
            name="lastName"
            maxLength={60}
            defaultValue={profile.lastName}
            required
          />
        </Field>
        <Field label="Email">
          <Input
            value={profile.email}
            readOnly
            className="bg-soft text-muted-foreground"
          />
        </Field>
        <Field label="Phone">
          <Input
            name="phone"
            type="tel"
            pattern={phonePattern}
            title="Use international format, for example +212612345678"
            defaultValue={profile.phone || ""}
          />
        </Field>
      </div>
      <h2 className="mt-6 mb-3 text-subsection font-bold">Security</h2>
      <Field label="New password (optional)">
        <PasswordInput
          name="password"
          onChange={(event) => setChangingPassword(!!event.target.value)}
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
        />
      </Field>
      {changingPassword && (
        <Field label="Current password">
          <PasswordInput
            name="currentPassword"
            autoComplete="current-password"
            maxLength={72}
            required
          />
        </Field>
      )}
      <div className="mt-5 flex justify-end">
        <Button busy={busy} disabled={disabled}>
          Save
        </Button>
      </div>
    </form>
  );
}
