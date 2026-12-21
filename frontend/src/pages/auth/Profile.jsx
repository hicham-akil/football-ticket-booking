import { narrowCardStyle } from "../../components/ui/card.js";
import { currentSession, saveSession, sessionGeneration } from "../../api/axios.js";
import React, { useState } from "react";
import { useData } from "../../hooks/useData.js";
import { Status } from "../../components/shared/Status.jsx";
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
      <Status state={s} />
      {s.data && (
        <ProfileForm
          profile={s.data}
          busy={a.busy}
          onSave={(data) =>
            a.run(async () => {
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
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
