export const phonePattern = "[+][1-9][0-9]{1,14}";

export function fieldLimit(resource, name) {
  if (name === "password") return 72;
  if (name === "email") return 120;
  if (name === "name") return { stadiums: 100, competitions: 80, zones: 40 }[resource];
  if (["firstName", "lastName", "city", "country"].includes(name)) return 60;
}

export function resourceValues(form, resource, editing) {
  const values = Object.fromEntries(form);
  for (const [key, value] of Object.entries(values)) {
    // An omitted phone keeps the previous number. An empty string clears it.
    if (value === "" && !(resource === "users" && editing && key === "phone"))
      delete values[key];
    else if (key === "rowCount" || key === "seatsPerRow") values[key] = Number(value);
  }
  return values;
}
