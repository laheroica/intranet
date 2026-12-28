import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import * as A from 'firebase/auth';
import * as F from 'firebase/firestore';
import App from './App';

jest.mock('./firebase', () => ({ auth: {}, db: {} }));
jest.mock('./panel/sistebar', () => ({ escucharSesion: (cb) => { cb(null); return () => {}; }, desconectar: async () => {}, conectar: jest.fn(), traerDatos: jest.fn() }));
jest.mock('./panel/athlonSesion', () => ({ leerAthlon: async () => null, entrarAthlon: jest.fn(), salirAthlon: async () => {} }));
jest.mock('./panel/almacen', () => ({ escuchar: (cb) => { cb([], false); return () => {}; }, crear: jest.fn(), cambiar: jest.fn(), borrar: jest.fn() }));
jest.mock('./panel/almacenDiario', () => ({ escucharDiario: (cb) => { cb({ noticias: [], estado: {}, marcas: {}, ajustes: null }); return () => {}; }, marcar: jest.fn(), pedirActualizacion: jest.fn(), ultimaVisita: () => 0 }));
jest.mock('react-chartjs-2', () => ({ Line: () => null, Bar: () => null }));
jest.mock('firebase/auth', () => ({ onAuthStateChanged: jest.fn(), signInWithEmailAndPassword: jest.fn(), signOut: jest.fn() }));
jest.mock('firebase/firestore', () => ({
  getFirestore: jest.fn(), collection: jest.fn(), addDoc: jest.fn(), getDocs: jest.fn(), deleteDoc: jest.fn(),
  doc: jest.fn(), updateDoc: jest.fn(), query: jest.fn(), where: jest.fn(),
}));

const D = '@intranet.castresana.com.ar';
let avisar;
const conSesion = (email) => A.onAuthStateChanged.mockImplementation((_, cb) => { avisar = cb; cb(email ? { email } : null); return () => {}; });

beforeEach(() => {
  window.matchMedia = () => ({ matches: true });
  window.alert = jest.fn();
  F.collection.mockReturnValue('col');
  F.where.mockImplementation((...a) => a);
  F.query.mockImplementation((_, w) => w);
  F.getDocs.mockResolvedValue({ docs: [{ id: '1', data: () => ({ fecha: '01/12/2026', negocio: 'Athlon 24', totalDia: 10, Efectivo: 10 }) }] });
  A.signOut.mockImplementation(async () => avisar(null));
});

test('sin sesión pide entrar y no lee datos', () => {
  conSesion(null); render(<App />);
  expect(screen.getByText(/Entrar/)).toBeInTheDocument();
  expect(F.getDocs).not.toHaveBeenCalled();
});

test('con sesión guardada entra directo y Salir la cierra', async () => {
  conSesion('admin' + D); render(<App />);
  expect(screen.getByText('Mi panel')).toBeInTheDocument();
  await waitFor(() => expect(F.getDocs).toHaveBeenCalledWith('col'));
  fireEvent.click(screen.getByText('Salir'));
  expect(await screen.findByText(/Entrar/)).toBeInTheDocument();
});

test('el cargador solo consulta sus negocios', async () => {
  conSesion('pame' + D); render(<App />);
  await waitFor(() => expect(F.getDocs).toHaveBeenCalledTimes(3));
  expect(screen.getByText('Resumen General')).toBeInTheDocument();
  expect(screen.queryByText('Panel')).toBeNull();
  expect(screen.queryByText('Agenda y notas')).toBeNull();
  expect(F.getDocs.mock.calls.map(c => c[0][2])).toEqual(['Felizcitas', 'Athlon 107', 'Athlon 24']);
});

test('una cuenta desconocida no entra', () => {
  conSesion('otro@gmail.com'); render(<App />);
  expect(screen.getByText(/Entrar/)).toBeInTheDocument();
  expect(F.getDocs).not.toHaveBeenCalled();
});

test('ingreso correcto e incorrecto', async () => {
  conSesion(null); render(<App />);
  const poner = (u, p) => {
    fireEvent.change(screen.getByPlaceholderText('Usuario'), { target: { value: u } });
    fireEvent.change(screen.getByPlaceholderText('Contraseña'), { target: { value: p } });
    fireEvent.click(screen.getByText(/Entrar →/));
  };
  A.signInWithEmailAndPassword.mockRejectedValueOnce({ code: 'auth/invalid-credential' });
  poner('Admin', 'mala');
  await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Usuario o contraseña incorrectos'));
  A.signInWithEmailAndPassword.mockImplementationOnce(async (_, email) => avisar({ email }));
  await screen.findByText(/Entrar →/);
  poner(' Admin ', 'buena');
  await waitFor(() => expect(A.signInWithEmailAndPassword).toHaveBeenLastCalledWith({}, 'admin' + D, 'buena'));
  expect(await screen.findByText('Mi panel')).toBeInTheDocument();
});
