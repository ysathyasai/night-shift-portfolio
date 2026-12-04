import assert from "node:assert/strict";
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

    const run = (value) => {
      const env = { ...process.env };
      if (value === undefined) delete env.FORMSPREE_ENDPOINT;
      else env.FORMSPREE_ENDPOINT = value;
      return spawnSync(process.execPath, [join(cwd, "scripts", "prepare-site.mjs")], {
        cwd: tmpdir(), encoding: "utf8", env,
      });
    };
    const configured = async () => {
      const context = {};
      vm.runInNewContext(await readFile(join(cwd, "site-output", "config.js"), "utf8"), context);
      return context.PORTFOLIO_CONFIG.formEndpoint;
    };

    await fn({ cwd, run, configured });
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
