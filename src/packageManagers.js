export const packageManagers = {
  npm: { install: ["install", "--package-lock", "--workspaces=false"] },
  pnpm: { install: ["install", "--ignore-workspace"] },
  yarn: { install: ["install"] },
  bun: { install: ["install"] },
};

function resolvePackageManager(name) {
  return Object.hasOwn(packageManagers, name) ? name : "npm";
}

export function detectPackageManager(
  userAgent = process.env.npm_config_user_agent,
) {
  const token =
    typeof userAgent === "string" ? userAgent.trim().split(/\s/, 1)[0] : "";
  return resolvePackageManager(token.split("/", 1)[0]);
}

export function nextCommands(
  packageManager,
  { install, language, eslint } = {},
) {
  const manager = resolvePackageManager(packageManager);
  const commands = install
    ? []
    : [[manager, ...packageManagers[manager].install].join(" ")];
  commands.push(`${manager} run dev`);
  if (eslint) commands.push(`${manager} run lint`);
  commands.push(`${manager} run test`);
  if (language === "ts") commands.push(`${manager} run build`);
  commands.push(`${manager} run start`);
  return commands;
}
