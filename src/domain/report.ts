// Product reports are kept on the device only: no account, no server, no moderation. A report
// is a note that a product or ingredient is missing, and the list is a prototype of what a
// community list could be.

export interface Report {
  id: string;
  productName: string;
  /** The ingredient list as typed, one string. */
  ingredients: string;
  /** Confirmations, counting the person who sent it. */
  votes: number;
  /** True once this person has confirmed it. One vote per report. */
  confirmed: boolean;
  /** ISO time. */
  createdAt: string;
}

export type ReportCheck =
  | { ok: true; productName: string; ingredients: string }
  | { ok: false; message: string };

/** Trims the form and says what is missing, in words a person can act on. */
export function validateReport(productName: string, ingredients: string): ReportCheck {
  const name = productName.trim();
  const list = ingredients.trim();
  if (!name && !list) return { ok: false, message: 'Add a product name and its ingredients first.' };
  if (!name) return { ok: false, message: 'Add the product name first.' };
  if (!list) return { ok: false, message: 'Add the ingredient list first.' };
  return { ok: true, productName: name, ingredients: list };
}

/** A new report. The sender's own confirmation is the first vote. */
export function newReport(
  id: string,
  productName: string,
  ingredients: string,
  now: Date = new Date(),
): Report {
  return { id, productName, ingredients, votes: 1, confirmed: false, createdAt: now.toISOString() };
}

/** Adds this person's vote. Voting twice returns the same report. */
export function confirmReport(report: Report): Report {
  return report.confirmed ? report : { ...report, votes: report.votes + 1, confirmed: true };
}

/** A route parameter is a string, or a list when repeated. Takes the first. */
function firstParam(value: unknown): string {
  const first: unknown = Array.isArray(value) ? value[0] : value;
  return typeof first === 'string' ? first : '';
}

/** What the report form starts with, read from the route parameters. */
export interface ReportPrefill {
  productName: string;
  ingredients: string;
}

export function parseReportPrefill(params: { product?: unknown; unknown?: unknown }): ReportPrefill {
  return { productName: firstParam(params.product), ingredients: firstParam(params.unknown) };
}

/** The route parameters that open the report form with these unknown ingredients filled in. */
export function reportPrefillParams(
  productName: string | undefined,
  unknownNames: readonly string[],
): { product: string; unknown: string; n: string } {
  return {
    product: productName ?? '',
    unknown: unknownNames.join(', '),
    // Changes with every request, so asking twice for the same product still refills the form.
    n: String(Date.now()),
  };
}
