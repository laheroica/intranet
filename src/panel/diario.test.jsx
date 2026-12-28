import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { armarPortada, completarAjustes, contiene, filtrar, gustosDe, ajusteGusto, parecido, puntajeDe } from 'diario-reglas';
import Diario from './Diario';
import * as A from './almacenDiario';

jest.mock('./almacenDiario');
const H = 36e5;
const P = { aplicabilidad: 80, impacto: 80, confiabilidad: 80, innovacion: 80 };
const n = (id, horas, extra = {}) => ({ id, categoria: 'fitness', fecha: Date.now() - horas * H, creada: Date.now(), titulo: id, tituloOriginal: id, bajada: '', medio: 'M', etiquetas: [], puntajes: P, naturaleza: 'periodismo', url: 'https://m.com', ...extra });
const con = (v) => ({ aplicabilidad: v, impacto: v, confiabilidad: v, innovacion: v });
const libre = () => 'pendiente';

test('el puntaje usa las cinco ponderaciones pedidas', () => {
  const p = (k) => puntajeDe({ fecha: 0, puntajes: { [k]: 100 } }, 1000 * H);
  expect(['aplicabilidad', 'impacto', 'confiabilidad', 'innovacion'].map(p)).toEqual([30, 25, 20, 10]);
  expect(puntajeDe({ fecha: 0, puntajes: {} }, H)).toBe(15);
});

test('la portada prioriza las últimas 24 horas, completa hacia atrás y no muestra descartadas', () => {
  const lista = [n('vieja', 100, { puntajes: con(100) }), n('a', 1, { puntajes: con(50) }), n('b', 2), n('c', 3), n('d', 23), n('ayer', 30, { puntajes: con(95) }), n('fuera', 1), n('antigua', 200)];
  const ajustes = completarAjustes({ categorias: { ia: { activa: false } } });
  const [fitness, gastro] = armarPortada(lista, id => (id === 'fuera' ? 'descartada' : 'pendiente'), ajustes, null, Date.now());
  expect(fitness.noticias.map(x => x.id).sort()).toEqual(['a', 'ayer', 'b', 'c', 'd']);
  expect(gastro.noticias).toEqual([]);
});

test('aprende de a poco, se puede borrar y siempre deja lugar a lo nuevo', () => {
  const marca = (estado, etiqueta, cambiada = 10) => ({ estado, etiquetas: [etiqueta], medio: 'M', categoria: 'fitness', cambiada });
  const ajustes = completarAjustes({});
  const uno = gustosDe([marca('descartada', 'Hyrox')], ajustes), muchos = gustosDe(Array(9).fill(marca('guardada', 'hyrox')), ajustes);
  const h = n('h', 1, { etiquetas: ['hyrox'] });
  expect(ajusteGusto(h, uno)).toBeGreaterThan(-4);
  expect(ajusteGusto(h, muchos)).toBeGreaterThan(5);
  expect(gustosDe([marca('guardada', 'x')], completarAjustes({ gustosDesde: 20 })).marcas).toBe(0);
  expect(gustosDe([marca('guardada', 'x')], completarAjustes({ aprender: false })).marcas).toBe(0);
  const lista = [...Array.from({ length: 6 }, (_, i) => n(`h${i}`, 1, { etiquetas: ['hyrox'] })), n('nuevo', 1, { puntajes: con(84) })];
  const p = armarPortada(lista, libre, ajustes, muchos, Date.now()).find(s => s.id === 'fitness').noticias.map(x => x.id);
  expect(p).toHaveLength(5);
  expect(p).toContain('nuevo');
});

test('buscador y filtros', () => {
  const lista = [n('Automatización en bares', 1, { etiquetas: ['IA'], puntos: ['Subió la harina'] }), n('Otra', 2, { medio: 'Z' })];
  const ids = (f) => filtrar(lista, f, id => (id === 'Otra' ? 'guardada' : 'pendiente')).map(x => x.id);
  expect(ids({ texto: 'BARES automatizacion subio' })).toEqual(['Automatización en bares']);
  expect(ids({ texto: 'harina', soloTitulo: true })).toEqual([]);
  expect([ids({ medio: 'Z' }), ids({ estado: 'guardada' }), ids({ categoria: 'ia' })]).toEqual([['Otra'], ['Otra'], []]);
  expect(ids({ etiqueta: 'ia' })).toEqual(['Automatización en bares']);
  expect(ids({ desde: Date.now() - 1.5 * H })).toEqual(['Automatización en bares']);
  expect([contiene('precio barato', 'bar'), contiene('Los BARES', 'bar'), contiene('c++ y (x', 'c++')]).toEqual([false, true, true]);
  expect(parecido('OpenAI presenta GPT-6 para empresas', 'OpenAI presenta GPT-6 a las empresas')).toBeGreaterThan(0.5);
  expect(parecido('OpenAI presenta GPT-6 para empresas', 'Google presenta Gemini para escuelas')).toBeLessThan(0.5);
});

test('en pantalla: guardar, descartar, restaurar, leer y ver el archivo', async () => {
  let cambiar;
  const datos = { noticias: [n('Uno', 1), n('Dos', 2)], marcas: {}, ajustes: null, estado: { ultima: Date.now() } };
  A.ultimaVisita.mockReturnValue(0);
  A.escucharDiario.mockImplementation((cb) => { cambiar = () => cb({ ...datos }); cambiar(); return () => {}; });
  A.marcar.mockImplementation(async (nota, estado) => { datos.marcas = { ...datos.marcas, [nota.id]: { estado, etiquetas: [], medio: 'M', cambiada: Date.now() } }; cambiar(); });
  A.traerPagina.mockImplementation(async () => ({ noticias: datos.noticias, hayMas: false }));
  render(<Diario />);
  const tarjeta = (t) => screen.getByRole('button', { name: t }).closest('li');
  expect(screen.getByText(/2 nuevas/)).toBeInTheDocument();
  fireEvent.click(within(tarjeta('Uno')).getByText('Guardar'));
  await waitFor(() => expect(within(tarjeta('Uno')).getByText('Guardada')).toBeInTheDocument());
  fireEvent.click(within(tarjeta('Dos')).getByText('Descartar'));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Dos' })).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
  await screen.findByRole('button', { name: 'Dos' });
  fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'descartada' } });
  expect(screen.queryByRole('button', { name: 'Uno' })).toBeNull();
  fireEvent.click(screen.getByText('Restaurar'));
  await waitFor(() => expect(screen.getByText(/Ninguna noticia coincide/)).toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: 'Portada' }));
  fireEvent.click(screen.getByRole('button', { name: 'Dos' }));
  await waitFor(() => expect(datos.marcas.Dos.estado).toBe('leida'));
  expect(datos.marcas.Uno.estado).toBe('guardada');
});
