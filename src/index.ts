#!/usr/bin/env bun

import { spawn } from "bun";
import { program } from "commander";
import { ConventionalChangelog, runProgram } from "conventional-changelog";
import pkg from "../package.json";

const BUMPS = [
  "patch",
  "minor",
  "major",
  "prepatch",
  "preminor",
  "premajor",
  "prerelease",
] as const;

type Bump = (typeof BUMPS)[number];

const CHANGELOG_FILE = "Changelog.md";

async function run(
  cmd: string[],
  opts: { inherit?: boolean } = {},
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const inherit = opts.inherit ?? true;
  const proc = spawn({
    cmd,
    stdout: inherit ? "inherit" : "pipe",
    stderr: inherit ? "inherit" : "pipe",
    stdin: "inherit",
  });
  const exitCode = await proc.exited;
  const stdout = inherit
    ? ""
    : ((await new Response(proc.stdout).text()) ?? "");
  const stderr = inherit
    ? ""
    : ((await new Response(proc.stderr).text()) ?? "");
  if (exitCode !== 0) {
    throw new Error(
      `Command failed (${exitCode}): ${cmd.join(" ")}${stderr ? `\n${stderr}` : ""}`,
    );
  }
  return { stdout: stdout.trim(), stderr: stderr.trim(), exitCode };
}

function isBump(value: string): value is Bump {
  return (BUMPS as readonly string[]).includes(value);
}

async function bumpVersion(bump: Bump): Promise<string> {
  // Skip bun's auto commit/tag so we can commit with Changelog.md and tag after.
  const { stdout } = await run(
    ["bun", "pm", "version", bump, "--no-git-tag-version"],
    { inherit: false },
  );
  const version = stdout.replace(/^v/, "").trim();
  if (!version) {
    throw new Error("bun pm version did not return a version");
  }
  console.log(`Bumped version → v${version}`);
  return version;
}

async function writeChangelog(): Promise<void> {
  const generator = new ConventionalChangelog(process.cwd());
  await runProgram(generator, {
    preset: "conventionalcommits",
    infile: CHANGELOG_FILE,
    outfile: CHANGELOG_FILE,
  });
  console.log(`Wrote ${CHANGELOG_FILE}`);
}

function confirm(question: string, defaultYes: boolean): boolean {
  const hint = defaultYes ? "Y/n" : "y/N";
  const answer = prompt(`${question} [${hint}]`);
  const normalized = (answer ?? "").trim().toLowerCase();
  if (normalized === "") return defaultYes;
  return normalized === "y" || normalized === "yes";
}

async function maybeBuild(
  skipBuild: boolean,
  assumeYes: boolean,
): Promise<void> {
  if (skipBuild) {
    console.log("Skipping build (--skip-build)");
    return;
  }

  const runBuild = assumeYes || confirm("Run `bun run build` now?", true);
  if (!runBuild) {
    console.log("Skipping build");
    return;
  }

  console.log("Running `bun run build`…");
  await run(["bun", "run", "build"]);
}

async function commitAndPush(version: string): Promise<void> {
  await run(["git", "add", "."]);
  await run(["git", "commit", "-F", CHANGELOG_FILE]);

  const tag = `v${version}`;
  await run(["git", "tag", "-a", tag, "-m", tag]);

  await run(["git", "push"]);
  await run(["git", "push", "--tags"]);
  console.log(`Released ${tag}`);
}

async function maybePublish(
  skipPublish: boolean,
  assumeYes: boolean,
): Promise<void> {
  if (skipPublish) {
    console.log("Skipping publish (--skip-publish)");
    return;
  }

  const shouldPublish =
    assumeYes || confirm("Publish with `bun publish --access public`?", false);
  if (!shouldPublish) {
    console.log("Skipping publish");
    return;
  }

  console.log("Running `bun publish --access public`…");
  await run(["bun", "publish", "--access", "public"]);
  console.log("Published to npm");
}

async function main(): Promise<void> {
  program
    .name("bun-releaser")
    .version(pkg.version)
    .description(pkg.description)
    .argument("[bump]", `version bump (${BUMPS.join("|")})`, "patch")
    .option("-y, --yes", "run build and publish without prompting", false)
    .option("--skip-build", "skip the build step", false)
    .option("--skip-publish", "skip the publish step", false)
    .action(
      async (
        bumpArg: string,
        options: { yes: boolean; skipBuild: boolean; skipPublish: boolean },
      ) => {
        if (!isBump(bumpArg)) {
          throw new Error(
            `Invalid bump "${bumpArg}". Expected one of: ${BUMPS.join(", ")}`,
          );
        }

        const version = await bumpVersion(bumpArg);
        await writeChangelog();
        await maybeBuild(options.skipBuild, options.yes);
        await commitAndPush(version);
        await maybePublish(options.skipPublish, options.yes);
      },
    );

  await program.parseAsync(process.argv);
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(message);
  process.exit(1);
});
