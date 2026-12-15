export const presets = Object.freeze({
  minimal: Object.freeze({ api: false, docker: false, ci: false }),
  api: Object.freeze({ api: true, docker: false, ci: false }),
  full: Object.freeze({ api: true, docker: true, ci: true }),
});

export function resolveFeatures({ template = "minimal", docker, ci } = {}) {
  if (!Object.hasOwn(presets, template)) {
    throw new Error(`--template must be ${Object.keys(presets).join(", ")}.`);
  }
  const preset = presets[template];
  return {
    api: preset.api,
    docker: docker ?? preset.docker,
    ci: ci ?? preset.ci,
  };
}
