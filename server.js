"use strict";

// Native development supervisor. Children run directly with Node, without npm shells.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const net = require("node:net");
const http = require("node:http");
const root = __dirname;
const lockPath = path.join(root, ".warebet-dev.lock");
const children = [];
let stopping = false;
let ownsLock = false;

function acquireLock() {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = fs.openSync(lockPath, "wx");
      fs.writeFileSync(fd, String(process.pid));
      fs.closeSync(fd);
      ownsLock = true;
      return;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const pid = Number(fs.readFileSync(lockPath, "utf8"));
      let alive = Number.isInteger(pid) && pid > 0;
      if (alive) {
        try {
          process.kill(pid, 0);
        } catch (check) {
          if (check.code === "ESRCH") alive = false;
        }
      }
      if (alive)
        throw new Error(
          "WAREBET ya tiene un lanzador activo. Detenlo antes de iniciar otro.",
        );
      fs.unlinkSync(lockPath);
    }
  }
  throw new Error("No se pudo adquirir el bloqueo de desarrollo.");
}

function available(port) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", () =>
      reject(
        new Error(
          `El puerto ${port} esta ocupado; no se iniciaran procesos duplicados.`,
        ),
      ),
    );
    // Match Express' dual-stack listener; an IPv4-only probe misses IPv6 bindings on Windows.
    probe.listen(port, () => probe.close(resolve));
  });
}

function launch(name, file, cwd, extraEnv = {}, args = []) {
  const child = spawn(process.execPath, [file, ...args], {
    cwd,
    env: { ...process.env, ...extraEnv },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  children.push(child);
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", (data) => process.stdout.write(`[${name}] ${data}`));
  }
  child.once("error", (error) => {
    console.error(`[${name}] No se pudo iniciar: ${error.code || "error"}`);
    shutdown(1);
  });
  child.once("exit", (code, signal) => {
    if (!stopping) {
      console.error(`[${name}] termino inesperadamente (${signal || code}).`);
      shutdown(1);
    }
  });
}

function request(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.setTimeout(1500, () => req.destroy(new Error("timeout")));
    req.once("error", reject);
  });
}

async function ready(url, label) {
  const until = Date.now() + 30000;
  while (!stopping && Date.now() < until) {
    try {
      const status = await request(url);
      if (status === 200 || (label === "Backend" && status === 503)) {
        if (status === 503)
          console.warn(
            "Backend responde, pero PostgreSQL no esta disponible. Revisa la configuracion local de Neon.",
          );
        return;
      }
    } catch {
      /* Retry while the child initializes. */
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`${label} no estuvo disponible durante el inicio.`);
}

async function terminate(child) {
  if (!child.pid || child.exitCode !== null) return;
  if (process.platform === "win32") {
    // Node on Windows cannot deliver POSIX signals; terminate only this owned process tree.
    await new Promise((resolve) => {
      const killer = spawn(
        "taskkill",
        ["/PID", String(child.pid), "/T", "/F"],
        { stdio: "ignore", windowsHide: true },
      );
      killer.once("error", () => {
        child.kill();
        resolve();
      });
      killer.once("exit", resolve);
    });
  } else {
    child.kill("SIGTERM");
    await Promise.race([
      new Promise((resolve) => child.once("exit", resolve)),
      new Promise((resolve) =>
        setTimeout(() => {
          if (child.exitCode === null) child.kill("SIGKILL");
          resolve();
        }, 4000),
      ),
    ]);
  }
}

async function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  await Promise.all(children.map(terminate));
  if (ownsLock) {
    try {
      if (fs.readFileSync(lockPath, "utf8") === String(process.pid))
        fs.unlinkSync(lockPath);
    } catch {
      /* Already removed. */
    }
  }
  process.exit(code);
}

process.once("SIGINT", () => shutdown(0));
process.once("SIGTERM", () => shutdown(0));

async function main() {
  acquireLock();
  const backend = path.join(root, "backend");
  const frontend = path.join(root, "frontend");
  require.resolve("express", { paths: [backend] });
  const vite = require.resolve("vite/package.json", { paths: [frontend] });
  await Promise.all([available(3000), available(5173)]);
  launch("backend", path.join(backend, "src/server.js"), backend, {
    PORT: "3000",
  });
  launch(
    "frontend",
    path.join(path.dirname(vite), "bin/vite.js"),
    frontend,
    {},
    ["--host", "127.0.0.1", "--port", "5173", "--strictPort"],
  );
  await Promise.all([
    ready("http://127.0.0.1:3000/api/health", "Backend"),
    ready("http://127.0.0.1:5173", "Frontend"),
  ]);
  if (!stopping)
    console.log(
      "\nWAREBET listo\nFrontend: http://localhost:5173\nBackend: http://localhost:3000\nCtrl+C para cerrar ambos servicios.\n",
    );
}

main().catch((error) => {
  if (stopping) return;
  console.error(
    error.code === "MODULE_NOT_FOUND"
      ? "Faltan dependencias. Ejecuta npm ci en backend y frontend."
      : error.message,
  );
  shutdown(1);
});
