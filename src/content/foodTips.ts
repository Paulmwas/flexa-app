/**
 * Food tips (research/B-habits-food.md §4, rules 19–22). Off by default.
 * - Always suggest ADDING a food. Never cutting foods, skipping meals or counting anything.
 * - Kenyan foods, from Kenya's 2017 food-based dietary guidelines.
 * - Protein amounts only in the optional "learn more" view, as rough examples, never a target.
 * - If the user was told to limit protein, protein tips are hidden.
 */
export type FoodTip = { id: string; text: string; protein: boolean };

export const foodTips: FoodTip[] = [
  { id: 'eggs_mala_githeri', protein: true, text: 'Eggs, mala or leftover githeri make a good breakfast after a session.' },
  { id: 'milk_yoghurt', protein: true, text: 'Add a cup of milk, mala or yoghurt to your day. It is an easy way to add protein.' },
  { id: 'ndengu_chapati', protein: true, text: 'Ndengu or beans with chapati or ugali is a classic pairing that gives good protein.' },
  { id: 'omena', protein: true, text: 'A small portion of omena in a stew adds a lot of protein.' },
  { id: 'groundnuts', protein: true, text: 'A handful of groundnuts makes a good snack between meals.' },
  { id: 'protein_each_meal', protein: true, text: 'Try adding a protein food to each meal: eggs, beans, fish, chicken, milk or ndengu.' },
  { id: 'greens', protein: false, text: 'Add sukuma wiki, terere or managu to a meal for fibre and minerals.' },
  { id: 'fruit', protein: false, text: 'Add a fruit to your day: banana, mango, pawpaw or orange.' },
  { id: 'water', protein: false, text: 'Keep a glass of water near where you train, and drink it afterwards.' },
  { id: 'whole_grain', protein: false, text: 'Whole-maize ugali or brown chapati adds fibre to a meal you already enjoy.' },
  { id: 'avocado', protein: false, text: 'Half an avocado with breakfast adds healthy fats.' },
];

/** Rough examples for the optional "learn more" view. Kenya Food Composition Tables 2018; portions are estimates. */
export const proteinExamples: { food: string; grams: number }[] = [
  { food: '2 boiled eggs', grams: 13 },
  { food: '1 cup of milk', grams: 10 },
  { food: '1 cup of mala', grams: 7 },
  { food: '1 cup of cooked ndengu', grams: 18 },
  { food: '1 plate of githeri', grams: 20 },
  { food: '1 bowl of omena stew', grams: 18 },
  { food: '1 tilapia fillet', grams: 20 },
  { food: '1 piece of chicken', grams: 24 },
  { food: 'A small handful of groundnuts', grams: 6 },
];

/** One tip for the day, the same all day, rotating through the list. */
export function tipFor(date: string, limitProtein: boolean): FoodTip {
  const pool = limitProtein ? foodTips.filter((t) => !t.protein) : foodTips;
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  return pool[((day % pool.length) + pool.length) % pool.length];
}
