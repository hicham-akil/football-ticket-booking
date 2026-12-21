import { NativeSelect } from "../../../shared/ui/controls.jsx";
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
    <>
      <Status
        state={stadiums}
        layout="compact"
        subject="stadiums"
        empty="Add a stadium before managing zones."
      />
      <label>
        Stadium
        <NativeSelect
          disabled={!list(stadiums.data).length}
          value={id}
          onChange={(e) => setId(e.target.value)}
        >
          <option value="">Select</option>
          {list(stadiums.data).map((stadium) => (
            <option key={stadium.id} value={stadium.id}>
              {stadium.name} · {stadium.city}
            </option>
          ))}
        </NativeSelect>
      </label>
      {id && <ResourceManager key={id} resource="zones" parentId={id} />}
    </>
  );
}
