import { plain, spread } from './text';

interface Template {
  id: string;
  label: string;
  match: RegExp;
  steps: readonly string[];
}

/** Hand-written breakdowns for the kinds of task people actually put off. */
const TEMPLATES: readonly Template[] = [
  {
    id: 'lavar',
    label: 'lavar',
    match: /\b(lavar|loza|platos|fregar|lavadora|tender|colada)\b/,
    steps: [
      'Junta todo lo sucio en un solo sitio',
      'Llena el fregadero o carga la máquina',
      'Lava o pon en marcha la primera tanda',
      'Pon una alarma para cuando termine',
      'Seca o tiende',
      'Guarda lo limpio en su sitio',
    ],
  },
  {
    id: 'limpiar',
    label: 'limpiar y ordenar',
    match: /\b(limpi\w*|orden\w*|recog\w*|organiz\w*|habitacion|cuarto|cueva|casa|escritorio|armario)\b/,
    steps: [
      'Pon música o un podcast',
      'Coge una bolsa y tira lo que sea basura evidente',
      'Lleva platos y vasos a la cocina',
      'Junta la ropa: la sucia al cesto, la limpia sobre la cama',
      'Devuelve a su sitio las cosas que ya tienen sitio',
      'Despeja una sola superficie',
      'Pasa un paño por esa superficie',
      'Barre o aspira solo el centro',
      'Saca la bolsa de basura',
    ],
  },
  {
    id: 'estudiar',
    label: 'estudiar',
    match: /\b(estudi\w*|repas\w*|examen|parcial|apuntes|leer|tema|capitulo)\b/,
    steps: [
      'Deja el móvil en otra habitación',
      'Abre los apuntes por el tema que toca',
      'Escribe en un papel los 3 puntos que entran seguro',
      'Lee el primer punto durante 10 minutos',
      'Cierra los apuntes y explica ese punto en voz alta',
      'Haz un ejercicio o una pregunta de ese punto',
      'Marca lo que no entendiste',
      'Descansa 5 minutos de pie',
      'Repite con el siguiente punto',
    ],
  },
  {
    id: 'escribir',
    label: 'escribir',
    match: /\b(escrib\w*|redact\w*|ensayo|informe|presentacion|documento|articulo|tesis|trabajo)\b/,
    steps: [
      'Abre un documento en blanco y ponle título',
      'Escribe 3 ideas sueltas, mal escritas a propósito',
      'Ordena esas ideas en un esquema',
      'Escribe el primer párrafo sin corregir nada',
      'Desarrolla la primera idea',
      'Desarrolla las demás ideas',
      'Escribe un cierre de dos frases',
      'Léelo una vez en voz alta y corrige',
      'Envíalo o guárdalo donde toca',
    ],
  },
  {
    id: 'contactar',
    label: 'llamar o escribir a alguien',
    match: /\b(llam\w*|correo|email|mail|mensaje|respond\w*|contest\w*|cita|dentista|medico)\b/,
    steps: [
      'Busca el número o la dirección',
      'Escribe en una nota, en una frase, qué necesitas decir',
      'Anota los datos que te pueden pedir',
      'Haz la llamada o envía el mensaje ahora',
      'Apunta lo que te respondieron',
      'Pon un recordatorio si queda algo pendiente',
    ],
  },
  {
    id: 'comprar',
    label: 'hacer la compra',
    match: /\b(compr\w*|supermercado|mercado|tienda)\b/,
    steps: [
      'Mira la nevera y la despensa 2 minutos',
      'Escribe la lista en el móvil',
      'Coge bolsas, llaves y cartera',
      'Ve a la tienda',
      'Compra solo lo de la lista',
      'Guarda primero lo que va a la nevera',
      'Guarda el resto',
    ],
  },
  {
    id: 'papeleo',
    label: 'papeleo y pagos',
    match: /\b(pag\w*|factura|banco|impuesto\w*|declaracion|finanzas|papeleo|tramite|formulario|renta|monedas)\b/,
    steps: [
      'Busca el papel, el correo o la web del trámite',
      'Ten a mano tu documento y los datos del banco',
      'Abre la web o la app',
      'Rellena solo la primera pantalla',
      'Termina el resto de pantallas',
      'Guarda o haz captura del comprobante',
      'Archiva el papel o el correo',
    ],
  },
  {
    id: 'cocinar',
    label: 'cocinar',
    match: /\b(cocin\w*|comida|cena|almuerzo|desayuno|receta)\b/,
    steps: [
      'Decide el plato: el más fácil que te apetezca',
      'Saca todos los ingredientes a la encimera',
      'Saca la sartén u olla y los utensilios',
      'Lava y corta lo que haga falta',
      'Cocina siguiendo el orden de la receta',
      'Sirve el plato',
      'Deja los cacharros en remojo',
    ],
  },
  {
    id: 'ejercicio',
    label: 'hacer ejercicio',
    match: /\b(ejercicio|entren\w*|gimnasio|correr|caminar|yoga|deporte)\b/,
    steps: [
      'Ponte la ropa y las zapatillas',
      'Llena una botella de agua',
      'Sal por la puerta o despeja un espacio',
      'Calienta 3 minutos',
      'Haz los primeros 5 minutos',
      'Sigue hasta completar lo que te propusiste',
      'Estira 2 minutos',
      'Dúchate',
    ],
  },
];

const genericSteps = (task: string): string[] => [
  `Escribe en una frase cómo se ve «${task}» cuando esté terminado`,
  `Reúne lo que necesitas para «${task}»`,
  'Haz el primer gesto físico: abrir, coger o ir al sitio',
  `Trabaja 10 minutos seguidos en «${task}»`,
  'Apunta qué falta',
  'Haz el siguiente trozo de 10 minutos',
  'Deja preparado lo que toca después',
];

const microSteps = (step: string): string[] => [
  'Ve al sitio donde se hace',
  'Ten en la mano lo que necesitas',
  `Haz solo los 2 primeros minutos de «${step}»`,
  `Termina «${step}»`,
];

const COUNT_BY_LEVEL = [3, 4, 5, 7, 99];

export interface LocalSplit {
  steps: string[];
  /** Human label of the matched template, or null when nothing matched. */
  kind: string | null;
}

/**
 * Breaks a task down without AI. `level` is the "picante" 1–5 (more = smaller
 * pieces). `isSubStep` is true when splitting a step that is already a piece.
 */
export function splitLocal(task: string, level: number, isSubStep = false): LocalSplit {
  const count = COUNT_BY_LEVEL[Math.min(5, Math.max(1, Math.round(level))) - 1] ?? 5;
  if (isSubStep) {
    return { steps: spread(microSteps(task), Math.min(4, Math.max(2, count - 1))), kind: null };
  }
  const p = plain(task);
  const tpl = TEMPLATES.find((t) => t.match.test(p));
  if (tpl) return { steps: spread(tpl.steps, count), kind: tpl.label };
  return { steps: spread(genericSteps(task), count), kind: null };
}
