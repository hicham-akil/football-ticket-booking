import { Input, NativeSelect } from "../../../shared/ui/controls.jsx";
import { enumLabel } from "../../../shared/lib/formatters.js";
import {
  fieldLimit,
  phonePattern,
  resourceValues,
} from "../../../shared/lib/formFields.js";
import { cardStyle, listingStyle } from "../../../shared/ui/card.jsx";
import { useState } from "react";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { resourcesPath, saveResource, deleteResource } from "../api/adminService.js";
import { Button } from "../../../shared/ui/button.jsx";

const fields = {
  stadiums: [
    ["name", "Name"],
    ["city", "City", null, false],
    ["country", "Country"],
  ],
  competitions: [
    ["code", "Code", "text", true, 10],
    ["name", "Name"],
    ["country", "Country"],
  ],
  users: [
    ["firstName", "First name"],
    ["lastName", "Last name"],
    ["email", "Email", "email"],
    ["phone", "Phone", "tel", false],
    ["password", "Password", "password"],
    ["role", "Role", ["SUPPORTER", "MANAGEMENT", "ADMIN"]],
  ],
  zones: [
    ["name", "Name"],
    ["rowCount", "Number of rows", "number"],
    ["seatsPerRow", "Seats per row", "number"],
  ],
};
export function ResourceManager({ resource, parentId }) {
  const [page, setPage] = useState(0),
    [editing, setEditing] = useState(null);
  const resourcesState = useData(resourcesPath(resource, parentId, page));
  const action = useAction();
  const [notice, setNotice] = useState("");
  const current =
    editing && list(resourcesState.data).find((record) => record.id === editing.id);
  const changed =
    editing &&
    resourcesState.data &&
    (!current || fields[resource].some(([key]) => current[key] !== editing[key]));
  const [version, setVersion] = useState(0);
  function edit(value) {
    setEditing(value);
    setVersion((n) => n + 1);
    setNotice("");
    action.setError("");
  }
  async function submit(e) {
    e.preventDefault();
    setNotice("");
    if (changed || !resourcesState.data) return;
    const id = editing?.id;
    const d = resourceValues(new FormData(e.currentTarget), resource, !!id);
    action.run(async () => {
      await saveResource(resource, parentId, id, d);
      setEditing(null);
      setVersion((n) => n + 1);
      setNotice("Changes saved.");
      resourcesState.refresh();
    });
  }
  return (
    <section className={cardStyle}>
      <Status
        state={resourcesState}
        subject={resource}
        showStale
        empty="No records on this page."
      />
      <ActionError action={action} />
      <Feedback tone="success">{notice}</Feedback>
      {list(resourcesState.data ?? resourcesState.stale).map((v) => (
        <article className={listingStyle} key={v.id}>
          <span>
            #{v.id} · {v.name || [v.firstName, v.lastName].join(" ")}{" "}
            {v.email ? " · " + v.email : ""} {v.role ? " · " + enumLabel(v.role) : ""}
          </span>
          <Button disabled={action.busy || !resourcesState.data} onClick={() => edit(v)}>
            Edit
          </Button>
          <Button
            secondary
            disabled={action.busy || !resourcesState.data}
            onClick={() => {
              if (confirm("Delete this item?"))
                action.run(async () => {
                  setNotice("");
                  await deleteResource(resource, v.id);
                  setNotice("Record deleted.");
                  if (editing?.id === v.id) setEditing(null);
                  resourcesState.refresh();
                });
            }}
          >
            Delete
          </Button>
        </article>
      ))}
      <PaginationBar
        data={resourcesState.data}
        page={page}
        disabled={action.busy}
        setPage={(next) => {
          edit(null);
          setPage(next);
        }}
      />
      {changed && (
        <p role="alert">
          This record changed. Select Edit again to load its current values.
        </p>
      )}
      <form
        key={(editing?.id ?? "create") + "-" + version}
        onSubmit={submit}
        onChange={() => setNotice("")}
      >
        <h3>{editing ? "Edit" : "Create"}</h3>
        {fields[resource].map(([name, label, type = "text", required = true, max]) => (
          <label key={name}>
            {label}
            {Array.isArray(type) ? (
              <NativeSelect name={name} defaultValue={editing?.[name] || type[0]}>
                {type.map((v) => (
                  <option key={v} value={v}>
                    {enumLabel(v)}
                  </option>
                ))}
              </NativeSelect>
            ) : (
              <Input
                name={name}
                type={type}
                required={required && !(editing && name === "password")}
                defaultValue={name === "password" ? "" : (editing?.[name] ?? "")}
                min={type === "number" ? 1 : undefined}
                step={type === "number" ? 1 : undefined}
                minLength={name === "password" ? 8 : undefined}
                maxLength={max ?? fieldLimit(resource, name)}
                pattern={name === "phone" ? phonePattern : undefined}
                title={
                  name === "phone"
                    ? "Use international format, for example +212612345678"
                    : undefined
                }
              />
            )}
          </label>
        ))}
        <Button disabled={action.busy || !resourcesState.data || !!changed}>Save</Button>
        {editing && (
          <Button
            type="button"
            secondary
            disabled={action.busy}
            onClick={() => edit(null)}
          >
            New item
          </Button>
        )}
      </form>
    </section>
  );
}
