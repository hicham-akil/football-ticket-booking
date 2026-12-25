import { api, publicApi, unwrap } from "./axios.js";

export const get = async (p, c) => unwrap(await api.get(p, c));

export const getPublic = async (p, c) => unwrap(await publicApi.get(p, c));

export const post = async (p, d, config) => unwrap(await api.post(p, d, config));

export const patch = async (p, d) => unwrap(await api.patch(p, d));

export const put = async (p, d) => unwrap(await api.put(p, d));

export const del = async (p) => unwrap(await api.delete(p));

export const list = (d) => (Array.isArray(d) ? d : (d?.content ?? []));

export async function seatPages(path, { zoneId, page, pages, signal }) {
  const requests = [...new Set([page, ...pages])];
  const results = await Promise.all(
    requests.map((index) =>
      getPublic(path, { params: { zoneId, page: index, size: 100 }, signal }),
    ),
  );
  return { ...results[0], content: list(results[0]), rows: results.flatMap(list) };
}

export async function allPages(path, { params = {}, signal, publicOnly = false } = {}) {
  const rows = [];
  let page = 0;

  do {
    const d = await (publicOnly ? getPublic : get)(path, {
      params: { ...params, page, size: 100 },
      signal,
    });
    rows.push(...list(d));
    if (d?.last !== false && page + 1 >= (d?.totalPages ?? 1)) return rows;
    page++;
  } while (page < 1000);
  throw new Error("Too many results. Narrow your search.");
}

export function errorText(e) {
  const r = e?.response;
  if (e?.code === "ERR_NETWORK" || e?.message === "Network Error")
    return "Could not reach FootPass. Check your connection.";
  if (e?.code === "ECONNABORTED" || e?.code === "ETIMEDOUT" || r?.status === 408)
    return "The request timed out. Check the latest status before trying again.";
  if (r?.status === 503) return "Service temporarily unavailable.";
  if (r?.status >= 500) return "FootPass could not complete the request.";
  if (r?.status === 429)
    return (
      "Too many attempts. Try again in " +
      (r.headers?.["retry-after"] || "60") +
      " seconds."
    );

  const fields = r?.data?.fieldErrors;
  return [
    (typeof r?.data?.message === "string" && r.data.message) ||
      {
        401: "Invalid credentials or expired session.",
        403: "Access denied.",
        404: "Resource not found.",
        409: "The request conflicts with the current data. Refresh and try again.",
      }[r?.status] ||
      (!r && e?.message) ||
      "The request could not be confirmed.",
    fields && Object.values(fields).join(" · "),
  ]
    .filter(Boolean)
    .join(" — ");
}
