import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import vm from "node:vm";

const script = new URL("./prepare-site.mjs", import.meta.url);

async function fixture(fn) {
  const cwd = await mkdtemp(join(tmpdir(), "night-shift-test-"));
  try {
    await mkdir(join(cwd, "scripts"));
    await mkdir(join(cwd, "dist", "assets"), { recursive: true });
    await cp(script, join(cwd, "scripts", "prepare-site.mjs"));
    await writeFile(join(cwd, "dist", "index.html"), "<title>Night Shift</title>");
    await writeFile(join(cwd, "dist", "config.js"), "// Original source configuration");
    await writeFile(join(cwd, "dist", ".env"), "LOCAL_SECRET=not-for-export");
    await writeFile(join(cwd, "dist", "assets", "mark.svg"), "<svg></svg>");
    await writeFile(join(cwd, "dist", "assets", ".env.local"), "NESTED_SECRET=not-for-export");

    const run = (value, portraitEnv = {}) => {
      const env = { ...process.env };
      for (const key of Object.keys(env)) {
        if (key.startsWith("PORTFOLIO_PORTRAIT") || key === "NETLIFY" || key === "CONTEXT") delete env[key];
      }
      Object.assign(env, portraitEnv);
      if (value === undefined) delete env.FORMSPREE_ENDPOINT;
      else env.FORMSPREE_ENDPOINT = value;
      return spawnSync(process.execPath, [join(cwd, "scripts", "prepare-site.mjs")], {
        cwd: tmpdir(), encoding: "utf8", env,
      });
    };
    const readConfig = async () => {
      const context = {};
      vm.runInNewContext(await readFile(join(cwd, "site-output", "config.js"), "utf8"), context);
      return context.PORTFOLIO_CONFIG;
    };

    const configured = async () => (await readConfig()).formEndpoint;
    await fn({ cwd, run, configured, readConfig });
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

test("builds a clean static directory and leaves contact disabled by default", () =>
  fixture(async ({ cwd, run, configured }) => {
    const result = run();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(await configured(), "");
    assert.equal(await readFile(join(cwd, "site-output", "index.html"), "utf8"), "<title>Night Shift</title>");
    assert.equal(await readFile(join(cwd, "site-output", "assets", "mark.svg"), "utf8"), "<svg></svg>");
    assert.equal(await readFile(join(cwd, "site-output", ".nojekyll"), "utf8"), "");
    assert.equal(await readFile(join(cwd, "dist", "config.js"), "utf8"), "// Original source configuration");
    await assert.rejects(readFile(join(cwd, "site-output", ".env")), { code: "ENOENT" });
    await assert.rejects(readFile(join(cwd, "site-output", "assets", ".env.local")), { code: "ENOENT" });
  }),
);

test("sets a public form identifier and replaces stale generated files", () =>
  fixture(async ({ cwd, run, configured }) => {
    const endpoint = "https://formspree.io/f/abc123xy";
    assert.equal(run(endpoint).status, 0);
    assert.equal(await configured(), endpoint);
    await writeFile(join(cwd, "site-output", "stale.js"), "stale");
    assert.equal(run(" ").status, 0);
    assert.equal(await configured(), "");
    await assert.rejects(readFile(join(cwd, "site-output", "stale.js")), { code: "ENOENT" });
  }),
);

test("rejects unexpected URLs without echoing values or overwriting a good build", () =>
  fixture(async ({ run, configured }) => {
    const endpoint = "https://formspree.io/f/abc123xy";
    assert.equal(run(endpoint).status, 0);
    for (const value of [
      "http://formspree.io/f/abc",
      "https://formspree.io.evil.example/f/abc",
      "https://formspree.io@evil.example/f/abc",
      "https://formspree.io/f/abc?private=T7v9Pa",
      "https://formspree.io/f/ab%63",
      'https://formspree.io/f/abc";alert(1);//',
    ]) {
      const result = run(value);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /FORMSPREE_ENDPOINT must be blank/);
      assert.ok(!result.stderr.includes(value));
      assert.equal(await configured(), endpoint);
    }
  }),
);

test("rejects symlinks in the source rather than publishing an external file", () =>
  fixture(async ({ cwd, run }) => {
    await writeFile(join(cwd, "private.txt"), "private");
    await symlink(join(cwd, "private.txt"), join(cwd, "dist", "assets", "external.txt"));
    const result = run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /regular static files/);
  }),
);

function portraitFixture(encoded) {
  const bytes = Buffer.from(encoded, "base64");
  const digest = createHash("sha256").update(bytes).digest("hex");
  const chunkSize = Math.ceil(encoded.length / 5);
  const env = { PORTFOLIO_PORTRAIT_SHA256: digest };
  for (let i = 0; i < 5; i++) {
    env[`PORTFOLIO_PORTRAIT_${i + 1}`] = encoded.slice(i * chunkSize, (i + 1) * chunkSize);
  }
  return { bytes, env };
}

test("a changed portrait gets a new cache key and invalid changes leave the previous build intact", () =>
  fixture(async ({ cwd, run, readConfig }) => {
    // Two generated 2×2 color swatches; never include a real portrait.
    const first = portraitFixture("UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAdQiirUo/+BiOh/AAA=");
    const second = portraitFixture("UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAdQinpUof+BiOh/AAA=");
    const assetURL = async () => (await readConfig()).profilePhoto;

    assert.equal(run(undefined, first.env).status, 0);
    const oldURL = await assetURL();
    assert.match(oldURL, /^assets\/sathya-[0-9a-f]{16}\.webp$/);
    assert.deepEqual(await readFile(join(cwd, "site-output", oldURL)), first.bytes);
    assert.equal(run(undefined, first.env).status, 0);
    assert.equal(await assetURL(), oldURL);

    assert.equal(run(undefined, second.env).status, 0);
    const newURL = await assetURL();
    assert.notEqual(newURL, oldURL);
    assert.deepEqual(await readFile(join(cwd, "site-output", newURL)), second.bytes);
    await assert.rejects(readFile(join(cwd, "site-output", oldURL)), { code: "ENOENT" });

    const invalid = run(undefined, { ...second.env, PORTFOLIO_PORTRAIT_SHA256: first.env.PORTFOLIO_PORTRAIT_SHA256 });
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, /did not match its expected bytes/);
    assert.equal(await assetURL(), newURL);
    assert.deepEqual(await readFile(join(cwd, "site-output", newURL)), second.bytes);
  }),
);
