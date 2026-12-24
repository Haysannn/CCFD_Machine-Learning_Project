const API_BASE = location.protocol === "file:" ? "http://localhost:8000" : "";
const UNAVAILABLE = "The server may be waking up. Wait a minute, then try again.";

async function request(path, options) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, options);
  } catch {
    throw new Error(UNAVAILABLE);
  }

  if ([502, 503, 504].includes(response.status)) throw new Error(UNAVAILABLE);

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = Array.isArray(body.detail) ? body.detail.map((item) => item.msg).join(", ") : body.detail;
    throw new Error(detail || `Request failed (${response.status})`);
  }
  return body;
}

export const getHealth = () => request("/api/health");
export const getResults = () => request("/api/results");
export const getCurve = () => request("/data/pr_curve.json");
export const getSample = () => request("/api/sample");
export const getSampleRows = () => request("/data/samples.json");

export function predictCsv(file, filename = "transactions.csv") {
  const form = new FormData();
  form.append("file", new Blob([file], { type: "text/csv" }), file.name ?? filename);
  return request("/api/predict", { method: "POST", body: form });
}
