const parseLocation = () => {
  const path = window.location.pathname;
  const parts = path.split("/").filter(Boolean);
  if (parts[0] === "etf" && parts[1]) {
    return { name: "etf-detail", params: { code: decodeURIComponent(parts[1]) } };
  }
  if (parts[0] === "research" && parts[1]) {
    return { name: "research-detail", params: { id: parts[1] } };
  }
  if (parts[0] === "research") {
    return { name: "research-list", params: {} };
  }
  if (parts[0] === "experiments" && parts[1]) {
    return { name: "experiment-detail", params: { id: parts[1] } };
  }
  if (parts[0] === "experiments") {
    return { name: "experiment-list", params: {} };
  }
  return { name: "monitor", params: {} };
};

export const navigate = (path) => {
  if (window.location.pathname === path) return;
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
};

export const currentRoute = () => parseLocation();
