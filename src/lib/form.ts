import { z } from "zod";
import { UserError, type State } from "./errors";
import { cities } from "./format";

/** Wraps a form action: problems the person can fix come back as a message, everything else is a real error. */
export const safe = (fn: (fd: FormData) => Promise<State | void>) =>
  async (_prev: State, fd: FormData): Promise<State> => {
    try {
      return (await fn(fd)) ?? null;
    } catch (e) {
      if (e instanceof UserError) return { error: e.message };
      throw e;
    }
  };
const texts = (fd: FormData) => Object.fromEntries([...fd].filter(([, v]) => typeof v === "string"));
function result<T>(r: z.ZodSafeParseResult<T>) {
  if (!r.success) throw new UserError(r.error.issues[0].message);
  return r.data;
}
export const parse = <T extends z.ZodType>(schema: T, fd: FormData): z.output<T> => result(schema.safeParse(texts(fd)));
/** For a form with a rule that has to ask the database. */
export const parseAsync = async <T extends z.ZodType>(schema: T, fd: FormData): Promise<z.output<T>> => result(await schema.safeParseAsync(texts(fd)));
export const f = {
  text: (label: string, max: number, min = 1) =>
    z.string(`${label} is missing.`).trim().min(min, min > 1 ? `${label} needs at least ${min} characters.` : `${label} is missing.`).max(max, `${label} can have at most ${max} characters.`),
  optional: (label: string, max: number) => z.string().trim().max(max, `${label} can have at most ${max} characters.`).default(""),
  int: (label: string, min: number, max: number) =>
    z.coerce.number(`${label} must be a number.`).int(`${label} must be a whole number.`).min(min, `${label} must be at least ${min}.`).max(max, `${label} can be at most ${max.toLocaleString("en-US")}.`),
  id: z.coerce.number().int().positive(),
  uuid: z.uuid(),
  check: z.string().optional().transform((v) => v === "on"),
  email: z.string("Email is missing.").trim().toLowerCase().max(200).pipe(z.email("Enter a valid email address.")),
  password: z.string("Password is missing.").min(10, "Use at least 10 characters for the password.").max(200),
  phone: z.string().transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+92|0092)/, "0")).pipe(z.string().regex(/^03\d{9}$/, "Enter a mobile number like 0300 1234567.")),
  city: z.enum(cities, "Choose your city."),
};
