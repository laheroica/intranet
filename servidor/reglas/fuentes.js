// Canales RSS que publica cada medio. Para sumar una fuente alcanza con agregar un renglón.
// naturaleza: periodismo | empresa (comunicación propia) | cientifico
const f = (categoria, medio, url, naturaleza = "periodismo") => ({ categoria, medio, url, naturaleza });

const FUENTES = [
  f("ia", "MIT Technology Review", "https://www.technologyreview.com/feed/"),
  f("ia", "TechCrunch", "https://techcrunch.com/category/artificial-intelligence/feed/"),
  f("ia", "Wired", "https://www.wired.com/feed/tag/ai/latest/rss"),
  f("ia", "The Verge", "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml"),
  f("ia", "Ars Technica", "https://feeds.arstechnica.com/arstechnica/technology-lab"),
  f("ia", "VentureBeat", "https://venturebeat.com/category/ai/feed/"),
  f("ia", "Infobae Tecno", "https://www.infobae.com/arc/outboundfeeds/rss/category/tecno/"),
  f("ia", "Clarín Tecnología", "https://www.clarin.com/rss/tecnologia/"),
  f("ia", "Ámbito Tecnología", "https://www.ambito.com/rss/pages/tecnologia.xml"),
  f("ia", "Xataka", "https://www.xataka.com/tag/inteligencia-artificial/rss2.xml"),
  f("ia", "Practical Ecommerce", "https://www.practicalecommerce.com/feed"),
  f("ia", "Modern Retail", "https://www.modernretail.co/feed/"),
  f("ia", "Social Media Today", "https://www.socialmediatoday.com/feeds/news/"),
  f("ia", "MarTech", "https://martech.org/feed/"),
  f("ia", "OpenAI", "https://openai.com/news/rss.xml", "empresa"),
  f("ia", "Google", "https://blog.google/technology/ai/rss/", "empresa"),
  f("ia", "Google DeepMind", "https://deepmind.google/blog/rss.xml", "empresa"),
  f("ia", "Microsoft Research", "https://www.microsoft.com/en-us/research/feed/", "empresa"),
  f("ia", "NVIDIA", "https://blogs.nvidia.com/feed/", "empresa"),
  f("ia", "Hugging Face", "https://huggingface.co/blog/feed.xml", "empresa"),
  f("ia", "GitHub", "https://github.blog/feed/", "empresa"),

  f("fitness", "Mercado Fitness", "https://www.mercadofitness.com/feed/"),
  f("fitness", "Athletech News", "https://athletechnews.com/feed/"),
  f("fitness", "Club Industry", "https://www.clubindustry.com/rss.xml"),
  f("fitness", "Morning Chalk Up", "https://morningchalkup.com/feed/"),
  f("fitness", "Men's Health", "https://www.menshealth.com/rss/all.xml/"),
  f("fitness", "Runner's World", "https://www.runnersworld.com/rss/all.xml/"),
  f("fitness", "Health & Fitness Association", "https://www.healthandfitness.org/feed/", "empresa"),
  f("fitness", "ScienceDaily", "https://www.sciencedaily.com/rss/health_medicine/fitness.xml", "cientifico"),

  f("gastronomia", "DiegoCoquillat.com", "https://www.diegocoquillat.com/feed/"),
  f("gastronomia", "FEHGRA", "https://www.fehgra.org.ar/feed/", "empresa"),
  f("gastronomia", "Clarín Gourmet", "https://www.clarin.com/rss/gourmet/"),
  f("gastronomia", "Nation's Restaurant News", "https://www.nrn.com/rss.xml"),
  f("gastronomia", "Restaurant Dive", "https://www.restaurantdive.com/feeds/news/"),
  f("gastronomia", "Bar & Restaurant", "https://www.barandrestaurant.com/rss.xml"),
  f("gastronomia", "Eater", "https://www.eater.com/rss/index.xml"),
  f("gastronomia", "The Spoon", "https://thespoon.tech/feed/"),
  f("gastronomia", "VinePair", "https://www.vinepair.com/feed/"),
  f("gastronomia", "Punch", "https://punchdrink.com/feed/"),
];

module.exports = { FUENTES };
