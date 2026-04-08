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

export const searchByBarcode = async (barcode: string): Promise<Food | null> => {
  const url = `https://world.openfoodfacts.org/api/v0/product/${barcode}.json`;
  
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'MacrosFTO - Android - 1.0.0',
        'Accept': 'application/json',
      }
    });

    if (!response.ok) return null;

    const data = await response.json();
    if (data.status !== 1 || !data.product) return null;

    const p = data.product as OFFProduct;
    if (!p.nutriments) p.nutriments = {}; // Fallback if no macros
    
    // Provide fallback for missing name
    const productName = p.product_name || p.brands || 'Produto Desconhecido';
    
    // Convert to our format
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
  } catch (err) {
    console.error('Error fetching barcode:', err);
    return null;
  }
};

export const searchOpenFoodFacts = async (query: string, signal?: AbortSignal): Promise<Food[]> => {
  if (!query || query.length < 3) return [];

  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
    query
  )}&search_simple=1&action=process&json=1&page_size=20&cc=br&lc=pt&fields=product_name,brands,nutriments,_id,image_front_small_url,serving_quantity,serving_size`;

  try {
    const response = await fetch(url, {
      signal, // Attach the abort signal
      headers: {
        'User-Agent': 'MacrosFTO - Android - 1.0.0',
        'Accept': 'application/json',
      }
    });

    if (!response.ok) {
      if (response.status !== 404) {
         console.warn(`Open Food Facts returned status ${response.status} for query "${query}"`);
      }
      return [];
    }

    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      console.warn('Open Food Facts returned non-JSON response');
      return [];
    }

    const data = await response.json();

    if (!data.products) return [];

    return data.products
      .filter((p: OFFProduct) => {
        // Basic validation that it has nutrient data
        return (
          p.product_name &&
          p.nutriments &&
          (p.nutriments['energy-kcal_100g'] !== undefined || p.nutriments.proteins_100g !== undefined)
        );
      })
      .map((p: OFFProduct) => ({
        id: `off-${p._id}`,
        name: `${p.product_name}${p.brands ? ` - ${p.brands}` : ''}`,
        calories: Math.round(p.nutriments['energy-kcal_100g'] || 0),
        protein:  Number((p.nutriments.proteins_100g || 0).toFixed(1)),
        carbs:    Number((p.nutriments.carbohydrates_100g || 0).toFixed(1)),
        fat:      Number((p.nutriments.fat_100g || 0).toFixed(1)),
        image:    p.image_front_small_url,
        servingSize: p.serving_quantity ? Number(p.serving_quantity) : undefined,
        servingUnit: p.serving_size ? p.serving_size.replace(/[0-9.\s]/g, '') || 'g' : 'g',
      }));
  } catch (error: any) {
    if (error.name === 'AbortError') {
      // Ignore abort errors as they are intentional
      return [];
    }
    console.error('Error fetching Open Food Facts:', error);
    return [];
  }
};
