import { narrowCardStyle } from "../../../shared/ui/card.jsx";
import {
  currentSession,
  saveSession,
  sessionGeneration,
} from "../../../shared/api/axios.js";
import { useState } from "react";
import { useData } from "../../../shared/hooks/useData.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { profilePath, updateProfile } from "../api/userService.js";
import { ProfileForm } from "../components/ProfileForm.jsx";

export function Profile() {
  const profileState = useData(profilePath),
    action = useAction(),
    [notice, setNotice] = useState("");
  return (
    <section className={narrowCardStyle}>
      <h1>My profile</h1>
      <Status state={profileState} layout="detail" subject="your profile" showStale />
      {(profileState.data || profileState.stale) && (
        <ProfileForm
          profile={profileState.data ?? profileState.stale}
          busy={action.busy}
          disabled={!profileState.data}
          onChange={() => setNotice("")}
          onSave={(data) =>
            action.run(async () => {
              setNotice("");
              const start = sessionGeneration();
              const updated = await updateProfile(data);
              if (start !== sessionGeneration()) return;
              if (!updated?.id || updated.id !== currentSession()?.id)
                throw new Error("Profile update could not be verified.");
              saveSession({ ...currentSession(), ...updated }, true);
              setNotice("Profile updated.");
              profileState.refresh();
            })
          }
        />
      )}
      <ActionError action={action} />
      {action.busy && <Feedback>Saving profile…</Feedback>}
      <Feedback tone="success">{notice}</Feedback>
    </section>
  );
}
