import { Select } from "../../../shared/ui/select.jsx";
import { Field } from "../../../shared/ui/controls.jsx";
import { Card } from "../../../shared/ui/card.jsx";
import { useState } from "react";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { Status } from "../../../shared/ui/Status.jsx";
import { stadiumsPath } from "../api/adminService.js";
import { ResourceManager } from "./ResourceManager.jsx";

export function Zones() {
  const stadiums = useData(stadiumsPath, { all: true });
  const [id, setId] = useState("");

  return (
    <div className="grid gap-5">
      <Card>
        <Status
          state={stadiums}
          layout="compact"
          subject="stadiums"
          empty="Add a stadium before managing zones."
        />
        <Field label="Stadium" className="max-w-sm">
          <Select
            disabled={!list(stadiums.data).length}
            value={id}
            onValueChange={setId}
            options={[
              { value: "", label: "Select" },
              ...list(stadiums.data).map((stadium) => ({
                value: String(stadium.id),
                label: [stadium.name, stadium.city].filter(Boolean).join(" · "),
              })),
            ]}
          />
        </Field>
      </Card>
      {id && <ResourceManager key={id} resource="zones" parentId={id} />}
    </div>
  );
}
