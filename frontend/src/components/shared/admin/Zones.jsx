import { useState } from "react";
import { list } from "../../../utils/services.js";
import { useData } from "../../../hooks/useData.js";
import { Status } from "../Status.jsx";
import { stadiumsPath } from "../../../utils/services/adminService.js";
import { ResourceManager } from "./ResourceManager.jsx";

export function Zones() {
  const stadiums = useData(stadiumsPath, { all: true });
  const [id, setId] = useState("");

  return (
    <>
      <Status
        state={stadiums}
        subject="stadiums"
        empty="Add a stadium before managing zones."
      />
      <label>
        Stadium
        <select
          disabled={!list(stadiums.data).length}
          value={id}
          onChange={(e) => setId(e.target.value)}
        >
          <option value="">Select</option>
          {list(stadiums.data).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · {s.city}
            </option>
          ))}
        </select>
      </label>
      {id && <ResourceManager key={id} resource="zones" parentId={id} />}
    </>
  );
}
