// Release mode (H1): the itch build. The build (H5) sets RELEASE to true in its copy of this file;
// the repo and local play stay in dev mode (false). In release mode there is no debug panel or debug
// key, URL test options (?live, ?level=, ?debug, ?debugResources) are ignored, the dev-only start-up
// checks (each level's layout, quota and overlap checks) are skipped, the error screen shows a short
// stack, and the console keeps only warnings and errors. Every new debug feature must check it.
// Imports nothing, so anything can use it.

export const RELEASE = false;

// A URL test option: its value (or null), never in release mode.
export function devParam(name) {
  return RELEASE ? null : new URLSearchParams(location.search).get(name);
}

// Whether a URL test option is present, never in release mode.
export function hasDevParam(name) {
  return !RELEASE && new URLSearchParams(location.search).has(name);
}
