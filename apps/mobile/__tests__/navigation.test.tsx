import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { AppTabBar } from '../src/components/AppTabBar';
import HomeRoute from '../src/app/(tabs)/index';
import QrScannerRoute from '../src/app/(tabs)/scan';
import SearchRoute from '../src/app/(tabs)/search';
import MapRoute from '../src/app/(tabs)/map';
import CollectionRoute from '../src/app/(tabs)/collection';
import ProfileRoute from '../src/app/(tabs)/profile';
import Tour3DRoute from '../src/app/(tabs)/tour-3d';
import GameRoute from '../src/app/(tabs)/game';
import MissionDetailRoute from '../src/app/(tabs)/mission-detail';
import AchievementsRoute from '../src/app/(tabs)/achievements';
import AchievementDetailRoute from '../src/app/(tabs)/achievement-detail';
import AnimalDetailRoute from '../src/app/animal/[id]';
import { accountSession } from '../src/session/accountSession';
import { favoriteAnimals } from '../src/repositories/favoriteAnimals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mockGranted, resetLocationMock } from '../test-support/locationMocks';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockParams: {
  id?: string;
  selectForTour?: string;
  returnTo?: string;
  destination?: string;
  source?: string;
  focus?: string | string[];
  speciesId?: string | string[];
} = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

jest.mock('../src/viewmodels/useFavoriteAnimals', () => ({
  ...jest.requireActual('../src/viewmodels/useFavoriteAnimals'),
  useVisitorFavorites: () => ({ ids: ['juan'], toggle: jest.fn(), error: null }),
}));

describe('Navegación visitante', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockReplace.mockClear();
    mockBack.mockClear();
    delete mockParams.id;
    delete mockParams.selectForTour;
    delete mockParams.returnTo;
    delete mockParams.destination;
    delete mockParams.source;
    delete mockParams.focus;
    delete mockParams.speciesId;
    resetLocationMock();
    favoriteAnimals.resetForTests();
    return Promise.all([accountSession.resetForTests(), AsyncStorage.clear()]);
  });

  it('test-ca-02: permite navegar a las cinco pestañas principales', async () => {
    const navigate = jest.fn();
    const tabNames = ['index', 'map', 'scan', 'collection', 'profile'];
    const { getByTestId } = await render(
      <AppTabBar
        state={{ index: 0, routes: tabNames.map((name) => ({ key: name, name })) }}
        navigation={{ navigate }}
      />
    );

    for (const [label, route] of [
      ['Home', 'index'],
      ['Mapa', 'map'],
      ['Escanear', 'scan'],
      ['Colección', 'collection'],
      ['Perfil', 'profile'],
    ]) {
      await fireEvent.press(getByTestId(`tab-${route}`));
      expect(navigate).toHaveBeenLastCalledWith(route);
    }
  });

  it.each([
    ['search', 'Home'],
    ['game', 'Home'],
    ['event-detail', 'Home'],
    ['mission-detail', 'Home'],
    ['achievements', 'Home'],
    ['achievement-detail', 'Home'],
    ['tour-3d', 'Mapa'],
    ['scan-result', 'Escanear'],
    ['settings', 'Perfil'],
    ['account', 'Perfil'],
    ['privacy', 'Perfil'],
    ['help', 'Perfil'],
    ['about', 'Perfil'],
  ])('test-ca-03: la ruta secundaria %s conserva activa la pestaña %s', async (route, activeLabel) => {
    const { getByTestId } = await render(
      <AppTabBar
        state={{ index: 0, routes: [{ key: route, name: route }] }}
        navigation={{ navigate: jest.fn() }}
      />
    );

    const activeKey = { Home: 'index', Mapa: 'map', Escanear: 'scan', Perfil: 'profile' }[activeLabel];
    expect(getByTestId(`tab-${activeKey}`).props.accessibilityState.selected).toBe(true);
  });

  it('test-ca-04: Home navega a detalle, búsqueda y Game', async () => {
    const view = await render(<HomeRoute />);
    await waitFor(() => expect(view.getByText('Tigre de Bengala')).toBeTruthy());

    await fireEvent.press(view.getByText('Tigre de Bengala'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/animal/[id]', params: { id: 'juan' } });

    await fireEvent.press(view.getByText('Ver todo'));
    expect(mockPush).toHaveBeenCalledWith('/search');

    await fireEvent.press(view.getByLabelText('Misiones'));
    await waitFor(() => expect(view.getByText('Safari Matutino')).toBeTruthy());
    expect(view.queryByText('Nacimiento de Jirafa')).toBeNull();
    expect(mockPush).not.toHaveBeenCalledWith('/game');

    await fireEvent.press(view.getByLabelText('Inicio'));
    expect(view.getByText('Nacimiento de Jirafa')).toBeTruthy();

    await fireEvent.press(view.getByText('Alimentación de Pingüinos'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/event-detail', params: { id: 'e1' } });
  });

  it('test-ca-04: Search filtra animales y abre la ficha incluso si no se descubrieron', async () => {
    const view = await render(<SearchRoute />);
    await waitFor(() => expect(view.getByText('Tigre de Bengala')).toBeTruthy());
    await fireEvent.changeText(view.getByPlaceholderText('Buscar animal o servicio...'), 'Elefante');
    await waitFor(() => expect(view.getByText('Elefante Asiático')).toBeTruthy());
    expect(view.queryByText('Tigre de Bengala')).toBeNull();

    await fireEvent.press(view.getByText('Elefante Asiático'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/animal/[id]', params: { id: 'elephant' } });
  });

  it('test-ca-10: la vista previa de un animal bloqueado ofrece abrir el escáner QR', async () => {
    mockParams.id = 'elephant';
    const detail = await render(<AnimalDetailRoute />);
    await waitFor(() => expect(detail.getByText('Escanear QR para descubrir')).toBeTruthy());
    await fireEvent.press(detail.getByText('Escanear QR para descubrir'));

    expect(mockPush).toHaveBeenCalledWith('/discover');
  });

  it('test-ca-02: Mapa abre la búsqueda de destino, Colección abre animales descubiertos y Perfil carga sus datos', async () => {
    const map = await render(<MapRoute />);
    await waitFor(() => expect(map.getByTestId('map-marker-juan')).toBeTruthy());
    await fireEvent.press(map.getByRole('button', { name: 'Buscar' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/search', params: { selectForTour: 'true', returnTo: 'map' } });
    await map.unmount();

    const collection = await render(<CollectionRoute />);
    await waitFor(() => expect(collection.getByText('Tigre de Bengala')).toBeTruthy());
    await fireEvent.press(collection.getByText('Tigre de Bengala'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/animal/[id]', params: { id: 'juan' } });
    await fireEvent.press(collection.getByText('Elefante Asiático'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/animal/[id]', params: { id: 'elephant' } });
    await collection.unmount();

    const profile = await render(<ProfileRoute />);
    await waitFor(() => expect(profile.getAllByText('—').length).toBeGreaterThan(0));
  });

  it('mobile-007 CA-05 y CA-14: abre el recinto indicado y permite fijar y cancelar el destino', async () => {
    mockParams.focus = ['juan'];
    mockGranted(5, 20.0808, -98.3614);
    const map = await render(<MapRoute />);

    await waitFor(() => expect(map.getByTestId('map-marker-juan').props.accessibilityState.selected).toBe(true));
    await fireEvent.press(map.getByRole('button', { name: 'Ver detalles' }));
    await fireEvent.press(map.getByRole('button', { name: 'Fijar como destino' }));
    expect(map.getByText('Ruta a Hábitat del Tigre')).toBeTruthy();
    await fireEvent.press(map.getByRole('button', { name: 'Cancelar destino' }));
    expect(map.getByRole('button', { name: 'Fijar como destino' })).toBeTruthy();
  });

  it('mobile-019 CA-05: da prioridad al recinto de la especie indicada en la navegación', async () => {
    mockParams.focus = 'elephant';
    mockParams.speciesId = ['juan'];
    const map = await render(<MapRoute />);
    await waitFor(() => expect(map.getByTestId('map-marker-juan').props.accessibilityState.selected).toBe(true));
    expect(map.getByTestId('map-marker-elephant').props.accessibilityState.selected).toBe(false);
  });

  it('test-ca-09: la búsqueda iniciada desde el mapa enfoca el punto elegido', async () => {
    mockParams.selectForTour = 'true';
    mockParams.returnTo = 'map';
    const search = await render(<SearchRoute />);
    await waitFor(() => expect(search.getByText('Tigre de Bengala')).toBeTruthy());

    await fireEvent.press(search.getByText('Tigre de Bengala'));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/map',
      params: { speciesId: 'juan' },
    });
  });

  it('test-ca-03: Tour 3D mantiene su destino y permite regresar al Mapa 2D', async () => {
    const tour = await render(<Tour3DRoute />);
    await waitFor(() => expect(tour.getByText('Hábitat del Tigre')).toBeTruthy());
    await fireEvent.press(tour.getByText('Cambiar a Mapa 2D'));
    expect(mockReplace).toHaveBeenCalledWith('/map');
  });

  it('test-ca-09: la búsqueda iniciada desde el mapa selecciona destino y continúa al recorrido 3D', async () => {
    mockParams.selectForTour = 'true';
    const search = await render(<SearchRoute />);
    await waitFor(() => expect(search.getByText('Tigre de Bengala')).toBeTruthy());

    await fireEvent.press(search.getByText('Tigre de Bengala'));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/tour-3d',
      params: { destination: 'Juan — Sector Felinos — Zona B3' },
    });
  });

  it('test-ca-09: la búsqueda del recorrido 3D conserva el modo de selección de destino', async () => {
    const tour = await render(<Tour3DRoute />);
    await waitFor(() => expect(tour.getByText('Hábitat del Tigre')).toBeTruthy());
    await fireEvent.press(tour.getByText('Buscar animales'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/search',
      params: { selectForTour: 'true', returnTo: 'tour-3d', destination: 'Hábitat del Tigre' },
    });
  });

  it('la búsqueda de destino ofrece regresar a la ruta de origen', async () => {
    mockParams.selectForTour = 'true';
    mockParams.returnTo = 'tour-3d';
    mockParams.destination = 'Hábitat del Tigre';
    const search = await render(<SearchRoute />);
    await fireEvent.press(search.getByLabelText('Volver al recorrido 3D'));

    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/tour-3d',
      params: { destination: 'Hábitat del Tigre' },
    });
  });

  it('test-ca-09: el recorrido 3D muestra el animal elegido como destino', async () => {
    mockParams.destination = 'Juan — Sector Felinos — Zona B3';
    const tour = await render(<Tour3DRoute />);
    expect(tour.getByText(mockParams.destination)).toBeTruthy();
  });

  it('test-ca-09: las misiones activas abren su detalle', async () => {
    const game = await render(<GameRoute />);
    await waitFor(() => expect(game.getByText('Safari Matutino')).toBeTruthy());
    await fireEvent.press(game.getByText('Safari Matutino'));

    expect(mockPush).toHaveBeenCalledWith({ pathname: '/mission-detail', params: { id: 'm1' } });

    mockParams.id = 'm1';
    const detail = await render(<MissionDetailRoute />);
    await waitFor(() => expect(detail.getByText('Objetivo')).toBeTruthy());
    await fireEvent.press(detail.getByLabelText('Volver'));
    expect(mockReplace).toHaveBeenCalledWith('/game');
  });

  it('test-ca-10: la pantalla de misiones no lista logros; el listado sigue en su ruta', async () => {
    const game = await render(<GameRoute />);
    await waitFor(() => expect(game.getByText('Safari Matutino')).toBeTruthy());
    expect(game.queryByText('Logros destacados')).toBeNull();
    expect(game.getByText('Ver salón de logros')).toBeTruthy();
    expect(game.queryByText('Primer descubrimiento')).toBeNull();
    await fireEvent.press(game.getByLabelText('Volver'));
    expect(mockBack).toHaveBeenCalledTimes(1);
    await game.unmount();

    mockParams.source = 'game';
    const list = await render(<AchievementsRoute />);
    await waitFor(() => expect(list.getByText('Salón de logros')).toBeTruthy());
    await fireEvent.press(list.getByText('Primer descubrimiento'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/achievement-detail',
      params: { id: 'first-discovery', source: 'game', returnTo: 'achievements' },
    });
    await fireEvent.press(list.getByLabelText('Volver a Aventura en el Zoo'));
    expect(mockReplace).toHaveBeenCalledWith('/game');
    await list.unmount();

    mockParams.id = 'first-discovery';
    mockParams.source = 'game';
    mockParams.returnTo = 'achievements';
    const detail = await render(<AchievementDetailRoute />);
    await waitFor(() => expect(detail.getByText('Cómo lo desbloqueaste')).toBeTruthy());
    expect(detail.getByText('Descubriste al Tigre de Bengala.')).toBeTruthy();
    await fireEvent.press(detail.getByLabelText('Volver'));
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/achievements', params: { source: 'game' } });
  });

  it('test-ca-10: los logros de perfil abren detalle y acceso al listado completo', async () => {
    const profile = await render(<ProfileRoute />);
    await waitFor(() => expect(profile.getByText('Logros Recientes')).toBeTruthy());
    await fireEvent.press(profile.getByText('Ver todos'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/achievements', params: { source: 'profile' } });

    mockParams.id = 'first-discovery';
    mockParams.source = 'profile';
    mockParams.returnTo = 'profile';
    const detail = await render(<AchievementDetailRoute />);
    await waitFor(() => expect(detail.getByText('Cómo lo desbloqueaste')).toBeTruthy());
    await fireEvent.press(detail.getByLabelText('Volver'));
    expect(mockReplace).toHaveBeenCalledWith('/profile');
  });

  it('test-ca-05: el escáner envía un código manual y abre scan-result', async () => {
    const submitScan = jest.spyOn(require('../src/services/scanQueue'), 'submitScan').mockResolvedValue({
      kind: 'discovered',
      title: 'Nuevo descubrimiento',
      message: 'Descubriste nuevas especies.',
      pointsAwarded: 100,
      newSpecies: ['Tigre'],
    });

    await accountSession.login('maria@correo.com', 'secreta');
    const view = await render(<QrScannerRoute />);

    const camera = view.getByTestId('camera-view');
    await act(async () => {
      camera.props.onBarcodeScanned?.({ data: 'ARCA-TEST123' });
    });

    await waitFor(() => expect(submitScan).toHaveBeenCalledWith('ARCA-TEST123'));
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith(
        expect.objectContaining({
          pathname: '/scan-result',
          params: expect.objectContaining({ kind: 'discovered' }),
        }),
      ),
    );

    submitScan.mockRestore();
  });
});
