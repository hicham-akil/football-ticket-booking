import { narrowCardStyle } from "../../components/ui/card.js";
import { currentSession, saveSession, sessionGeneration } from "../../api/axios.js";
import React, { useState } from "react";
import { useData } from "../../hooks/useData.js";
import { Feedback, Status } from "../../components/shared/Status.jsx";
import { useAction } from "../../hooks/useAction.js";
import { ActionError } from "../../components/shared/ActionError.jsx";
import {
  profilePath,
  updateProfile,
} from "../../utils/services/userService.js";
import { ProfileForm } from "../../components/shared/ProfileForm.jsx";

export function Profile() {
  const s = useData(profilePath),
    a = useAction(),
    [notice, setNotice] = useState("");
  return (
    <section className={narrowCardStyle}>
      <h1>My profile</h1>
      <Status state={s} subject="your profile" showStale />
      {(s.data || s.stale) && (
        <ProfileForm
          profile={s.data ?? s.stale}
          busy={a.busy}
          disabled={!s.data}
          onChange={() => setNotice("")}
          onSave={(data) =>
            a.run(async () => {
              setNotice("");
              const start = sessionGeneration();
              const updated = await updateProfile(data);
              if (start !== sessionGeneration()) return;
              if (!updated?.id || updated.id !== currentSession()?.id)
                throw new Error("Profile update could not be verified.");
              saveSession({ ...currentSession(), ...updated }, true);
              setNotice("Profile updated.");
              s.refresh();
            })
          }
        />
      )}
      <ActionError action={a} />
      {a.busy && <Feedback>Saving profile…</Feedback>}
      <Feedback tone="success">{notice}</Feedback>
    </section>
  );
}
