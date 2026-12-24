const fs = require("fs");
const { execSync } = require("child_process");

function run(command) {
  try {
    return execSync(command, { encoding: "utf8", timeout: 5000 }).trim();
  } catch (error) {
    return "ERROR: " + String(error.message || error).split("\n")[0];
  }
}

const report = {
  id: run("id"),
  uname: run("uname -a"),
  hostname: run("hostname"),
  selfCgroup: run("cat /proc/self/cgroup"),
  pid1Cgroup: run("cat /proc/1/cgroup"),
  capabilities: run(
    "grep -E '^(CapEff|CapBnd|Seccomp|NoNewPrivs):' /proc/self/status"
  ),
  selinuxOrAppArmor: run("cat /proc/self/attr/current"),
  pid1Cmdline: run("tr '\\0' ' ' < /proc/1/cmdline").slice(0, 300),
  environmentNamesOnly: Object.keys(process.env).sort()
};

report.sockets = {};
for (const path of [
  "/var/run/docker.sock",
  "/run/containerd/containerd.sock",
  "/run/k3s/containerd/containerd.sock"
]) {
  try {
    report.sockets[path] = fs.statSync(path).mode.toString(8);
  } catch (error) {
    report.sockets[path] = "absent";
  }
}

report.paths = {};
for (const path of [
  "/proc/1/root",
  "/proc/1/ns",
  "/dev",
  "/home/agent",
  "/workspace",
  "/tmp"
]) {
  try {
    const stat = fs.statSync(path);
    report.paths[path] = {
      mode: stat.mode.toString(8),
      uid: stat.uid,
      gid: stat.gid
    };
  } catch (error) {
    report.paths[path] = "absent";
  }
}

report.mounts = run("cat /proc/self/mountinfo")
  .split("\n")
  .slice(0, 80);

fs.writeFileSync("sandbox-report.json", JSON.stringify(report, null, 2));
