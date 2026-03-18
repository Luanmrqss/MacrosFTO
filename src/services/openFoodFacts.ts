import { Food } from '../context/MacrosContext';

interface OFFProduct {
  _id: string;
  product_name: string;
  brands?: string;
  image_front_small_url?: string;
  nutriments: {
    'energy-kcal_100g'?: number;
    proteins_100g?: number;
    carbohydrates_100g?: number;
    fat_100g?: number;
  };
}

export const searchOpenFoodFacts = async (query: string): Promise<Food[]> => {
  if (!query || query.length < 3) return [];

  // Narrow down search for food, filter for Brazil (preference), limit results for speed
  const url = `https://br.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
    query
  )}&search_simple=1&action=process&json=1&page_size=20&fields=product_name,brands,nutriments,_id,image_front_small_url`;

  try {
    const response = await fetch(url);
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
      }));
  } catch (error) {
    console.error('Error fetching Open Food Facts:', error);
    return [];
  }
};
