import { type FetchFn, lookupProduct } from './product-lookup';

// Shapes recorded from the live Open Beauty Facts v2 API (2026-11-29).
const FOUND = {
  code: '3600542520294',
  product: {
    brands: 'Garnier',
    code: '3600542520294',
    ingredients_text: 'AQUA / WATER, ISOPROPYL PALMITATE, ETHYLHEXYL SALICYLATE, GLYCERIN',
    product_name: 'Ambre Solaire Sensitive',
  },
  status: 1,
  status_verbose: 'product found',
};
const NOT_FOUND = { code: '3600523307036', status: 0, status_verbose: 'product not found' };
const INVALID = { code: '00000000', status: 0, status_verbose: 'no code or invalid code' };
const WRONG_TYPE = {
  code: '3017620422003',
  status: 0,
  status_verbose: 'product found with a different product type: food',
};

const reply = (body: unknown, status = 200): ReturnType<FetchFn> =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: async () => body });

const withProduct = (product: Record<string, unknown>) => ({
  ...FOUND,
  product: { ...FOUND.product, ...product },
});

function fakeFetch(body: unknown, status = 200) {
  const calls: { url: string; headers?: Record<string, string> }[] = [];
  const fetchFn: FetchFn = (url, init) => {
    calls.push({ url, headers: init?.headers });
    return reply(body, status);
  };
  return { fetchFn, calls };
}

describe('lookupProduct', () => {
  it('returns the product name and ingredients for a known barcode', async () => {
    const { fetchFn } = fakeFetch(FOUND);
    expect(await lookupProduct('3600542520294', { fetchFn })).toEqual({
      status: 'found',
      name: 'Garnier Ambre Solaire Sensitive',
      ingredients: 'AQUA / WATER, ISOPROPYL PALMITATE, ETHYLHEXYL SALICYLATE, GLYCERIN',
    });
  });

  describe('product name', () => {
    const nameFor = async (product: Record<string, unknown>) => {
      const { fetchFn } = fakeFetch(withProduct(product));
      const outcome = await lookupProduct('3600542520294', { fetchFn });
      return outcome.status === 'found' ? outcome.name : 'NOT FOUND';
    };

    it('uses the brand alone when the product has no name', async () => {
      expect(await nameFor({ product_name: '' })).toBe('Garnier');
    });

    it('uses the product name alone when there is no brand', async () => {
      expect(await nameFor({ brands: undefined })).toBe('Ambre Solaire Sensitive');
    });

    it('does not repeat a brand the product name already starts with', async () => {
      expect(await nameFor({ product_name: 'garnier Ambre Solaire' })).toBe('garnier Ambre Solaire');
    });

    it('uses only the first brand when several are listed', async () => {
      expect(await nameFor({ brands: 'Garnier, L’Oréal' })).toBe('Garnier Ambre Solaire Sensitive');
    });

    it('leaves the name out when the product has neither', async () => {
      expect(await nameFor({ brands: undefined, product_name: undefined })).toBeUndefined();
    });
  });

  describe('not found', () => {
    // The real service answers an unknown barcode with HTTP 404 plus a JSON body, not with 200.
    it.each([
      ['an unknown barcode', NOT_FOUND, 404],
      ['an invalid barcode', INVALID, 200],
      ['a product of another type (food)', WRONG_TYPE, 404],
    ])('reports %s as not found', async (_label, body, httpStatus) => {
      const { fetchFn } = fakeFetch(body, httpStatus);
      expect(await lookupProduct('3600523307036', { fetchFn })).toEqual({ status: 'not_found' });
    });

    it('reports a 404 that is not the service’s own answer as failed, not as not found', async () => {
      const fetchFn: FetchFn = () =>
        Promise.resolve({
          ok: false,
          status: 404,
          json: async () => {
            throw new SyntaxError('Unexpected token <');
          },
        });
      expect(await lookupProduct('3600523307036', { fetchFn })).toEqual({ status: 'failed' });
    });

    it.each([
      ['an empty ingredient list', ''],
      ['a blank ingredient list', '  \n '],
      ['a missing ingredient list', undefined],
    ])('reports a product with %s as not found, since there is nothing to rate', async (_label, text) => {
      const { fetchFn } = fakeFetch(withProduct({ ingredients_text: text }));
      expect(await lookupProduct('3600542520294', { fetchFn })).toEqual({ status: 'not_found' });
    });

    it('never calls the network for something that is not a barcode', async () => {
      const { fetchFn, calls } = fakeFetch(FOUND);
      expect(await lookupProduct('hello', { fetchFn })).toEqual({ status: 'not_found' });
      expect(await lookupProduct('', { fetchFn })).toEqual({ status: 'not_found' });
      expect(calls).toHaveLength(0);
    });
  });

  describe('the request', () => {
    it('asks only for the fields it needs, and identifies the app', async () => {
      const { fetchFn, calls } = fakeFetch(FOUND);
      await lookupProduct('3600542520294', { fetchFn });
      expect(calls).toHaveLength(1);
      const url = new URL(calls[0].url);
      expect(url.origin + url.pathname).toBe(
        'https://world.openbeautyfacts.org/api/v2/product/3600542520294.json',
      );
      expect(url.searchParams.get('fields')).toBe('code,product_name,brands,ingredients_text');
      expect(calls[0].headers?.['User-Agent']).toMatch(/^NemoKnows\//);
    });

    it('pads a 12-digit UPC-A to the 13 digits the database stores', async () => {
      const { fetchFn, calls } = fakeFetch(FOUND);
      await lookupProduct('036000291452', { fetchFn });
      expect(calls[0].url).toContain('/product/0036000291452.json');
    });

    it('keeps an 8-digit EAN-8 or UPC-E as is', async () => {
      const { fetchFn, calls } = fakeFetch(FOUND);
      await lookupProduct('73513537', { fetchFn });
      expect(calls[0].url).toContain('/product/73513537.json');
    });
  });

  describe('failures', () => {
    it('reports offline when the request cannot reach the server', async () => {
      const fetchFn: FetchFn = () => Promise.reject(new TypeError('Network request failed'));
      expect(await lookupProduct('3600542520294', { fetchFn })).toEqual({ status: 'offline' });
    });

    it('reports failed on a server error', async () => {
      const { fetchFn } = fakeFetch({}, 503);
      expect(await lookupProduct('3600542520294', { fetchFn })).toEqual({ status: 'failed' });
    });

    it('reports failed when the answer is not what we expect', async () => {
      const { fetchFn } = fakeFetch('<html>oops</html>');
      expect(await lookupProduct('3600542520294', { fetchFn })).toEqual({ status: 'failed' });
    });

    it('reports failed when the body is not JSON', async () => {
      const fetchFn: FetchFn = () =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => {
            throw new SyntaxError('Unexpected token <');
          },
        });
      expect(await lookupProduct('3600542520294', { fetchFn })).toEqual({ status: 'failed' });
    });

    it('reports failed, not offline, when the request times out', async () => {
      const fetchFn: FetchFn = () =>
        Promise.reject(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
      expect(await lookupProduct('3600542520294', { fetchFn })).toEqual({ status: 'failed' });
    });
  });
});
