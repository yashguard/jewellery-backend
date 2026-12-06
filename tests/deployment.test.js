import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import express from "express";
import cors from "cors";
import { createHealthHandler } from "../helper/healthCheck.js";

const configUrl = new URL("../config/config.js", import.meta.url).href;
function readConfig(variables = {}, dotenvFiles = {}) {
  const cwd = mkdtempSync(path.join(tmpdir(), "jewellery-config-test-"));
  try {
    for (const [name, contents] of Object.entries(dotenvFiles)) {
      writeFileSync(path.join(cwd, name), contents);
    }
    // Do not inherit credentials or read the real project's dotenv files.
    const env = Object.fromEntries(["PATH", "SystemRoot", "TEMP", "TMP", "HOME"]
      .filter(key => process.env[key]).map(key => [key, process.env[key]]));
    const script = 'const {config}=await import(' + JSON.stringify(configUrl) + '); console.log(JSON.stringify({port:config.port,client:config.client_url,origins:config.client_urls,jwtPreserved:config.jwt.secret_key === "existing-test-secret"}));';
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
      cwd, env: { ...env, ...variables }, encoding: "utf8",
    });
    return { ...result, config: result.status === 0 ? JSON.parse(result.stdout.trim().split("\n").at(-1)) : null };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test("production selects .env; preserves the existing JWT and host-supplied values", () => {
  const result = readConfig({ NODE_ENV: "production", PORT: "8123", JWT_SECRET_KEY: "existing-test-secret" }, {
    ".env": "PORT=8000\nCLIENT_URL=https://old.example.com\n",
    ".env.dev": "PORT=9999\nCLIENT_URL=http://localhost:5173\n",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.config.port, 8123);
  assert.equal(result.config.client, "https://old.example.com");
  assert.equal(result.config.jwtPreserved, true);
});

test("local development keeps using .env.dev by default", () => {
  const result = readConfig({}, { ".env.dev": "CLIENT_URL=http://localhost:5173\n" });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.config.client, "http://localhost:5173");
});

test("HTTP and Socket.IO configuration allows both migration origins", () => {
  const result = readConfig({ CLIENT_URL: "https://old.example.com/", ADDITIONAL_CLIENT_URLS: " https://new.example.com/,https://old.example.com " });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.config.origins, ["https://old.example.com", "https://new.example.com"]);
});

test("invalid environment errors name the variable without echoing its value", () => {
  const result = readConfig({ PORT: "private-invalid-value" });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid environment configuration: PORT/);
  assert.equal(result.stderr.includes("private-invalid-value"), false);
});

test("health follows database readiness, avoids caching, and handles CORS preflight", async () => {
  let ready = true;
  const app = express();
  app.use(cors({ origin: ["https://old.example.com", "https://new.example.com"] }));
  app.get("/api/health", createHealthHandler(() => ready));
  const server = await new Promise(resolve => { const server = app.listen(0, "127.0.0.1", () => resolve(server)); });
  try {
    const endpoint = "http://127.0.0.1:" + server.address().port + "/api/health";
    for (const origin of ["https://old.example.com", "https://new.example.com"]) {
      const response = await fetch(endpoint, { headers: { Origin: origin } });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("access-control-allow-origin"), origin);
      assert.equal(response.headers.get("cache-control"), "no-store");
    }
    ready = false;
    assert.equal((await fetch(endpoint)).status, 503);
    ready = true;
    assert.equal((await fetch(endpoint)).status, 200);
    const preflight = await fetch(endpoint, { method: "OPTIONS", headers: { Origin: "https://new.example.com", "Access-Control-Request-Method": "POST" } });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), "https://new.example.com");
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
