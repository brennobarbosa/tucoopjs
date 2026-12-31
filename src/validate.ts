/**
 * Module: validate
 *
 * Optional full JSON Schema validation for AnimationSpec.
 *
 * This module intentionally avoids hard dependencies to keep @tucoopjs/core lightweight.
 * To enable schema validation, install `ajv` in your app.
 */

import type { AnimationSpec } from "./types.js";

export type SchemaValidationError = {
  instancePath: string;
  schemaPath?: string;
  keyword?: string;
  message?: string;
  params?: unknown;
};

export type SchemaValidationResult =
  | { valid: true; errors: [] }
  | { valid: false; errors: SchemaValidationError[] };

let _validatorPromise: Promise<(data: unknown) => boolean> | null = null;
let _lastErrors: SchemaValidationError[] = [];

async function loadValidator(): Promise<(data: unknown) => boolean> {
  try {
    const mod = await import("ajv/dist/2020.js");
    const Ajv2020 = (mod as any).default as new (opts: any) => any;

    const schemaUrl = new URL("../schema/tucoop-animation.schema.json", import.meta.url);
    let schema: unknown;
    if (schemaUrl.protocol === "file:") {
      const { readFile } = await import("node:fs/promises"); // Node's fetch does not read files
      schema = JSON.parse(await readFile(schemaUrl, "utf8"));
    } else {
      const response = await fetch(schemaUrl);
      if (!response.ok) throw new Error(`Could not load ${schemaUrl.href} (HTTP ${response.status})`);
      schema = await response.json();
    }

    const ajv = new Ajv2020({
      allErrors: true,
      strict: false,
      allowUnionTypes: true,
    });

    const validate = ajv.compile(schema);

    return (data: unknown) => {
      const ok = Boolean(validate(data));
      const errs = (validate.errors ?? []) as any[];
      _lastErrors = errs.map((e) => ({
        instancePath: String(e.instancePath ?? ""),
        schemaPath: e.schemaPath ? String(e.schemaPath) : undefined,
        keyword: e.keyword ? String(e.keyword) : undefined,
        message: e.message ? String(e.message) : undefined,
        params: e.params,
      }));
      return ok;
    };
  } catch (e: any) {
    const msg = String(e?.message ?? e);
    if (msg.toLowerCase().includes("ajv")) {
      throw new Error(
        "Schema validation requires optional dependency 'ajv'. Install with: npm i ajv (or pnpm add ajv / yarn add ajv)."
      );
    }
    throw e;
  }
}

async function getValidator(): Promise<(data: unknown) => boolean> {
  if (_validatorPromise === null) {
    // Do not cache failures, so that a later call can succeed (e.g. once ajv is available).
    _validatorPromise = loadValidator().catch((e) => {
      _validatorPromise = null;
      throw e;
    });
  }
  return _validatorPromise;
}

export async function validateAnimationSpecSchema(raw: unknown): Promise<SchemaValidationResult> {
  const validate = await getValidator();
  const ok = validate(raw);
  if (ok) return { valid: true, errors: [] };
  return { valid: false, errors: _lastErrors };
}

export async function assertAnimationSpecSchema(raw: unknown): Promise<AnimationSpec> {
  const res = await validateAnimationSpecSchema(raw);
  if (!res.valid) {
    const head = res.errors.slice(0, 5).map((e) => {
      const p = e.instancePath || "(root)";
      const m = e.message ?? "invalid";
      return `- ${p}: ${m}`;
    });
    const more = res.errors.length > 5 ? `\n- ... (${res.errors.length - 5} more)` : "";
    throw new Error(`Invalid AnimationSpec (JSON Schema):\n${head.join("\n")}${more}`);
  }
  return raw as AnimationSpec;
}