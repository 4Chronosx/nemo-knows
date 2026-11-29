/** What a barcode lookup came back with. */
export type ProductOutcome =
  | { status: 'found'; name?: string; ingredients: string }
  /** No usable product: unknown or invalid barcode, another product type, or no ingredient list. */
  | { status: 'not_found' }
  | { status: 'offline' }
  | { status: 'failed' };

/** The slice of `fetch` this module uses, so tests can stand in for the network. */
export type FetchFn = (
  url: string,
  init?: { headers?: Record<string, string>; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export interface LookupOptions {
  fetchFn?: FetchFn;
  signal?: AbortSignal;
  timeoutMs?: number;
}

const ENDPOINT = 'https://world.openbeautyfacts.org/api/v2/product';
const FIELDS = 'code,product_name,brands,ingredients_text';
// Open Beauty Facts asks apps to identify themselves. No personal details here.
const USER_AGENT = 'NemoKnows/1.0';
export const DEFAULT_TIMEOUT_MS = 8000;

/** EAN-8 / UPC-E (8 digits), UPC-A (12), EAN-13 (13). UPC-A is stored as EAN-13 with a leading 0. */
function normalizeBarcode(raw: string): string | null {
  const code = raw.trim();
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(code)) return null;
  return code.length === 12 ? `0${code}` : code;
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** "Garnier" + "Ambre Solaire" → "Garnier Ambre Solaire", without repeating a brand the name already starts with. */
function productName(product: Record<string, unknown>): string | undefined {
  const brand = text(product.brands).split(',')[0].trim();
  const name = text(product.product_name);
  if (!brand) return name || undefined;
  if (!name) return brand;
  return name.toLowerCase().startsWith(brand.toLowerCase()) ? name : `${brand} ${name}`;
}

/**
 * Looks a scanned barcode up in Open Beauty Facts. Call it once per real scan:
 * the service asks for exactly that. The request goes straight from the phone.
 */
export async function lookupProduct(
  barcode: string,
  { fetchFn = fetch as FetchFn, signal, timeoutMs = DEFAULT_TIMEOUT_MS }: LookupOptions = {},
): Promise<ProductOutcome> {
  const code = normalizeBarcode(barcode);
  if (!code) return { status: 'not_found' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const forwardAbort = () => controller.abort();
  signal?.addEventListener('abort', forwardAbort);
  if (signal?.aborted) controller.abort();

  try {
    const response = await fetchFn(`${ENDPOINT}/${code}.json?fields=${FIELDS}`, {
      headers: { 'User-Agent': USER_AGENT },
      signal: controller.signal,
    });
    // An unknown barcode comes back as HTTP 404 with a JSON body saying so, so a 404 is read, not rejected.
    // If that body isn't JSON, json() throws and it lands in `failed` below.
    if (!response.ok && response.status !== 404) return { status: 'failed' };

    const body = await response.json();
    if (typeof body !== 'object' || body === null) return { status: 'failed' };
    const { status, product } = body as { status?: unknown; product?: unknown };

    if (status === 0) return { status: 'not_found' };
    if (status !== 1 || typeof product !== 'object' || product === null) return { status: 'failed' };

    const ingredients = text((product as Record<string, unknown>).ingredients_text);
    if (!ingredients) return { status: 'not_found' };

    const name = productName(product as Record<string, unknown>);
    return { status: 'found', ...(name && { name }), ingredients };
  } catch (error) {
    // fetch rejects with a TypeError when the request never reached a server.
    return { status: error instanceof TypeError ? 'offline' : 'failed' };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}
