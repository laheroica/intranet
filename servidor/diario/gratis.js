// Diario sin IA y sin costo: ordena titulares con reglas fijas. No traduce, no resume ni
// analiza: muestra el título y el adelanto que publica cada medio en su canal RSS.
const { contiene } = require("../reglas");

// [palabra, etiqueta en español, cuánto sirve para los negocios de Álvaro (0 a 100)]
const TEMAS = {
  ia: [
    ["inteligencia artificial", "inteligencia artificial", 45], ["ia", "inteligencia artificial", 45], ["ai", "inteligencia artificial", 40], ["chatgpt", "chatgpt", 60], ["claude", "claude", 60], ["gemini", "gemini", 60], ["copilot", "copilot", 50],
    ["openai", "openai", 45], ["anthropic", "anthropic", 45], ["agente", "agentes de ia", 65], ["agent", "agentes de ia", 65], ["automatizacion", "automatización", 80], ["automation", "automatización", 75], ["robot", "robótica", 45], ["robotica", "robótica", 45],
    ["pyme", "pymes", 90], ["small business", "pymes", 90], ["whatsapp", "whatsapp", 80], ["marketing", "marketing", 75], ["ecommerce", "comercio electrónico", 70], ["e-commerce", "comercio electrónico", 70], ["comercio electronico", "comercio electrónico", 75],
    ["live shopping", "live shopping", 80], ["social commerce", "live shopping", 75], ["tiktok shop", "live shopping", 75], ["instagram", "redes sociales", 65], ["redes sociales", "redes sociales", 65], ["productividad", "productividad", 75], ["productivity", "productividad", 70],
    ["developer", "desarrollo", 45], ["programador", "desarrollo", 50], ["mercado libre", "comercio electrónico", 75], ["mercado pago", "pagos", 80],
  ],
  fitness: [
    ["gimnasio", "gimnasios", 80], ["gym", "gimnasios", 75], ["health club", "gimnasios", 80], ["studio", "estudios boutique", 55], ["crossfit", "crossfit", 80], ["hyrox", "hyrox", 85], ["funcional", "funcional", 65], ["functional", "funcional", 60],
    ["running", "running", 50], ["maraton", "running", 50], ["marathon", "running", 45], ["calistenia", "calistenia", 65], ["calisthenics", "calistenia", 65], ["musculacion", "musculación", 60], ["strength training", "musculación", 60], ["entrenador", "entrenadores", 65], ["personal trainer", "entrenadores", 65],
    ["retencion", "fidelización", 95], ["retention", "fidelización", 95], ["membership", "socios", 85], ["socio", "socios", 80], ["franquicia", "franquicias", 65], ["franchise", "franquicias", 60], ["wearable", "tecnología", 60], ["equipamiento", "equipamiento", 70], ["software", "software", 75], ["argentina", "argentina", 75], ["fitness", "fitness", 45],
  ],
  gastronomia: [
    ["restaurante", "restaurantes", 60], ["restaurant", "restaurantes", 55], ["gastronomia", "gastronomía", 60], ["gastronomico", "gastronomía", 65], ["bar", "bares", 65], ["hamburguesa", "hamburguesas", 80], ["burger", "hamburguesas", 65], ["pizza", "pizzas", 75], ["pizzeria", "pizzas", 80],
    ["empanada", "empanadas", 80], ["cafeteria", "cafetería", 75], ["coffee", "cafetería", 60], ["cafe", "cafetería", 60], ["cocktail", "coctelería", 65], ["coctel", "coctelería", 70], ["cocteleria", "coctelería", 75], ["cerveza", "cerveza", 70], ["beer", "cerveza", 55], ["delivery", "delivery", 85], ["reparto", "delivery", 80],
    ["menu", "carta y menú", 75], ["propina", "personal", 65], ["costo", "costos", 85], ["coste", "costos", 85], ["cost", "costos", 80], ["rentabilidad", "rentabilidad", 95], ["margen", "rentabilidad", 90], ["precio", "precios", 80], ["pricing", "precios", 80], ["loyalty", "fidelización", 85], ["fidelizacion", "fidelización", 90],
    ["reserva", "reservas", 75], ["inteligencia artificial", "inteligencia artificial", 80], ["ai", "inteligencia artificial", 70], ["ia", "inteligencia artificial", 80], ["consumo", "consumo", 80], ["argentina", "argentina", 75],
  ],
};
const NOVEDAD = ["lanza", "lanzo", "presenta", "nuevo", "nueva", "estrena", "launch", "launches", "unveils", "introduces", "new", "startup", "tendencia", "trend"];
const PESO_HECHO = ["millones", "million", "billion", "ley", "law", "estudio", "study", "report", "informe", "record", "adquiere", "acquires", "compra", "aumento", "caida", "cae", "crece", "growth", "inversion"];
// Ofertas, guías de compra, recetas y notas patrocinadas: no son noticias.
const FUERA = /(\bdeals?\b|\boff\b|% off|\bsponsored\b|patrocinad|contenido de marca|\bpromo code|\bcoupon|cup[oó]n|black friday|\bbest .* (to buy|for 20\d\d)|receta|recipe|hor[oó]scopo|\bgifts?\b|regalos|\bfrases\b|\bbromas?\b|\binocentes\b|saludos de|felicitar|[aá]rbol de navidad|quiz\b|crossword|\bshoes?\b|zapatillas|\bceo changes|podcast|newsletter|webinar)/i;

const cuentan = (texto, lista) => lista.filter(p => contiene(texto, p)).length;

// null = no es del tema
function evaluar(nota, coberturas, ajustes) {
  const todo = `${nota.titulo} ${nota.extracto}`;
  const enTitulo = TEMAS[nota.categoria].filter(t => contiene(nota.titulo, t[0]));
  const enTexto = TEMAS[nota.categoria].filter(t => contiene(todo, t[0]));
  const pedida = ajustes.prioritarias.some(p => contiene(todo, p));
  if (FUERA.test(nota.titulo) || (!enTitulo.length && !pedida && enTexto.length < 2)) return null;
  const mejores = (enTitulo.length ? enTitulo : enTexto).map(t => t[2]).sort((a, b) => b - a);
  const etiquetas = [...new Set([...enTitulo, ...enTexto].map(t => t[1]))].slice(0, 4);
  return {
    etiquetas,
    puntajes: {
      aplicabilidad: Math.min(100, (mejores[0] || 50) + 5 * (new Set(enTexto.map(t => t[1])).size - 1)) - (enTitulo.length ? 0 : 20) - (nota.idioma === "es" ? 0 : 10),
      impacto: Math.min(100, 40 + 20 * coberturas + 12 * cuentan(todo, PESO_HECHO)),
      confiabilidad: { periodismo: 75, cientifico: 85, empresa: 60 }[nota.naturaleza] || 50,
      innovacion: Math.min(100, 40 + 20 * cuentan(todo, NOVEDAD)),
    },
  };
}

// Adelanto del medio, cortado en una oración: es de ellos, por eso va corto y con su enlace.
function adelanto(texto) {
  const t = texto.replace(/\s*(The post .* appeared first on .*|La entrada .* se public[oó] primero en .*|Read (more|full article).*|\[?(…|\.\.\.)\]?)$/i, "").trim();
  const palabras = t.split(/\s+/);
  if (palabras.length <= 50) return t;
  const corto = palabras.slice(0, 50).join(" ");
  const fin = Math.max(corto.lastIndexOf(". "), corto.lastIndexOf("? "), corto.lastIndexOf("! "));
  return fin > 120 ? corto.slice(0, fin + 1) : `${corto}…`;
}

const elegirGratis = (candidatas, ajustes) => candidatas
  .map(c => ({ nota: c.nota, otras: c.otras, ...evaluar(c.nota, c.otras.length, ajustes) })).filter(c => c.puntajes);

const fichaGratis = (nota, eleccion) => ({
  titulo: nota.titulo, bajada: adelanto(nota.extracto), etiquetas: eleccion.etiquetas, subcategoria: eleccion.etiquetas[0] || "", resumen: [], puntos: [],
  importancia: "", aplicaciones: [], impacto: "", oportunidad: null, tipo: "", modo: "titular",
});

module.exports = { elegirGratis, fichaGratis, adelanto };
