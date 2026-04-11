import { Food } from '../context/MacrosContext';

interface OFFProduct {
  _id: string;
  product_name: string;
  brands?: string;
  image_front_small_url?: string;
  serving_quantity?: string | number;
  serving_size?: string;
  nutriments: {
    'energy-kcal_100g'?: number;
    proteins_100g?: number;
    carbohydrates_100g?: number;
    fat_100g?: number;
  };
}

// ─────────────────────────────────────────────
// Error Classification
// ─────────────────────────────────────────────
export type SearchError = 'network' | 'timeout' | 'server' | 'unknown' | null;

export function classifyError(err: unknown): SearchError {
  if (!err || typeof err !== 'object') return 'unknown';
  const e = err as any;
  if (e.name === 'AbortError') return null; // intentional — not an error
  if (e.name === 'TypeError' && e.message?.includes('Network request failed')) return 'network';
  if (e.name === 'TimeoutError' || e.message?.includes('timeout')) return 'timeout';
  return 'unknown';
}

export function errorMessage(type: SearchError): string {
  switch (type) {
    case 'network':  return 'Sem conexão. Verifique sua internet.';
    case 'timeout':  return 'A busca demorou muito. Tente novamente.';
    case 'server':   return 'Serviço temporariamente indisponível.';
    default:         return 'Erro inesperado. Tente novamente.';
  }
}

// ─────────────────────────────────────────────
// Retry helper (skips AbortError)
// ─────────────────────────────────────────────
async function fetchWithRetry(
  url: string,
  options: RequestInit,
  retries = 2,
  delayMs = 1000,
): Promise<Response> {
  try {
    return await fetch(url, options);
  } catch (err: any) {
    // Never retry intentional aborts
    if (err.name === 'AbortError') throw err;
    if (retries <= 0) throw err;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return fetchWithRetry(url, options, retries - 1, delayMs);
  }
}

// ─────────────────────────────────────────────
// Product mapper
// ─────────────────────────────────────────────
function mapProduct(p: OFFProduct): Food {
  const productName = p.product_name || p.brands || 'Produto Desconhecido';
  return {
    id: `off-${p._id}`,
    name: `${productName}${p.brands && p.product_name ? ` - ${p.brands}` : ''}`,
    calories: Math.round(p.nutriments['energy-kcal_100g'] || 0),
    protein:  Number((p.nutriments.proteins_100g || 0).toFixed(1)),
    carbs:    Number((p.nutriments.carbohydrates_100g || 0).toFixed(1)),
    fat:      Number((p.nutriments.fat_100g || 0).toFixed(1)),
    image:    p.image_front_small_url,
    servingSize: p.serving_quantity ? Number(p.serving_quantity) : undefined,
    servingUnit: p.serving_size ? p.serving_size.replace(/[0-9.\s]/g, '') || 'g' : 'g',
  };
}

// ─────────────────────────────────────────────
// Barcode search (no retry — one-shot UX)
// ─────────────────────────────────────────────
export const searchByBarcode = async (barcode: string): Promise<Food | null> => {
  const url = `https://world.openfoodfacts.org/api/v0/product/${barcode}.json`;

  try {
    const response = await fetchWithRetry(url, {
      headers: {
        'User-Agent': 'MacrosFTO - Android - 1.0.0',
        'Accept': 'application/json',
      },
    });

    if (!response.ok) return null;

    const data = await response.json();
    if (data.status !== 1 || !data.product) return null;

    const p = data.product as OFFProduct;
    if (!p.nutriments) p.nutriments = {};

    return mapProduct(p);
  } catch (err) {
    console.error('Error fetching barcode:', err);
    return null;
  }
};

// ─────────────────────────────────────────────
// Text search — returns results + typed error
// ─────────────────────────────────────────────
export interface SearchResult {
  results: Food[];
  error: SearchError;
}

export const searchOpenFoodFacts = async (
  query: string,
  signal?: AbortSignal,
): Promise<SearchResult> => {
  if (!query || query.length < 3) return { results: [], error: null };

  const url =
    `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}` +
    `&search_simple=1&action=process&json=1&page_size=20&cc=br&lc=pt` +
    `&fields=product_name,brands,nutriments,_id,image_front_small_url,serving_quantity,serving_size`;

  try {
    const response = await fetchWithRetry(url, {
      signal,
      headers: {
        'User-Agent': 'MacrosFTO - Android - 1.0.0',
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      const errorType: SearchError = response.status >= 500 ? 'server' : 'unknown';
      if (response.status !== 404) {
        console.warn(`Open Food Facts returned ${response.status} for "${query}"`);
      }
      return { results: [], error: errorType };
    }

    const contentType = response.headers.get('content-type');
    if (!contentType?.includes('application/json')) {
      console.warn('Open Food Facts returned non-JSON response');
      return { results: [], error: 'server' };
    }

    const data = await response.json();
    if (!data.products) return { results: [], error: null };

    const results: Food[] = data.products
      .filter((p: OFFProduct) =>
        p.product_name &&
        p.nutriments &&
        (p.nutriments['energy-kcal_100g'] !== undefined ||
          p.nutriments.proteins_100g !== undefined),
      )
      .map(mapProduct);

    return { results, error: null };
  } catch (err: any) {
    if (err.name === 'AbortError') {
      return { results: [], error: null }; // intentional, not a real error
    }
    const errorType = classifyError(err);
    console.error('Error fetching Open Food Facts:', err);
    return { results: [], error: errorType };
  }
};
