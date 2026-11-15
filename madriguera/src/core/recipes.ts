import { plain } from './text';

export type Energy = 1 | 2 | 3;

interface Ingredient {
  name: string;
  match: RegExp;
}

interface Recipe {
  name: string;
  minutes: number;
  energy: Energy;
  needs: readonly Ingredient[];
  steps: readonly string[];
  tip: string;
}

const I = (name: string, match: RegExp): Ingredient => ({ name, match });
const huevo = I('huevos', /\bhuevos?\b/);
const arroz = I('arroz', /\barroz\b/);
const pasta = I('pasta', /\b(pasta|espaguetis?|macarrones|fideos)\b/);
const queso = I('queso', /\bquesos?\b/);
const pan = I('pan', /\b(pan|tostadas?)\b/);
const tomate = I('tomate', /\btomates?\b/);
const cebolla = I('cebolla', /\bcebollas?\b/);
const ajo = I('ajo', /\bajos?\b/);
const atun = I('atún', /\batun\b/);
const tortilla = I('tortillas o arepas', /\b(tortillas?|arepas?|wraps?)\b/);
const avena = I('avena', /\bavena\b/);
const leche = I('leche', /\b(leche|yogur\w*)\b/);
const fruta = I('fruta', /\b(fruta|banan[ao]s?|platanos?|manzanas?|fresas?)\b/);
const papa = I('papas', /\b(papas?|patatas?)\b/);
const aguacate = I('aguacate', /\b(aguacates?|palta)\b/);
const lentejas = I('lentejas o garbanzos de bote', /\b(lentejas|garbanzos|frijoles)\b/);
const verdura = I('alguna verdura', /\b(verduras?|zanahorias?|pimientos?|calabacin|espinacas?|brocoli)\b/);

const RECIPES: readonly Recipe[] = [
  {
    name: 'Tortilla francesa con queso',
    minutes: 8,
    energy: 1,
    needs: [huevo, queso],
    steps: ['Bate 2 huevos con sal en un vaso', 'Calienta una sartén con un poco de aceite', 'Echa el huevo y, cuando cuaje por abajo, pon el queso', 'Dobla por la mitad y sirve'],
    tip: 'Come directamente de la sartén: un plato menos que fregar.',
  },
  {
    name: 'Sándwich caliente de queso',
    minutes: 7,
    energy: 1,
    needs: [pan, queso],
    steps: ['Pon queso entre dos rebanadas de pan', 'Tuesta en la sartén 2 minutos por cada lado', 'Corta por la mitad'],
    tip: 'Si tienes tomate, una rodaja dentro lo mejora mucho.',
  },
  {
    name: 'Quesadilla',
    minutes: 6,
    energy: 1,
    needs: [tortilla, queso],
    steps: ['Pon queso sobre media tortilla y dóblala', 'Caliéntala en la sartén hasta que el queso se funda', 'Dale la vuelta una vez y sirve'],
    tip: 'Vale cualquier sobra dentro: atún, huevo o verduras.',
  },
  {
    name: 'Tostadas con aguacate',
    minutes: 5,
    energy: 1,
    needs: [pan, aguacate],
    steps: ['Tuesta el pan', 'Aplasta el aguacate encima con un tenedor', 'Añade sal y un chorrito de aceite'],
    tip: 'Con un huevo encima ya es una comida completa.',
  },
  {
    name: 'Avena con fruta',
    minutes: 5,
    energy: 1,
    needs: [avena, leche, fruta],
    steps: ['Mezcla avena y leche en un bol', 'Calienta 2 minutos en el microondas', 'Corta la fruta encima'],
    tip: 'Sirve igual de cena cuando no puedes con nada más.',
  },
  {
    name: 'Papas al microondas con queso',
    minutes: 12,
    energy: 1,
    needs: [papa, queso],
    steps: ['Lava las papas y pínchalas con un tenedor', 'Microondas 8 minutos, dándoles la vuelta a la mitad', 'Ábrelas, pon queso y sal, y 1 minuto más'],
    tip: 'No hace falta pelarlas.',
  },
  {
    name: 'Ensalada de atún y tomate',
    minutes: 6,
    energy: 1,
    needs: [atun, tomate],
    steps: ['Corta el tomate en trozos', 'Añade el atún escurrido', 'Aliña con aceite y sal y mezcla'],
    tip: 'Con pan o arroz que haya sobrado, llena más.',
  },
  {
    name: 'Arroz con huevo frito',
    minutes: 20,
    energy: 2,
    needs: [arroz, huevo],
    steps: ['Hierve el arroz con sal (doble de agua que de arroz) unos 15 minutos', 'Mientras, fríe un huevo', 'Sirve el arroz con el huevo encima'],
    tip: 'Haz arroz de más: mañana solo tendrás que calentarlo.',
  },
  {
    name: 'Pasta con ajo y aceite',
    minutes: 15,
    energy: 2,
    needs: [pasta, ajo],
    steps: ['Hierve la pasta con sal el tiempo que diga el paquete', 'Dora el ajo en láminas con aceite, a fuego bajo', 'Escurre la pasta y mézclala con el ajo y el aceite'],
    tip: 'Guarda medio vaso del agua de cocción para que no quede seca.',
  },
  {
    name: 'Pasta con tomate',
    minutes: 18,
    energy: 2,
    needs: [pasta, tomate],
    steps: ['Hierve la pasta con sal', 'Corta el tomate y cocínalo 8 minutos con aceite y sal', 'Mezcla la pasta con el tomate'],
    tip: 'Si tienes queso, rállalo por encima.',
  },
  {
    name: 'Huevos revueltos con tomate y cebolla',
    minutes: 12,
    energy: 2,
    needs: [huevo, tomate, cebolla],
    steps: ['Pica la cebolla y el tomate', 'Sofríelos 5 minutos con aceite y sal', 'Añade los huevos y remueve hasta que cuajen'],
    tip: 'Se come con pan, arepa o arroz.',
  },
  {
    name: 'Lentejas rápidas de bote',
    minutes: 15,
    energy: 2,
    needs: [lentejas, cebolla],
    steps: ['Sofríe cebolla picada con aceite', 'Añade las legumbres escurridas y medio vaso de agua', 'Cocina 8 minutos con sal'],
    tip: 'Un huevo cocido encima lo convierte en plato único.',
  },
  {
    name: 'Arroz salteado con verduras y huevo',
    minutes: 30,
    energy: 3,
    needs: [arroz, verdura, huevo, cebolla],
    steps: ['Cuece el arroz y déjalo escurrir', 'Pica la cebolla y las verduras y saltéalas 6 minutos', 'Añade el arroz y saltea 3 minutos más', 'Haz un hueco, cuaja el huevo y mézclalo todo'],
    tip: 'Queda mejor con arroz del día anterior.',
  },
];

export interface RecipeSuggestion {
  name: string;
  minutes: number;
  steps: string[];
  tip: string;
  /** Ingredients the recipe needs that the user did not mention. */
  missing: string[];
}

/** Picks the built-in recipe that best fits what the user has. No AI. */
export function cookLocal(ingredients: string, energy: Energy): RecipeSuggestion | null {
  const p = plain(ingredients);
  let best: { recipe: Recipe; have: number; missing: string[] } | null = null;
  for (const recipe of RECIPES) {
    if (recipe.energy > energy) continue;
    const missing = recipe.needs.filter((n) => !n.match.test(p)).map((n) => n.name);
    const have = recipe.needs.length - missing.length;
    if (have === 0) continue;
    const better =
      !best ||
      missing.length < best.missing.length ||
      (missing.length === best.missing.length && have > best.have);
    if (better) best = { recipe, have, missing };
  }
  if (!best || best.missing.length > 1) return null;
  const { recipe, missing } = best;
  return { name: recipe.name, minutes: recipe.minutes, steps: [...recipe.steps], tip: recipe.tip, missing };
}
