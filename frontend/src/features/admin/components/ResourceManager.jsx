import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Field, Input } from "../../../shared/ui/controls.jsx";
import { Select } from "../../../shared/ui/select.jsx";
import { Badge } from "../../../shared/ui/badge.jsx";
import { Modal, ConfirmModal } from "../../../shared/ui/modal.jsx";
import { CountryFlag } from "../../../shared/ui/CountryFlag.jsx";
import { enumLabel } from "../../../shared/lib/formatters.js";
import {
  fieldLimit,
  phonePattern,
  resourceValues,
} from "../../../shared/lib/formFields.js";
import { Card } from "../../../shared/ui/card.jsx";
import { useState } from "react";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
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

const STADIUM_COUNTRIES = ["England", "Spain", "Germany", "Italy", "France"];
const PAGE_SIZE = 10;

export function ResourceManager({ resource, parentId }) {
  const inlineForm = resource === "stadiums" || resource === "competitions";
  const isUsers = resource === "users";
  const isStadiums = resource === "stadiums";
  const [page, setPage] = useState(0),
    [editing, setEditing] = useState(null),
    [deleting, setDeleting] = useState(null),
    [modalOpen, setModalOpen] = useState(false),
    [search, setSearch] = useState(""),
    [countryFilter, setCountryFilter] = useState(""),
    [roleFilter, setRoleFilter] = useState("");
  const filtering = Boolean(
    search.trim() || (isStadiums && countryFilter) || (isUsers && roleFilter),
  );
  const resourcesState = useData(
    resourcesPath(resource, parentId, filtering ? 0 : page),
    filtering ? { all: true } : undefined,
  );
  const action = useAction();
  const flash = useFlash();
  const [notice, setNotice] = useState("");
  const current =
    editing && list(resourcesState.data).find((record) => record.id === editing.id);
  const changed =
    editing &&
    resourcesState.data &&
    (!current || fields[resource].some(([key]) => current[key] !== editing[key]));
  const [version, setVersion] = useState(0);

  const filteredItems = list(resourcesState.data ?? resourcesState.stale).filter((v) => {
    if (isUsers && roleFilter && v.role !== roleFilter) return false;
    if (
      isStadiums &&
      countryFilter &&
      v.country?.toLowerCase() !== countryFilter.toLowerCase()
    )
      return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [v.name, v.city, v.country, v.code, v.firstName, v.lastName, v.email, v.phone]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(q));
  });
  const totalPages = filtering
    ? Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE))
    : (resourcesState.data?.totalPages ?? 1);
  const safePage = filtering ? Math.min(page, totalPages - 1) : page;
  const items = filtering
    ? filteredItems.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE)
    : filteredItems;
  const paginationData = filtering
    ? resourcesState.data
      ? { totalPages, last: safePage >= totalPages - 1 }
      : undefined
    : resourcesState.data;

  function openCreate() {
    setEditing(null);
    setVersion((n) => n + 1);
    setNotice("");
    action.setError("");
    setModalOpen(true);
  }
  function edit(value) {
    setEditing(value);
    setVersion((n) => n + 1);
    setNotice("");
    action.setError("");
    if (!inlineForm) setModalOpen(!!value);
  }
  function closeModal() {
    setModalOpen(false);
    setEditing(null);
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
      setModalOpen(false);
      setVersion((n) => n + 1);
      setNotice("Changes saved.");
      flash.success(id ? "Record updated." : "Record created.");
      resourcesState.refresh();
    });
  }

  const formContent = (
    <>
      {changed && (
        <p role="alert" className="mb-3 text-meta text-danger">
          This record changed. Select Edit again to load its current values.
        </p>
      )}
      <form
        className="grid gap-3.5"
        key={(editing?.id ?? "create") + "-" + version}
        onSubmit={submit}
        onChange={() => setNotice("")}
      >
        {inlineForm && (
          <h3 className="m-0 text-subsection font-bold">{editing ? "Edit" : "Create"}</h3>
        )}
        {fields[resource].map(([name, label, type = "text", required = true, max]) => (
          <Field key={name} label={label}>
            {Array.isArray(type) ? (
              <Select
                name={name}
                defaultValue={editing?.[name] || type[0]}
                options={type.map((v) => ({ value: v, label: enumLabel(v) }))}
              />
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
          </Field>
        ))}
        <div className="flex flex-wrap gap-2 pt-1">
          <Button disabled={action.busy || !resourcesState.data || !!changed}>
            Save
          </Button>
          {editing && inlineForm && (
            <Button
              type="button"
              variant="outline"
              disabled={action.busy}
              onClick={() => edit(null)}
            >
              New item
            </Button>
          )}
          {!inlineForm && (
            <Button
              type="button"
              variant="outline"
              disabled={action.busy}
              onClick={closeModal}
            >
              Cancel
            </Button>
          )}
        </div>
      </form>
    </>
  );

  function renderActions(v) {
    return (
      <div className="flex shrink-0 items-center justify-end gap-1.5">
        <Button
          size="icon"
          aria-label="Edit"
          title="Edit"
          disabled={action.busy || !resourcesState.data}
          onClick={() => edit(v)}
        >
          <Pencil aria-hidden="true" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Delete"
          title="Delete"
          disabled={action.busy || !resourcesState.data}
          onClick={() => setDeleting(v)}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    );
  }

  return (
    <div
      className={
        inlineForm
          ? "grid items-start gap-5 min-[801px]:grid-cols-[minmax(0,1fr)_320px]"
          : "grid gap-5"
      }
    >
      <Card as="section" className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-end gap-3">
            <Field label="Search" className="min-w-48 max-w-xs flex-1">
              <div className="relative">
                <Search
                  size={15}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  value={search}
                  placeholder={isUsers ? "Name or email…" : "Filter list…"}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(0);
                  }}
                  className="pl-9"
                />
              </div>
            </Field>
            {isStadiums && (
              <Field label="Country" className="w-44">
                <Select
                  value={countryFilter}
                  onValueChange={(next) => {
                    setCountryFilter(next);
                    setPage(0);
                  }}
                  options={[
                    { value: "", label: "All" },
                    ...STADIUM_COUNTRIES.map((country) => ({
                      value: country,
                      label: country,
                    })),
                  ]}
                />
              </Field>
            )}
            {isUsers && (
              <Field label="Role" className="w-44">
                <Select
                  value={roleFilter}
                  onValueChange={(next) => {
                    setRoleFilter(next);
                    setPage(0);
                  }}
                  options={[
                    { value: "", label: "All" },
                    { value: "SUPPORTER", label: "Supporter" },
                    { value: "MANAGEMENT", label: "Management" },
                    { value: "ADMIN", label: "Admin" },
                  ]}
                />
              </Field>
            )}
          </div>
          {!inlineForm && (
            <Button onClick={openCreate}>
              <Plus aria-hidden="true" />
              New item
            </Button>
          )}
        </div>

        <Status
          state={resourcesState}
          subject={resource}
          showStale
          empty="No records on this page."
        />
        <ActionError action={action} />
        <Feedback tone="success">{notice}</Feedback>

        {items.length === 0 &&
        list(resourcesState.data ?? resourcesState.stale).length > 0 ? (
          <p role="status" className="py-6 text-center text-meta text-muted-foreground">
            No matching records on this page.
          </p>
        ) : isUsers && items.length > 0 ? (
          <div className="overflow-x-auto rounded-panel border border-divider">
            <table className="w-full border-collapse text-left text-meta">
              <thead className="border-b border-divider bg-soft/60 text-legend font-semibold text-ink-soft">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider bg-canvas">
                {items.map((v) => (
                  <tr key={v.id} className="hover:bg-soft/40">
                    <td className="px-4 py-3 font-semibold text-ink">
                      {[v.firstName, v.lastName].filter(Boolean).join(" ")}
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{v.email}</td>
                    <td className="px-4 py-3 text-muted-foreground tabular-nums">
                      {v.phone || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge>{enumLabel(v.role)}</Badge>
                    </td>
                    <td className="px-4 py-3">{renderActions(v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {items.map((v) => {
              const title = v.name || [v.firstName, v.lastName].filter(Boolean).join(" ");
              const subtitle =
                [v.city, v.country].filter(Boolean).join(" · ") ||
                (v.totalSeats != null ? `${v.totalSeats} seats` : "");
              return (
                <article
                  className="flex items-center justify-between gap-3 rounded-panel border border-divider bg-canvas p-4"
                  key={v.id}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {v.flagKey && <CountryFlag flagKey={v.flagKey} className="h-4 w-6" />}
                    <div className="grid min-w-0 gap-0.5">
                      <strong className="truncate text-control font-semibold">
                        {title}
                      </strong>
                      {subtitle && (
                        <span className="truncate text-legend text-muted-foreground">
                          {subtitle}
                        </span>
                      )}
                    </div>
                  </div>
                  {renderActions(v)}
                </article>
              );
            })}
          </div>
        )}

        <PaginationBar
          data={paginationData}
          page={safePage}
          disabled={action.busy}
          setPage={(next) => {
            edit(null);
            setPage(next);
          }}
        />
      </Card>

      {inlineForm ? (
        <Card as="section" className="min-[801px]:sticky min-[801px]:top-4">
          {formContent}
        </Card>
      ) : (
        <Modal open={modalOpen} onClose={closeModal} title={editing ? "Edit" : "Create"}>
          {formContent}
        </Modal>
      )}
      <ConfirmModal
        open={!!deleting}
        busy={action.busy}
        onClose={() => setDeleting(null)}
        title="Delete record"
        message={`Are you sure you want to delete "${
          deleting?.name ||
          [deleting?.firstName, deleting?.lastName].filter(Boolean).join(" ") ||
          "this item"
        }"? This action cannot be undone.`}
        onConfirm={() => {
          const target = deleting;
          if (!target) return;
          action.run(async () => {
            setNotice("");
            await deleteResource(resource, target.id);
            setDeleting(null);
            setNotice("Record deleted.");
            flash.success("Item deleted.");
            if (editing?.id === target.id) {
              setEditing(null);
              setModalOpen(false);
            }
            resourcesState.refresh();
          });
        }}
      />
    </div>
  );
}
