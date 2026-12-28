import { evolucionAnual, ordenTareas, prioridadDe,
  cambioDeEstado, combinarRegistros, compararAthlon, deudaPorPlazo, estadoDe, facturacionDiaria, facturacionPanel, facturacionPorNegocio,
  itemsDelDia, leerLinks, promedioSemanal, resumenBar, totalesPorMes,
} from './calculos';

test('compara contra el mes anterior hasta el último día cargado', () => {
  const r = (fecha, totalDia) => ({ fecha, totalDia, negocio: 'Terrazas' });
  const registros = [r('01/12/2026', 100), r('10/12/2026', '200'), r('05/11/2026', 200), r('11/11/2026', 999)];
  const [f] = facturacionPorNegocio(registros, ['Terrazas'], '2026-12', '2026-12-27');
  expect(f).toMatchObject({ total: 300, previo: 200, ultima: '2026-12-10', variacion: 0.5 });
  expect(facturacionDiaria(registros, 'Terrazas', '2026-12').slice(0, 2)).toEqual([100, null]);
  expect(facturacionPorNegocio([r('05/12/2026', 9)], ['Terrazas'], '2027-01', '2027-01-02')[0]).toMatchObject({ total: 0, variacion: null });
});

test('ingresos y deuda de un bar con las reglas de SisteBar', () => {
  const local = 'terrazas';
  const datos = {
    cierresCaja: [{ local, fecha: '2026-12-01', total: 1000, cuentaCorriente: 200 }, { local: 'popular', fecha: '2026-12-01', total: 7 }],
    cuentasCorrientesVentas: [
      { local, origen: 'cierre', fecha: '2026-12-01', importe: 200, estado: 'pendiente', abonos: [{ monto: 50 }] },
      { local, origen: 'manual', fecha: '2026-12-02', importe: 300, estado: 'cobrada', fechaCobro: '2026-12-03' },
    ],
    viandas: [{ local, fecha: '2026-12-04', total: 40, estado: 'cuenta corriente' }],
    eventos: [{ local, fecha: '2027-01-01', total: 900, cobros: [{ fecha: '2026-12-05', monto: 60 }] }],
    compras: [
      { local, proveedor: 'A', total: 500, pagos: [{ monto: 100 }], vencimiento: '2026-12-26' },
      { local, proveedor: 'A', total: -50, fecha: '2026-12-01' },
      { local, proveedor: 'A', total: -70, ncAplicada: true, fecha: '2026-12-01' },
      { local, proveedor: 'B', total: 80, estado: 'pagado' },
      { local, proveedor: 'C', total: 30, vencimiento: '2026-12-27' },
      { local: 'popular', proveedor: 'A', total: 9999 },
      { local, tipo: 'gasto', categoria: 'Cargas sociales', fecha: '2026-12-09', total: 25, estado: 'pagado' },
    ],
    empleados: [
      { id: 'f', local, tipoSueldo: 'A', horasSemanales: 10, valorHora: 5, sueldosFijos: [{ desde: '2026-12-15', monto: 700 }, { desde: '2026-01-01', monto: 600 }], bonoMensual: true, bono: 30 },
      { id: 'h', local: 'ambos', tipoSueldo: 'C', tarifas: [{ desde: '2026-01-01', valor: 2 }, { desde: '2026-12-02', valor: 3 }] },
      { id: 'x', local, tipoSueldo: 'A', sueldoFijo: 999, fechaEgreso: '2026-11-30' },
    ],
    sueldosMensuales: [{ empleadoId: 'h', mesPeriodo: '2026-12', aguinaldo: 11 }],
    horarios: [
      { local, empleadoId: 'h', fecha: '2026-11-30', horasTrabajadas: 8 }, { local, empleadoId: 'h', fecha: '2026-12-01', horasTrabajadas: 4 },
      { local, empleadoId: 'h', fecha: '2026-12-02', horasTrabajadas: 2, esFeriado: true },
      { local, empleadoId: 'f', fecha: '2026-12-07', horasTrabajadas: 14 }, { local: 'popular', empleadoId: 'h', fecha: '2026-12-03', horasTrabajadas: 50 },
      { local, empleadoId: 'h', fecha: '2026-12-14', horasTrabajadas: 1 },
    ],
    pagos_semanales: [{ local, empleadoId: 'h', semanaInicio: '2026-12-14', pagado: true, abono: 40 }],
  };
  const x = resumenBar(datos, local, '2026-12', new Date(2026, 11, 27, 15));
  expect(x).toMatchObject({ ventas: 1340, cobrado: 1160, debe: 380, vencido: 400, semana: 30, porCobrar: 190, compras: -120 });
  // fijo 600 + bono 30 + 4 hs extra x 5 = 650; por hora 4x2 + 2x3x1,5 + 40 pagados + 11 aguinaldo = 68; cargas 25
  expect(x).toMatchObject({ sueldos: 743, egresos: 623, resultado: 717 });
  expect(deudaPorPlazo(datos, local, new Date(2026, 11, 27, 15))).toEqual([0, 400, 30, 0, 0]);
  expect(x.proveedores).toEqual([{ nombre: 'A', saldo: 350 }, { nombre: 'C', saldo: 30 }]);
});

test('lo que no se tachó aparece hoy', () => {
  const items = [
    { id: 1, tipo: 'pendiente', fecha: '2026-12-26' }, { id: 2, tipo: 'pendiente', fecha: '2026-12-26', hecho: true },
    { id: 3, tipo: 'nota', fecha: '2026-12-27' }, { id: 4, tipo: 'link' },
  ];
  const ids = (l) => l.map(i => i.id);
  const hoy = itemsDelDia(items, '2026-12-27', '2026-12-27');
  expect([ids(hoy.atrasados), ids(hoy.delDia)]).toEqual([[1], [3]]);
  expect(itemsDelDia(items, '2026-12-28', '2026-12-27').atrasados).toEqual([]);
});

test('lee varios links pegados y descarta lo que no es web', () => {
  expect(leerLinks('Diarco: https://diarco.com.ar/x\nhttps://a.com https://b.com\njavascript:alert(1)\nhttps://a.com')).toEqual([
    { url: 'https://diarco.com.ar/x', titulo: 'Diarco' }, { url: 'https://a.com', titulo: '' }, { url: 'https://b.com', titulo: '' },
  ]);
});

test('SisteBar sigue desde la última carga de la intranet, sin duplicar', () => {
  const propios = [{ id: 'a', negocio: 'Terrazas', fecha: '26/12/2026', totalDia: 10 }, { id: 'b', negocio: 'Felizcitas', fecha: '30/12/2026', totalDia: 5 }];
  const datos = {
    cierresCaja: [
      { local: 'terrazas', fecha: '2026-12-26', total: 10 },
      { local: 'terrazas', fecha: '2026-12-27', turno: 1, total: 150.4, efectivo: 100, cuentaCorriente: 50 },
      { local: 'terrazas', fecha: '2026-12-27', turno: 2, total: 20, qr: 20 },
    ],
    eventos: [{ local: 'terrazas', cobros: [{ fecha: '2026-12-28', monto: 70, formaPago: 'Transferencia' }, { fecha: '2026-12-01', monto: 9 }] }],
  };
  expect(combinarRegistros(propios, null)).toBe(propios);
  const nuevos = combinarRegistros(propios, datos).slice(2);
  expect(nuevos.map(r => [r.fecha, r.totalDia, r.deSistebar])).toEqual([['27/12/2026', 150, true], ['27/12/2026', 20, true], ['28/12/2026', 70, true]]);
  expect(nuevos[0]).toMatchObject({ negocio: 'Terrazas', Efectivo: 100, 'Cuenta corriente': 50 });
  expect(nuevos[2].Transferencia).toBe(70);
  expect(new Set(nuevos.map(r => r.id)).size).toBe(3);
});

test('compara Athlon con el mes anterior y con el promedio de los 3 anteriores', () => {
  const meses = [['2026-09', 90], ['2026-10', 100], ['2026-11', 110], ['2026-12', 120]].map(([mes, alumnos]) => ({ mes, alumnos }));
  const c = compararAthlon(meses, '2026-12', 'alumnos');
  expect(c.mesAnterior).toMatchObject({ base: 110, dif: 10 });
  expect(c.promedio3).toEqual({ base: 100, dif: 20, pct: 0.2 });
  expect(compararAthlon(meses, '2026-10', 'alumnos').promedio3).toBeNull();
  expect(compararAthlon(meses, '2020-01', 'alumnos')).toBeNull();
});

test('totales por mes y promedio por día de la semana', () => {
  const r = (fecha, totalDia) => ({ negocio: 'Terrazas', fecha, totalDia });
  const registros = [r('07/12/2026', 100), r('07/12/2026', 100), r('14/12/2026', 400), r('01/11/2026', 7)];
  expect(totalesPorMes(registros, ['Terrazas'], ['2026-11', '2026-12'])).toEqual([7, 600]);
  expect(promedioSemanal(registros, 'Terrazas', ['2026-12'])).toEqual([300, null, null, null, null, null, null]);
});

test('los estados respetan las tareas tildadas antes', () => {
  expect([estadoDe({ hecho: true }), estadoDe({}), estadoDe({ estado: 'en_proceso', hecho: false })]).toEqual(['completada', 'por_hacer', 'en_proceso']);
  expect(cambioDeEstado('completada', '2026-12-27')).toEqual({ estado: 'completada', hecho: true, completada: '2026-12-27' });
});

test('en el panel los bares facturan lo mismo que Ventas de SisteBar', () => {
  const propios = [['Terrazas', '10/10/2026', 5], ['Terrazas', '20/11/2026', 99], ['Terrazas', '03/12/2026', 8], ['Felizcitas', '20/11/2026', 7]]
    .map(([negocio, fecha, totalDia]) => ({ negocio, fecha, totalDia }));
  const local = 'terrazas';
  const datos = {
    cierresCaja: [{ local, fecha: '2026-03-01', total: 1 }, { local, fecha: '2026-11-01', total: 100.5 }, { local, fecha: '2026-12-02', total: 10 }],
    cuentasCorrientesVentas: [{ local, origen: 'cierre', fecha: '2026-11-01', importe: 50 }, { local, fecha: '2026-11-15', importe: 20 }],
    viandas: [{ local, fecha: '2026-11-16', total: 3 }], eventos: [{ local, fecha: '2026-11-17', total: 4 }],
  };
  const lista = facturacionPanel([...propios, { negocio: 'Terrazas', fecha: '02/12/2026', totalDia: 10, deSistebar: true }], datos);
  const meses = ['2026-03', '2026-10', '2026-11', '2026-12'];
  expect(totalesPorMes(lista, ['Terrazas'], meses)).toEqual([0, 5, 127.5, 18]);
  expect(totalesPorMes(lista, ['Felizcitas'], meses)).toEqual([0, 0, 7, 0]);
  expect(facturacionPanel(propios, null)).toBe(propios);
});

test('la evolución anual compara con el año anterior y deja vacíos los meses que faltan', () => {
  const r = (fecha, totalDia, negocio = 'Felizcitas') => ({ negocio, fecha, totalDia });
  const e = evolucionAnual([r('05/01/2026', 10), r('06/01/2026', 5), r('01/02/2026', 9, 'Terrazas'), r('31/12/2025', 7)], 'Felizcitas', '2026-02', '2026-03-10');
  expect(e.actual).toEqual([15, 0, 0, ...Array(9).fill(null)]);
  expect(e.anterior[11]).toBe(7);
  expect([e.anio, e.total]).toEqual([2026, 15]);
});

test('las tareas van de urgente a normal y las viejas quedan como normales', () => {
  const t = (id, prioridad, fecha = '2026-12-28') => ({ id, tipo: 'pendiente', prioridad, fecha, creado: 1 });
  const lista = [t('vieja', undefined, '2026-12-01'), t('naranja', 'importante'), t('roja', 'urgente'), t('gris', 'normal')];
  expect(lista.sort(ordenTareas).map(i => i.id)).toEqual(['roja', 'naranja', 'vieja', 'gris']);
  expect(prioridadDe({})).toBe('normal');
});
