import { spawnSync } from "node:child_process";

const generatedPaths = [
  "api/openapi.yaml",
  "frontend/api-sdk",
  "internal/api/gen.go",
];

function runGit(args) {
  return spawnSync("git", args, { encoding: "utf8" });
}

const diff = runGit(["diff", "--exit-code", "--", ...generatedPaths]);
if (diff.status !== 0) {
  if (diff.stdout) process.stderr.write(diff.stdout);
  if (diff.stderr) process.stderr.write(diff.stderr);
  console.error(
    "Generated contract artifacts are out of date. Run `mise run contract:generate` and commit the result.",
  );
  process.exit(1);
}

const untracked = runGit([
  "ls-files",
  "--others",
  "--exclude-standard",
  "--",
  ...generatedPaths,
]);
if (untracked.status !== 0) {
  if (untracked.stderr) process.stderr.write(untracked.stderr);
  process.exit(1);
}
if (untracked.stdout.trim() !== "") {
  console.error(
    `Untracked generated contract artifacts found:\n${untracked.stdout.trim()}\nRun \`mise run contract:generate\` and commit the result.`,
  );
  process.exit(1);
}
