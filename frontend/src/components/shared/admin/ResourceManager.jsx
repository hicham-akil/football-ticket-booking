import { cardStyle, listingStyle } from "../../ui/card.js";
import { useState } from "react";
import { list } from "../../../utils/services.js";
import { useData } from "../../../hooks/useData.js";
import { Status } from "../Status.jsx";
import { useAction } from "../../../hooks/useAction.js";
import { Pagination } from "../../ui/pagination.jsx";
import { ActionError } from "../ActionError.jsx";
import {
  resourcesPath,
  saveResource,
  deleteResource,
} from "../../../utils/services/adminService.js";
import { Button } from "../../ui/button.jsx";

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
  const s = useData(resourcesPath(resource, parentId, page));
  const a = useAction();
  const [notice, setNotice] = useState("");
  async function submit(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    for (const [k, , type] of fields[resource]) {
      if (type === "number") d[k] = Number(d[k]);
      if (k === "password" && !d[k]) delete d[k];
      if (d[k] === "") delete d[k];
    }
    const id = editing?.id;
    a.run(async () => {
      await saveResource(resource, parentId, id, d);
      setEditing(null);
      setNotice("Changes saved.");
      s.refresh();
    });
  }
  return (
    <section className={cardStyle}>
      <Status state={s} />
      <ActionError action={a} />
      {notice && <p role="status">{notice}</p>}
      {list(s.data).map((v) => (
        <article className={listingStyle} key={v.id}>
          <span>
            #{v.id} · {v.name || [v.firstName, v.lastName].join(" ")}{" "}
            {v.email ? " · " + v.email : ""} {v.role ? " · " + v.role : ""}
          </span>
          <Button disabled={a.busy} onClick={() => setEditing(v)}>
            Edit
          </Button>
          <Button
            secondary
            disabled={a.busy}
            onClick={() => {
              if (confirm("Delete this item?"))
                a.run(async () => {
                  await deleteResource(resource, v.id);
                  s.refresh();
                });
            }}
          >
            Delete
          </Button>
        </article>
      ))}
      <Pagination data={s.data} page={page} setPage={setPage} />
      <form key={editing?.id || "create"} onSubmit={submit}>
        <h3>{editing ? "Edit" : "Create"}</h3>
        {fields[resource].map(
          ([name, label, type = "text", required = true, max]) => (
            <label key={name}>
              {label}
              {Array.isArray(type) ? (
                <select name={name} defaultValue={editing?.[name] || type[0]}>
                  {type.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              ) : (
                <input
                  name={name}
                  type={type}
                  required={required && !(editing && name === "password")}
                  defaultValue={
                    name === "password" ? "" : (editing?.[name] ?? "")
                  }
                  min={type === "number" ? 1 : undefined}
                  step={type === "number" ? 1 : undefined}
                  minLength={name === "password" ? 8 : undefined}
                  maxLength={name === "password" ? 72 : max}
                />
              )}
            </label>
          ),
        )}
        <Button disabled={a.busy}>Save</Button>
        {editing && (
          <Button type="button" secondary onClick={() => setEditing(null)}>
            New item
          </Button>
        )}
      </form>
    </section>
  );
}
