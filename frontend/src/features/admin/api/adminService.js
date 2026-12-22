import { get, post, patch, put, del } from "../../../shared/api/services.js";

export const stadiumsPath = "/stadiums";

export const stadiumZonesPath = (id) => stadiumsPath + "/" + id + "/zones";

const resourcePath = (resource, parentId) =>
  resource === "zones" ? stadiumZonesPath(parentId) : "/" + resource;

export function resourcesPath(resource, parentId, page, search = "") {
  const params = new URLSearchParams({ size: 10, page });
  if (search.trim())
    params.set(resource === "matches" ? "search" : "name", search.trim());
  return resourcePath(resource, parentId) + "?" + params;
}

export function saveResource(resource, parentId, id, data) {
  if (!id) return post(resourcePath(resource, parentId), data);

  const path = "/" + resource + "/" + id;
  return resource === "users" ? patch(path, data) : put(path, data);
}

export const deleteResource = (resource, id) => del("/" + resource + "/" + id);

export const assignStadium = (teamId, data) =>
  patch("/teams/" + teamId + "/stadium", data);

export const publishMatch = (id, data) => post("/admin/matches/" + id + "/publish", data);

export const unpublishMatch = (id) => post("/admin/matches/" + id + "/unpublish");

export const updateMatchStatus = (id, status) =>
  patch("/admin/matches/" + id + "/status", { status });

export const syncMatches = () => post("/admin/sync/football-data");

export const reportEndpoint = import.meta.env?.VITE_POWERBI_EMBED_ENDPOINT;

export const getReport = () => get(reportEndpoint);
