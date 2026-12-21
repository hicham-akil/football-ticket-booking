import { Button } from "../ui/button.jsx";

export function ProfileForm({ profile, busy, onSave }) {
  return (
    <form
      key={profile.updatedAt}
      onSubmit={(e) => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(e.currentTarget));
        if (!d.password) delete d.password;
        onSave(d);
      }}
    >
      <label>
        First name
        <input name="firstName" defaultValue={profile.firstName} required />
      </label>
      <label>
        Last name
        <input name="lastName" defaultValue={profile.lastName} required />
      </label>
      <label>
        Email
        <input value={profile.email} readOnly />
      </label>
      <label>
        Phone
        <input name="phone" type="tel" defaultValue={profile.phone || ""} />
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
      <Button disabled={busy}>Save</Button>
    </form>
  );
}
