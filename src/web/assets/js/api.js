const request = async (path, options = {}) => {
  const response = await fetch(`/api${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });
  let body = null;
  try {
    body = await response.json();
  } catch {
    throw new Error(`接口响应格式错误（HTTP ${response.status}）`);
  }
  if (!response.ok) {
    throw new Error(
      body?.message || body?.error || `请求失败（HTTP ${response.status}）`,
    );
  }
  return body.data;
};

const queryString = (params) => {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  const value = search.toString();
  return value ? `?${value}` : "";
};

export const api = {
  get(path, params) {
    return request(`${path}${queryString(params)}`);
  },
  post(path, body) {
    return request(path, {
      method: "POST",
      body: JSON.stringify(body ?? {}),
    });
  },
};

export const formatNumber = (value, digits = 2) =>
  value === null || value === undefined || Number.isNaN(Number(value))
    ? "-"
    : Number(value).toLocaleString("zh-CN", {
        maximumFractionDigits: digits,
      });

export const formatPercent = (value, digits = 2) =>
  value === null || value === undefined
    ? "-"
    : `${(Number(value) * 100).toFixed(digits)}%`;

export const formatScale = (value) => {
  if (!value) return "-";
  if (value >= 1e8) return `${(value / 1e8).toFixed(2)} 亿`;
  if (value >= 1e4) return `${(value / 1e4).toFixed(2)} 万`;
  return formatNumber(value);
};
