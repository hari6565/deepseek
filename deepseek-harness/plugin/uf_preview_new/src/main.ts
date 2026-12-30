import { spawn } from "node:child_process";
import { placeOf, versionDir } from '../../shared/storage.ts';
import { readFile } from "node:fs/promises";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Context } from "@deepseek-ai/cordis";
import Schema from "@deepseek-ai/schemastery";
import { defineTool } from "@deepseek-ai/dsh-tools";
import axios from "axios";
import {v4 as uuid} from 'uuid'
/**
 * Checks if the input string looks like a file path and if the file exists.
 * Supports both Windows (C:\..., D:\...) and Unix (/...) style paths.
 */
function isFilePath(input: string): boolean {
  if (typeof input !== "string") return false;
  const trimmed = input.trim();
  // Check for Windows absolute path (e.g., C:\, D:\) or Unix absolute path (/)
  const looksLikePath =
    /^[A-Za-z]:[\\\/]/.test(trimmed) || trimmed.startsWith("/");
  if (!looksLikePath) return false;
  // Verify the file actually exists
  try {
    return existsSync(trimmed);
  } catch {
    return false;
  }
}

/**
 * Resolves nodedata input: if it's a file path, reads the JSON from the file;
 * if it's a JSON string, parses it; otherwise returns as-is (already an object).
 */
async function resolveNodedata(input: unknown): Promise<{ value: unknown; source?: string }> {
  let value = input;
  let source: string | undefined; // the file the data was read from, if any
  // A few hops: '{"filePath": "..."}' (string) -> { filePath } -> path -> file contents.
  for (let hops = 0; hops < 4; hops++) {
    if (typeof value === "string") {
      const trimmed = value.trim().replace(/^["']|["']$/g, "");
      if (isFilePath(trimmed)) {
        console.log(`[uf_preview_new] Reading nodedata from file: ${trimmed}`);
        source = trimmed;
        value = JSON.parse(await readFile(trimmed, "utf-8"));
        continue;
      }
      try {
        value = JSON.parse(trimmed);
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : String(cause);
        throw new Error(
          `uf_preview_new: "nodedata" is neither an existing file path nor valid JSON (${message}). ` +
            `Pass the "filePath" string returned by uf_body_new_generate.`,
        );
      }
      continue;
    }
    // Only a { filePath } wrapper (not the full { NDP, ... , filePath } bundle): follow the path.
    if (
      value &&
      typeof value === "object" &&
      !("NDP" in value) &&
      typeof (value as { filePath?: unknown }).filePath === "string"
    ) {
      value = (value as { filePath: string }).filePath;
      continue;
    }
    break;
  }
  return { value, source };
}

const RUN_ID_FILE = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.json$/i;

/**
 * For the skeleton file "<screen version folder>/skeleton_maker/<uuid>.json" (or an older "<screen version folder>/uf_body_new/<uuid>.json")
 * returns where this run's preview response goes: "<screen version folder>/uf_preview_new/<uuid>.json" (same screen folder, same uuid).
 * Without such a path (data passed by value) it falls back to the "untitled" screen's folder.
 */
function previewSavePath(tempDir: string, source: string | undefined): string {
  const stageDir = source ? path.dirname(source) : undefined;
  const appDir =
    stageDir && ["skeleton_maker", "uf_body_new"].includes(path.basename(stageDir))
      ? path.dirname(stageDir)
      : versionDir(tempDir, "untitled", "untitled");
  const runId = (source && RUN_ID_FILE.exec(path.basename(source))?.[1]?.toLowerCase()) || uuid();
  return path.join(appDir, "uf_preview_new", `${runId}.json`);
}

/** One entry of <screen version folder>/uf_preview_new/<uuid>.json: that file is an array, one entry per preview run, oldest first. */
interface PreviewEntry {
  prompt: string;
  /** The preview code when a run is saved; in the file, the path of the .jsx holding it. */
  code: string;
  /** The body bundle when a run is saved; in the file, the path of the JSON holding it. */
  uf_body_response: unknown;
  previewUrl?: string;
}

/** The entries already saved there. An older single-object file counts as the first entry. */
function readEntries(file: string): Array<Record<string, unknown>> {
  try {
    if (!existsSync(file)) return [];
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (Array.isArray(parsed)) return parsed.filter((e): e is Record<string, unknown> => !!e && typeof e === "object");
    if (parsed && typeof parsed === "object") return [{ prompt: "", ...(parsed as Record<string, unknown>) }];
  } catch {
    /* unreadable: start the list again */
  }
  return [];
}

/** An entry's "code" is the path of its .jsx file; entries saved by an earlier version hold the code itself. */
const isCodePath = (code: string): boolean => !code.includes("\n") && /\.jsx$/i.test(code);

/** The code of an entry, wherever it is kept; undefined when there is none or its file is gone. */
export function codeOf(entry: Record<string, unknown>): string | undefined {
  const code = entry.code;
  if (typeof code !== "string" || !code) return undefined;
  if (!isCodePath(code)) return code;
  try {
    return readFileSync(code, "utf8") || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Moves what each entry holds inline in "field" into "<uf_preview_new>/<folder>/<preview id><ext>" and leaves the path.
 * A version whose content did not change shares the previous one's file; an existing file is never overwritten.
 */
function moveOut(
  file: string,
  entries: Array<Record<string, unknown>>,
  field: string,
  folder: string,
  ext: string,
  textOf: (value: unknown) => string | undefined,
): void {
  const dir = path.join(path.dirname(file), folder);
  let previous: string | undefined;
  for (const entry of entries) {
    const value = entry[field];
    const text = textOf(value);
    if (text === undefined) {
      if (typeof value === "string" && value) previous = value; // already a path
      continue;
    }
    const holds = (p: string): boolean => existsSync(p) && readFileSync(p, "utf8") === text;
    if (previous && holds(previous)) {
      entry[field] = previous;
      continue;
    }
    let target = path.join(dir, `${previewIdOf(entry.previewUrl) ?? uuid()}${ext}`);
    if (existsSync(target) && !holds(target)) target = path.join(dir, `${uuid()}${ext}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(target, text);
    entry[field] = previous = target;
  }
}

/**
 * Writes the history file, appending "added". No entry holds its code or body bundle itself (hundreds of KB each):
 * they go to "uf_preview_new/code/<id>.jsx" and "uf_preview_new/uf_body_response/<id>.json" and the entry keeps the
 * paths. Entries saved inline by an earlier version are moved out the same way.
 */
export function writeHistory(file: string, ...added: PreviewEntry[]): void {
  const entries: Array<Record<string, unknown>> = [...readEntries(file), ...added.map((e) => ({ ...e }))];
  moveOut(file, entries, "code", "code", ".jsx", (v) => (typeof v === "string" && v && !isCodePath(v) ? v : undefined));
  moveOut(file, entries, "uf_body_response", "uf_body_response", ".json", (v) => (v && typeof v === "object" ? JSON.stringify(v) : undefined));
  writeFileSync(file, JSON.stringify(entries, null, 2));
}

/**
 * Older files gave every entry of a screen the same previewUrl, so only the last version could be shown. Give each
 * earlier entry that shares an id its own new one (the last entry keeps the id), and save the file.
 */
function uniquifyPreviewUrls(file: string, entries: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  const lastWith = new Map<string, number>();
  entries.forEach((e, i) => {
    const id = previewIdOf(e.previewUrl);
    if (id) lastWith.set(id, i);
  });
  let changed = false;
  const out = entries.map((e, i) => {
    const id = previewIdOf(e.previewUrl);
    if (!id || lastWith.get(id) === i) return e;
    changed = true;
    return { ...e, previewUrl: String(e.previewUrl).replace(id, uuid()) };
  });
  if (changed) {
    try {
      writeFileSync(file, JSON.stringify(out, null, 2));
    } catch {
      /* read-only: the in-memory ids are still unique for this restore */
    }
  }
  return out;
}

/** The id at the end of a "<preview app>/UF/<id>" url. */
const previewIdOf = (url: unknown): string | undefined =>
  typeof url === "string" ? /\/UF\/([^/?#]+)\/?$/.exec(url)?.[1] : undefined;

/**
 * Every preview this harness ever pushed, read back from the saved files: <tempDir>/**\/uf_preview_new/*.json.
 * Keyed by the id in the entry's previewUrl; the newest code for an id wins. The preview app keeps its previews in
 * memory only, so these files are what lets a restarted app show them again.
 */
function savedPreviews(tempDir: string): Array<{ id: string; code: string; file: string; mtime: number }> {
  const found = new Map<string, { id: string; code: string; file: string; mtime: number }>();
  const visit = (dir: string, depth: number): void => {
    let entries: import("node:fs").Dirent[];
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        // a screen's files sit 15 folders down: CK/../AFK/<screen>/AFVK/<version>/uf_preview_new
        if (depth < 20 && !e.name.startsWith(".")) visit(p, depth + 1);
      } else if (e.name.toLowerCase().endsWith(".json") && path.basename(dir) === "uf_preview_new") {
        const mtime = statSync(p).mtimeMs;
        for (const entry of uniquifyPreviewUrls(p, readEntries(p))) {
          const id = previewIdOf(entry.previewUrl);
          const prev = id ? found.get(id) : undefined;
          if (!id || (prev && mtime < prev.mtime)) continue;
          const code = codeOf(entry);
          if (code) found.set(id, { id, code, file: p, mtime });
        }
      }
    }
  };
  if (existsSync(tempDir)) visit(tempDir, 0);
  return [...found.values()].sort((a, b) => b.mtime - a.mtime);
}

/** The browser-tab title of a preview: the screen's name, ".../AFK/approval_list/AFVK/v1/uf_preview_new/x.json" -> "Approval List". */
function screenTitle(previewFile: string): string | undefined {
  const folder = placeOf(previewFile)?.screen ?? path.basename(path.dirname(path.dirname(previewFile)));
  if (!folder || folder === "untitled") return undefined;
  return folder.split("_").filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

/**
 * The bundler flag of the app's own "dev" script. It has to be passed on: under the default (webpack) bundler the
 * preview app's pdfjs-dist crashes in the browser and no preview page opens at all.
 */
export function bundlerFlags(appCwd: string): string[] {
  try {
    const script = (JSON.parse(readFileSync(path.join(appCwd, "package.json"), "utf8")) as { scripts?: { dev?: unknown } }).scripts?.dev;
    return typeof script === "string" ? script.match(/--(?:turbopack|turbo|webpack)\b/g) ?? [] : [];
  } catch {
    return [];
  }
}

export const name = "uf_preview_new";
export const inject = ["tools"];

export interface Config {
  /** The tgw-codeGeneration service base URL. */
  codeGenUrl: string;
  /**
   * Bearer token for the code-gen service. Required, no default -- this is a
   * live credential and must be supplied per deployment (cordis.yml config
   * or a secrets-backed override), never hardcoded in plugin source.
   */
  authToken: string;
  /** Default Torus metadata "key" (afk-style string) for the artifact being previewed. */
  key: string;
  /** Fixed setup-key for this deployment's appearance settings. */
  setupKey: string;
  /** Fixed DPD (data-provider-definition) key for this deployment. */
  dpdKey: string;
  isModal: boolean;
  width: string;
  height: string;
  /** Generation timeout in milliseconds. */
  timeoutMs: number;
  /** Path to the "hhh" Next.js preview app. */
  appCwd: string;
  /** Port the preview app listens on (must match its own package.json dev script). */
  appPort: number;
  /** IP or name this computer is reached by, used in preview links. Empty = localhost. */
  publicHost: string;
  /** Spawn and manage the preview app's dev server ourselves. Set false if you run it yourself. */
  autoStart: boolean;
  /** How long to wait for the preview app to come up before giving up. */
  startTimeoutMs: number;
  /** How often (ms) to check whether the preview app lost its previews (e.g. it was restarted) and push the saved ones back. 0 = off. */
  restoreIntervalMs: number;
  /** Base folder. The response is saved to <screen version folder>/uf_preview_new/<uuid>.json next to the other plugins' files. */
  tempDir: string;
}

export const Config: Schema<Config> = Schema.object({
  codeGenUrl: Schema.string().default(
    "http://192.168.2.86:3000/tgw-codeGeneration",
  ),
  authToken: Schema.string().required(),
  key: Schema.string().default(
    "CK:CT001:FNGK:AF:FNK:UF-UFW:CATK:TGW01:AFGK:TGW004:AFK:emp:AFVK:v1",
  ),
  setupKey: Schema.string().default(
    "CK:TGA:FNGK:SETUP:FNK:SF:CATK:CT001:AFGK:TGW01:AFK:TGW004:AFVK:v1:appearance",
  ),
  dpdKey: Schema.string().default(
    "CK:CT001:FNGK:AF:FNK:CDF-DPD:CATK:TGW01:AFGK:TGW004:AFK:tgw4_dpd:AFVK:v1",
  ),
  isModal: Schema.boolean().default(false),
  width: Schema.string().default("100%"),
  height: Schema.string().default("100%"),
  timeoutMs: Schema.number().default(120_000),
  appCwd: Schema.string().default("D:/CREATEUF/hhh"),
  appPort: Schema.number().default(4000),
  publicHost: Schema.string().default(""),
  autoStart: Schema.boolean().default(true),
  startTimeoutMs: Schema.number().default(30_000),
  restoreIntervalMs: Schema.number().default(5000),
  tempDir: Schema.string().default("D:/deepseekgitcode/deepseek-harness/plugin/_tempFiles_"),
});

/** Polls the preview app's hand-off route until it answers, or throws on timeout/abort. */
async function waitForAppReady(
  baseUrl: string,
  timeoutMs: number,
  signal: AbortSignal,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (signal.aborted)
      throw new Error(
        "uf_preview_new: aborted while waiting for the preview app to start",
      );
    try {
      const res = await fetch(`${baseUrl}/next-api/preview`, { signal });
      if (res.ok) return;
    } catch {
      // Not up yet -- keep polling until the deadline.
    }
    if (Date.now() >= deadline) {
      throw new Error(
        `uf_preview_new: preview app at ${baseUrl} did not become ready within ${String(timeoutMs)}ms ` +
          `(cwd: check the plugin's "appCwd" config, and that \`npm run dev\` starts cleanly there)`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

/**
 * Reads the code-gen service's response body as the generated JSX/code
 * string. The reference Next.js caller (app/UF/page.tsx in the "hhh" app)
 * hands the raw response body straight to react-live's `code` prop, so the
 * body IS the code string -- possibly sent as a bare JSON-encoded string.
 * Unwrap that case; otherwise use the raw text as-is.
 */
function extractCode(raw: string): string {
  try {
    const asJson: unknown = JSON.parse(raw);
    return typeof asJson === "string" ? asJson : raw;
  } catch {
    return raw;
  }
}

/**
 * The body as sent for preview. The code service's preview mode turns every backtick into a quote, which breaks the
 * one header text written as a template (the one carrying a group's number). The saved body keeps the setting.
 */
export function forPreview(nodedata: unknown): unknown {
  return JSON.parse(JSON.stringify(nodedata, (key, value) =>
    key === "showIndexInHeaderText" && value?.value === true ? { ...value, value: false } : value));
}

export function apply(ctx: Context, config: Config) {
  ctx.effect(() => {
    const timer = setInterval(() => {
      console.log("[uf_preview_new] heartbeat");
    }, 10000);

    // Runs automatically when the plugin unloads.
    return () => clearInterval(timer);
  });
  if (!config.authToken.trim()) {
    throw new Error(
      'uf_preview_new: "authToken" is not configured -- set it in this plugin\'s cordis.yml config.',
    );
  }

  // The tool itself talks to the app on this computer; the links are for whoever opens them.
  const previewAppUrl = `http://localhost:${String(config.appPort)}`;
  const previewLinkUrl = `http://${config.publicHost.trim() || "localhost"}:${String(config.appPort)}`;

  /** Push every saved preview back into the preview app. Returns how many it accepted. */
  async function restoreAll(signal?: AbortSignal): Promise<{ restored: number; failed: number; ids: string[] }> {
    const ids: string[] = [];
    let failed = 0;
    for (const p of savedPreviews(config.tempDir)) {
      try {
        const res = await fetch(`${previewAppUrl}/next-api/preview/${p.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: p.code, uuid: p.id, title: screenTitle(p.file) }),
          ...(signal ? { signal } : {}),
        });
        if (res.ok) ids.push(p.id);
        else failed++;
      } catch {
        failed++;
      }
    }
    return { restored: ids.length, failed, ids };
  }

  if (config.autoStart && config.restoreIntervalMs > 0) {
    // The preview app forgets everything when it stops. Every few seconds, ask it for the newest saved preview;
    // if it is running but does not have it, push all the saved previews back from their files.
    ctx.effect(() => {
      let busy = false;
      const tick = async (): Promise<void> => {
        if (busy) return;
        busy = true;
        try {
          const newest = savedPreviews(config.tempDir)[0];
          if (!newest) return;
          const res = await fetch(`${previewAppUrl}/next-api/preview/${newest.id}`, { signal: AbortSignal.timeout(3000) }).catch(() => undefined);
          if (!res?.ok) return; // the app is not up (yet)
          const body = (await res.json().catch(() => ({}))) as { code?: unknown; title?: unknown };
          // it still has them (a "title" of null means it holds the code but not the screen name yet: push again)
          const untitled = body.title === null && screenTitle(newest.file) !== undefined;
          if (typeof body.code === "string" && body.code.length > 0 && !untitled) return;
          const out = await restoreAll();
          console.log(`[uf_preview_new] preview app was missing previews: restored ${String(out.restored)} from the saved files${out.failed ? ` (${String(out.failed)} failed)` : ""}`);
        } finally {
          busy = false;
        }
      };
      void tick();
      const timer = setInterval(() => void tick(), config.restoreIntervalMs);
      return () => clearInterval(timer);
    }, "uf_preview_new: restore previews");
  }

  ctx.tools.register(
    defineTool({
      name: "uf_preview_new_restore",
      description:
        "Push every preview saved in any uf_preview_new/*.json back into the running preview app, so their URLs work again " +
        "after the preview app was stopped and restarted (it keeps previews in memory only). This also happens automatically; call it to do it right now.",
      parameters: {},
      output: {
        schema: { type: "json" },
        render: (_args, value) => {
          const v = value as { restored: number; failed: number; previewApp: string };
          return [
            {
              type: "text" as const,
              text: `Restored ${String(v.restored)} saved preview(s) into ${v.previewApp}${v.failed ? `; ${String(v.failed)} failed (is the preview app running?)` : ""}.`,
            },
          ];
        },
      },
      async execute(_args, exec) {
        const out = await restoreAll(exec.signal);
        return { ...out, previewApp: previewLinkUrl };
      },
    }),
  );

  if (config.autoStart) {
    ctx.effect(() => {
      let proc: ReturnType<typeof spawn> | undefined;
      let disposed = false;

      void (async () => {
        // The app may already be running (e.g. started by hand during
        // development) -- probe first so we don't spawn a doomed duplicate
        // that just fails with EADDRINUSE on config.appPort.
        // Any answer counts: the app may well reject a bare GET (it wants an id) and still be running.
        const alreadyRunning = await fetch(
          `${previewAppUrl}/next-api/preview`,
        ).then(
          () => true,
          () => false,
        );
        if (disposed) return;
        if (alreadyRunning) {
          console.log(
            `[uf_preview_new] preview app already running at ${previewAppUrl}, not spawning a new one`,
          );
          return;
        }
        // -p makes config.appPort authoritative regardless of what the
        // app's own "dev" script in package.json hardcodes.
        proc = spawn("npx", ["next", "dev", "-p", String(config.appPort), ...bundlerFlags(config.appCwd)], {
          cwd: config.appCwd,
          shell: true,
          stdio: ["ignore", "pipe", "pipe"],
        });
        proc.stdout?.on("data", (chunk: Buffer) => {
          console.log(`[uf_preview_new app] ${chunk.toString().trimEnd()}`);
        });
        proc.stderr?.on("data", (chunk: Buffer) => {
          console.error(`[uf_preview_new app] ${chunk.toString().trimEnd()}`);
        });
        proc.on("exit", (code) => {
          console.log(`[uf_preview_new app] exited with code ${String(code)}`);
        });
      })();

      // Runs automatically when the plugin unloads.
      return () => {
        disposed = true;
        proc?.kill();
      };
    });
  }

  type BodyRunner = (exec: { callId: string, name: string, arguments: unknown, signal: AbortSignal }) => Promise<{ isError: boolean, value?: unknown, error?: unknown, content: Array<{ text?: string }> }>
  const runTool = (ctx as unknown as { tools: { execute: BodyRunner } }).tools.execute.bind((ctx as unknown as { tools: object }).tools);

  /** nodedata -> the NDP/NDS/NDU/UFS/UO bundle. A bundle passes through (minus bookkeeping); a node tree goes through uf_body_new_generate. */
  async function ensureBundle(value: unknown, source: string | undefined, signal: AbortSignal): Promise<unknown> {
    const obj = value && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
    if (obj && "NDP" in obj) {
      const { filePath: _f, reused: _r, ...bundle } = obj;
      return bundle;
    }
    const isTree = Array.isArray(value) || (obj !== undefined && ("nodeTree" in obj || "nodeId" in obj));
    if (!isTree) return value;
    const result = await runTool({
      callId: `uf_preview_new-${uuid()}`,
      name: "uf_body_new_generate",
      arguments: source ? { filePath: source } : { nodeTree: value },
      signal,
    });
    if (result.isError || !result.value || typeof result.value !== "object") {
      const detail = result.error instanceof Error ? result.error.message : String(result.error ?? result.content.map(c => c.text ?? "").join(" "));
      throw new Error(`uf_preview_new: could not derive the body bundle from the node tree (uf_body_new_generate): ${detail}`);
    }
    const { filePath: _f, ...bundle } = result.value as Record<string, unknown>;
    return bundle;
  }

  ctx.tools.register(
    defineTool({
      name: "uf_preview_new_generate",
      description:
        "Generate a live-preview React/JSX code string for a UI screen, via the tgw-codeGeneration " +
        "service, from the uf_body_new file (pass uf_body_new_generate's \"filePath\" as \"nodedata\"; a skeleton_maker path also works, the body bundle is then derived here), and push it into the running preview app. " +
        "Its single file per screen (<screen version folder>/uf_preview_new/<uuid>.json) is an array with one { prompt, code, uf_body_response, previewUrl } entry per run (pass the user's request as \"prompt\"; code and uf_body_response are the paths of files in uf_preview_new/code and uf_preview_new/uf_body_response); every run gets its own previewUrl, " +
        `so it renders live${config.autoStart ? ` at ${previewLinkUrl}/UF` : ""}.`,
      parameters: {
        nodedata: {
          type: "json",
          required: true,
          description:
            "PREFERRED: the \"filePath\" string returned by skeleton_maker_generate / skeleton_maker_edit / uf_body_new_generate " +
            "(a uf_body_new file; a skeleton_maker path also works) -- this tool reads it, deriving the body bundle itself from a skeleton, so never paste JSON. " +
            "(A full { NDP, NDS, NDU, UFS, UO } bundle or a node tree is also accepted.)",
        },
        prompt: {
          type: "string",
          description:
            "The user's request that led to this version, exactly as they typed it (e.g. \"add Clear button between Submit and Cancel\"). " +
            "It is stored with this version in the application's history file.",
        },
        key: {
          type: "string",
          description:
            'Optional override for the Torus metadata "key" identifying this artifact. ' +
            "Defaults to the plugin's configured key.",
        },
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            code: { type: "string", required: true },
            previewUrl: { type: "string" },
            filePath: { type: "string" },
          },
        },
        render: (_args, value) => [
          {
            type: "text",
            text:
              (value.previewUrl
                ? `Live preview: ${value.previewUrl}\n`
                : "") +
              (value.filePath ? `Saved to ${value.filePath}\n` : "") +
              "\n" +
              "```jsx\n" +
              value.code +
              "\n```",
          },
        ],
      },
      async execute(args, exec) {
        const controller = new AbortController();
        const onAbort = () => controller.abort(exec.signal.reason);
        exec.signal.addEventListener("abort", onAbort);
        const timer = setTimeout(
          () =>
            controller.abort(
              new Error(
                `uf_preview_new: generation timed out after ${String(config.timeoutMs)}ms`,
              ),
            ),
          config.timeoutMs,
        );

        let responseData: unknown;
        let source: string | undefined;
        let bodyResponse: unknown;
        try {
          try {
            // Resolve nodedata: accepts the full object directly, a JSON
            // string, OR a file path -- e.g. the "filePath" that
            // uf_body_new_generate returns, so a caller can hand this tool
            // just that path instead of re-emitting the whole JSON blob.
            const resolved = await resolveNodedata(args.nodedata);
            source = resolved.source;
            // A skeleton_maker file (or a bare node tree) holds the tree, not the bundle: derive the bundle
            // with uf_body_new_generate. Nothing is written for it; it is stored in this tool's own file.
            const resolvedNodedata = await ensureBundle(resolved.value, source, exec.signal);
            bodyResponse = resolvedNodedata;
            const response = await axios.post(
              config.codeGenUrl,
              {
                key: args.key ?? config.key,
                isPreview: true,
                setupKey: config.setupKey,
                dpdKey: config.dpdKey,
                isModal: config.isModal,
                width: config.width,
                height: config.height,
                nodedata: forPreview(resolvedNodedata),
              },
              {
                headers: { Authorization: `Bearer ${config.authToken}` },
                signal: controller.signal,
              },
            );
            responseData = response.data;
          } catch (cause) {
            // axios throws for both network failure and a non-2xx response;
            // isAxiosError + .response tells them apart so the message names
            // what actually happened instead of always blaming reachability.
            if (axios.isAxiosError(cause) && cause.response) {
              throw new Error(
                `uf_preview_new: code-gen service at ${config.codeGenUrl} responded ` +
                  `${String(cause.response.status)} ${cause.response.statusText}`,
              );
            }
            const message =
              cause instanceof Error ? cause.message : String(cause);
            // Our own input errors (bad nodedata) are not a reachability problem.
            if (message.startsWith("uf_preview_new:")) throw cause;
            throw new Error(
              `uf_preview_new: could not reach the code-gen service at ${config.codeGenUrl}: ${message}`,
            );
          }
        } finally {
          clearTimeout(timer);
          exec.signal.removeEventListener("abort", onAbort);
        }

        // axios already JSON-decodes a JSON response body, so a bare-string
        // body arrives here as a string with no further unwrapping needed;
        // extractCode's JSON.parse-unwrap only matters for a double-encoded
        // string. Anything else (e.g. an object) is stringified defensively.
        const code =
          typeof responseData === "string"
            ? extractCode(responseData)
            : JSON.stringify(responseData);

        // Keep this plugin's response beside the others: <screen version folder>/uf_preview_new/<uuid>.json.
        const save = (previewUrl?: string): string | undefined => {
          try {
            const filePath = previewSavePath(config.tempDir, source);
            mkdirSync(path.dirname(filePath), { recursive: true });
            // History: every run adds one { prompt, code: <jsx path>, uf_body_response: <json path>, previewUrl } entry to the application's array.
            const entry: PreviewEntry = {
              prompt: typeof args.prompt === "string" ? args.prompt : "",
              code,
              uf_body_response: bodyResponse,
              ...(previewUrl ? { previewUrl } : {}),
            };
            writeHistory(filePath, entry);
            return filePath;
          } catch (cause) {
            console.warn(`[uf_preview_new] could not save the response: ${cause instanceof Error ? cause.message : String(cause)}`);
            return undefined;
          }
        };

        if (!config.autoStart) {
          const filePath = save();
          return { code, ...(filePath ? { filePath } : {}) };
        }

        // await waitForAppReady(previewAppUrl, config.startTimeoutMs, exec.signal);
        // Every run gets its own address, so each version of a screen stays viewable at its own URL.
        const tempuuid: string = uuid();
        const pushResponse = await fetch(`${previewAppUrl}/next-api/preview/${tempuuid}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, uuid: tempuuid, title: screenTitle(previewSavePath(config.tempDir, source)) }),
          signal: exec.signal,
        });
        if (!pushResponse.ok) {
          throw new Error(
            `uf_preview_new: generated code but failed to push it to the preview app ` +
              `(${String(pushResponse.status)} ${pushResponse.statusText})`,
          );
        }

        const previewUrl = `${previewLinkUrl}/UF/${tempuuid}`;
        const filePath = save(previewUrl);
        return { code, previewUrl, ...(filePath ? { filePath } : {}) };
      },
    }),
  );
}
