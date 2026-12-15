import { spawn } from "node:child_process";

const isWindows = process.platform === "win32";
const npmCmd = isWindows ? "npm.cmd" : "npm";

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

const serverProc = launch("backend", "server:dev");
const clientProc = launch("frontend", "dev");

function shutdown() {
  serverProc.kill();
  clientProc.kill();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
