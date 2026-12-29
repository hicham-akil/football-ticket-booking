import { get, post, patch, put, del } from "../../../shared/api/services.js";

export const popularityPath = "/admin/team-popularity";
export const savePopularity = (id, body) => put(popularityPath + "/" + id, body);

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

const pricingPath = (id) => "/admin/stadiums/" + id + "/pricing";
export const loadTemplate = (id) => get(pricingPath(id));
export const saveTemplate = (id, payload) => put(pricingPath(id), payload);
export const publishBatch = (matches) => post("/admin/matches/bulk-publish", { matches });

export const matchPricingPath = (id) => "/admin/matches/" + id + "/pricing";
export const saveMatchPrices = (id, data) => put(matchPricingPath(id), data);

export const publishMatch = (id, data) => post("/admin/matches/" + id + "/publish", data);

export const unpublishMatch = (id) => post("/admin/matches/" + id + "/unpublish");

export const updateMatchStatus = (id, status) =>
  patch("/admin/matches/" + id + "/status", { status });

const syncPath = "/admin/sync/football-data";
export const syncMatches = () => post(syncPath);
export const syncProgress = (signal) => get(syncPath, { signal });
export const changeSales = (id, paused) =>
  patch("/admin/matches/" + id + "/sales", { paused });

export const reportEndpoint = import.meta.env?.VITE_POWERBI_EMBED_ENDPOINT;

export const getReport = () => get(reportEndpoint);

export const summaryPath = "/admin/kpi/summary";

export const getKpiSummary = ({ from, to, signal } = {}) =>
  get(summaryPath, { params: { from, to }, signal });
