import { spawn } from "node:child_process";
import net from "node:net";

const isWindows = process.platform === "win32";
const npmCmd = isWindows ? "npm.cmd" : "npm";

function isPortListening(port) {
  return new Promise((resolve) => {
    const tester = net.createConnection({ port, host: "localhost" });
    tester.once("connect", () => {
      tester.end();
      resolve(true);
    });
    tester.once("error", () => {
      resolve(false);
    });
  });
}

function launch(name, script) {
  const child = spawn(npmCmd, ["run", script], {
    stdio: "inherit",
    shell: isWindows,
  });

  child.on("exit", (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] salió con código ${code}`);
    }
  });

  return child;
}

const children = [];

const backendListening = await isPortListening(3001);
if (backendListening) {
  console.log("[backend] Servidor RelicPocket ya activo en http://localhost:3001");
} else {
  children.push(launch("backend", "server:dev"));
}

const frontendListening = await isPortListening(5173);
if (frontendListening) {
  console.log("[frontend] Vite ya activo en http://localhost:5173");
} else {
  children.push(launch("frontend", "dev:client"));
}

function shutdown() {
  for (const proc of children) {
    proc.kill();
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
