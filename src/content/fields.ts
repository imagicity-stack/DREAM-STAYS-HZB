import { z } from "zod";
import { isISODate } from "@/lib/dates";

/**
 * One description per editable field. The admin form, the draft validator and
 * the publish validator are all generated from it, so they cannot disagree.
 */
export type FieldType =
  | "text" | "textarea" | "url" | "email" | "tel" | "slug" | "date" | "time"
  | "number" | "money" | "toggle" | "select" | "multiselect" | "tags" | "refs"
  | "media" | "mediaList" | "list";

export interface Field {
  name: string;
  label: string;
  type: FieldType;
  help?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
  /** Source collection for "refs". */
  source?: string;
  mediaKind?: "image" | "video";
  fields?: Field[];
  itemLabel?: string;
  min?: number;
  max?: number;
  group?: string;
  half?: boolean;
}

const id = z.string().regex(/^[\w-]{1,128}$/, "Choose an item from the list");

function schemaFor(f: Field, strict: boolean): z.ZodType {
  const need = strict && f.required;
  const text = (max: number) => {
    const s = z.string().trim().max(max, `Keep this under ${max} characters`);
    return need ? s.min(1, `${f.label} is needed before publishing`) : s.default("");
  };
  const pattern = (max: number, ok: (v: string) => boolean, message: string) =>
    (text(max) as z.ZodType<string>).refine((v) => !v || ok(v), message);
  switch (f.type) {
    case "text": return text(f.max ?? 300);
    case "textarea": return text(f.max ?? 20000);
    case "slug": return pattern(80, (v) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v), "Use lowercase letters, numbers and hyphens");
    case "tel": return pattern(20, (v) => /^\+?[\d\s()-]{8,20}$/.test(v), "Enter a full phone number");
    case "email": return pattern(200, (v) => z.email().safeParse(v).success, "Enter a valid email address");
    case "url": return pattern(2000, (v) => /^https:\/\/[^\s"'<>]+$/.test(v) || /^\/[^\s"'<>/][^\s"'<>]*$/.test(v), "Use a full https:// link");
    case "date": return pattern(10, isISODate, "Choose a valid date");
    case "time": return pattern(5, (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v), "Use a 24 hour time such as 13:00");
    case "number":
    case "money": {
      const n = z.number({ error: `${f.label} must be a number` }).min(f.min ?? 0).max(f.max ?? 10_000_000);
      const v = f.type === "money" ? n.int("Use whole rupees") : n;
      return need ? v : v.nullable().default(null);
    }
    case "toggle": return z.boolean().default(false);
    case "select": {
      const values = (f.options ?? []).map((o) => o.value);
      const s = z.string().refine((v) => v === "" || values.includes(v), "Choose one of the options");
      return need ? s.refine((v) => v !== "", `${f.label} is needed before publishing`) : s.default("");
    }
    case "multiselect": {
      const values = (f.options ?? []).map((o) => o.value);
      return z.array(z.string().refine((v) => values.includes(v), "Choose from the options")).max(50).default([]);
    }
    case "tags": {
      const a = z.array(z.string().trim().min(1).max(80)).max(60);
      return need ? a.min(1, `Add at least one entry to ${f.label}`) : a.default([]);
    }
    case "refs": return z.array(id).max(100).default([]);
    case "mediaList": return z.array(id).max(60).default([]);
    case "media": return z.union([id, z.literal("")]).nullable().default(null);
    case "list": return z.array(z.object({ id: z.string().max(60).default(""), ...shape(f.fields ?? [], strict) })).max(f.max ?? 40).default([]);
  }
}

function shape(fields: Field[], strict: boolean): Record<string, z.ZodType> {
  return Object.fromEntries(fields.map((f) => [f.name, schemaFor(f, strict)]));
}

/** Drafts may have gaps. Publishing enforces the required fields. */
export const zodFor = (fields: Field[], strict: boolean) => z.object(shape(fields, strict));

/** Every media id referenced by a record, including those inside lists. */
export function mediaIdsIn(fields: Field[], data: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const f of fields) {
    const v = data?.[f.name];
    if (f.type === "media" && typeof v === "string" && v) out.push(v);
    if (f.type === "mediaList" && Array.isArray(v)) out.push(...(v as string[]));
    if (f.type === "list" && Array.isArray(v)) for (const row of v) out.push(...mediaIdsIn(f.fields ?? [], row as Record<string, unknown>));
  }
  return [...new Set(out)];
}
