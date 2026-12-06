// A healthy container must be able to serve database-backed requests.
export const createHealthHandler = (isDatabaseReady) => (_req, res) => {
  res.set("Cache-Control", "no-store");
  if (!isDatabaseReady()) {
    return res.status(503).json({ status: "NOT_READY", message: "Database is not ready" });
  }
  return res.status(200).json({ status: "OK", message: "Server is running" });
};
