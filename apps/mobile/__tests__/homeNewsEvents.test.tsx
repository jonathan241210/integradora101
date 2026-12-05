import React from 'react';
import { EventDetailScreen } from '../src/screens/EventDetailScreen';
import { act, cleanup, fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { EventCard } from '../src/components/ui/EventCard';
import { HighlightNewsCard } from '../src/components/ui/HighlightNewsCard';
import { NewsDetailScreen } from '../src/screens/NewsDetailScreen';
import { HomeScreen } from '../src/screens/HomeScreen';
import { PORTAL_LEAVE_MESSAGE, PORTAL_MISSING_MESSAGE, resolvePortalPage } from '../src/navigation/portal';
import { mapEventToZooEventModel, mapNewsToModel, resolveUsableImageUrl } from '../src/repositories/mappers';
import { ZooEvent, News } from '../src/models';
import { spacing } from '../src/theme/tokens';
import NewsDetailRoute from '../src/app/(tabs)/news-detail';
import EventDetailRoute from '../src/app/(tabs)/event-detail';
import * as homeViewModels from '../src/viewmodels/useHomeViewModel';

const mockDetailParams: { id?: string } = {};
const mockDetailRouter = { back: jest.fn(), navigate: jest.fn() };

jest.mock('expo-router', () => ({
  useRouter: () => mockDetailRouter,
  useLocalSearchParams: () => mockDetailParams,
}));

const animal = {
  id: 'a1',
  nickname: 'Ana',
  commonName: 'Guacamaya',
  scientificName: 'Ara',
  zone: 'Aves',
  isDiscovered: false,
  placeholderTint: '#8A9A5B',
};

function event(id: string, title: string): ZooEvent {
  return {
    id,
    title,
    date: '2026-11-10',
    time: '10:00',
    location: 'Plaza',
    description: 'Detalle',
    imageUrls: [`https://img.test/${id}.jpg`],
  };
}

function news(id: string, title: string): News {
  return { id, title, body: 'Resumen', date: '10 de noviembre de 2026', imageUrl: `https://img.test/${id}.jpg` };
}

describe('mobile-003: rutas del detalle de cartelera', () => {
  const actualHome = homeViewModels.useHomeViewModel;
  beforeEach(() => {
    delete mockDetailParams.id;
    jest.clearAllMocks();
  });
  afterEach(() => jest.restoreAllMocks());

  it('reintenta una noticia cuando hay un fallo de lectura y vuelve a Inicio', async () => {
    mockDetailParams.id = '30';
    const reloadNewsDetails = jest.fn().mockRejectedValueOnce(new Error('sin red'))
      .mockResolvedValueOnce(news('30', 'Nuevo horario'));
    jest.spyOn(homeViewModels, 'useHomeViewModel').mockImplementation(() => ({ ...actualHome(), reloadNewsDetails }));
    const view = await render(<NewsDetailRoute />);
    expect(await view.findByText('No se pudo cargar la noticia.')).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: 'Reintentar' }));
    expect(await view.findByText('Nuevo horario')).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: 'Volver' }));
    expect(mockDetailRouter.back).toHaveBeenCalledTimes(1);
  });

  it('mantiene el evento más reciente cuando se revalida y descarta respuestas del evento anterior', async () => {
    let failFirst!: (reason: Error) => void;
    let updateFirst!: (value: ZooEvent) => void;
    mockDetailParams.id = '30';
    const revised = event('31', 'Taller actualizado');
    const getEventDetails = jest.fn()
      .mockImplementationOnce((_id, update) => new Promise((_resolve, reject) => {
        updateFirst = update;
        failFirst = reject;
      }))
      .mockImplementationOnce(async (_id, revalidate) => {
        revalidate(revised);
        return event('31', 'Taller en caché');
      });
    jest.spyOn(homeViewModels, 'useHomeViewModel').mockImplementation(() => ({ ...actualHome(), getEventDetails }));
    const view = await render(<EventDetailRoute />);
    expect(view.getByText('Cargando información del evento…')).toBeTruthy();
    mockDetailParams.id = '31';
    await view.rerender(<EventDetailRoute />);
    await act(async () => {
      updateFirst(event('30', 'Otro evento'));
      failFirst(new Error('falla de la consulta anterior'));
    });
    expect(view.getByText(revised.title)).toBeTruthy();
    expect(view.queryByText('Taller en caché')).toBeNull();
    expect(view.queryByText('Otro evento')).toBeNull();
  });

  it('distingue un detalle inexistente de un error recuperable', async () => {
    const getEventDetails = jest.fn().mockResolvedValue(null);
    const reloadNewsDetails = jest.fn().mockResolvedValue(null);
    jest.spyOn(homeViewModels, 'useHomeViewModel').mockImplementation(() => ({ ...actualHome(), getEventDetails, reloadNewsDetails }));
    const view = await render(<NewsDetailRoute />);
    expect(view.getByText('No se encontró la noticia.')).toBeTruthy();
    expect(reloadNewsDetails).not.toHaveBeenCalled();
    mockDetailParams.id = '50';
    await view.rerender(<EventDetailRoute />);
    expect(await view.findByText('No se encontró el evento.')).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    await fireEvent.press(view.getByRole('button', { name: 'Volver' }));
    expect(mockDetailRouter.back).toHaveBeenCalled();
  });
});

describe('mobile-003 enmienda de inicio', () => {
  afterEach(() => {
    cleanup();
  });

  it('mobile-002 CA-17: muestra las secciones de Inicio mientras se sincronizan', async () => {
    const view = await render(<HomeScreen appName="ARCA-NB" featuredAnimals={[]} news={[]} events={[]} loading />);
    expect(view.getByText('Animales favoritos')).toBeTruthy();
    expect(view.getByText('Noticias actuales')).toBeTruthy();
    expect(view.getByText('Próximos eventos')).toBeTruthy();
    expect(view.getByText('Cargando noticias…')).toBeTruthy();
    expect(view.getByText('Cargando eventos…')).toBeTruthy();
    expect(view.queryByText('Cargando el zoológico...')).toBeNull();
  });
  it('CA-10: usa la URL pública, el enlace externo y descarta la ruta relativa', () => {
    expect(resolveUsableImageUrl('https://img.test/a.jpg', 'events/a.jpg')).toBe('https://img.test/a.jpg');
    expect(resolveUsableImageUrl(null, 'https://images.unsplash.com/photo.jpg')).toBe('https://images.unsplash.com/photo.jpg');
    expect(resolveUsableImageUrl(null, 'events/archivo.jpg', 'http://10.0.2.2:8000/api/v1'))
      .toBe('http://10.0.2.2:8000/storage/events/archivo.jpg');
    expect(resolveUsableImageUrl(null, 'species/llama.jpg', 'http://10.0.2.2:8000/api/v1'))
      .toBe('http://10.0.2.2:8000/media/species/llama.jpg');
    expect(resolveUsableImageUrl('http://localhost/media/species/llama.jpg', null, 'http://10.0.2.2:8000/api/v1'))
      .toBe('http://10.0.2.2:8000/media/species/llama.jpg');
    expect(resolveUsableImageUrl(null, 'events/archivo.jpg', null)).toBeUndefined();
    expect(resolveUsableImageUrl(
      'http://localhost/storage/events/a.jpg',
      null,
      'http://10.0.2.2:8000/api/v1',
    )).toBe('http://10.0.2.2:8000/storage/events/a.jpg');
    expect(mapEventToZooEventModel({
      id: 2,
      name: 'Taller',
      image_url: null,
      image_path: 'https://images.unsplash.com/photo.jpg',
    }).imageUrls).toEqual(['https://images.unsplash.com/photo.jpg']);
  });

  it('CA-09: el detalle de la noticia permanece en la app', async () => {
    const view = await render(
      <NewsDetailScreen
        news={{
          id: '25',
          title: 'Aviso de hoy',
          body: 'Resumen',
          date: '10 de noviembre de 2026',
          imageUrl: 'https://img.test/noticia.jpg',
          content: 'Texto completo de la noticia.',
        }}
        onBackPress={jest.fn()}
      />,
    );
    expect(view.getByText('Aviso de hoy')).toBeTruthy();
    expect(view.getByText('10 de noviembre de 2026')).toBeTruthy();
    expect(view.getByText('Texto completo de la noticia.')).toBeTruthy();
    expect(view.queryByText('Portal del zoológico')).toBeNull();
  });

  it('CA-03: conserva ambos extremos del evento y evita repetir la fecha si coincide', async () => {
    const payload = {
      id: 31, name: 'Taller', description: 'Taller en el zoológico.', location: 'Plaza',
      start_date: '2026-12-12', end_date: '2026-12-13', start_time: '09:30:00', end_time: '13:15:00',
    };
    const back = jest.fn();
    const view = await render(<EventDetailScreen event={mapEventToZooEventModel(payload)} onBackPress={back} />);
    expect(view.getByText('Inicio · 2026-12-12 · 09:30 hrs')).toBeTruthy();
    expect(view.getByText('Fin · 2026-12-13 · 13:15 hrs')).toBeTruthy();
    expect(view.getByText('Plaza')).toBeTruthy();

    await view.rerender(<EventDetailScreen event={mapEventToZooEventModel({ ...payload, end_date: payload.start_date })} onBackPress={back} />);
    expect(view.getByText('Fin · 13:15 hrs')).toBeTruthy();
    await view.rerender(<EventDetailScreen event={mapEventToZooEventModel({ ...payload, end_date: null, end_time: null })} onBackPress={back} />);
    expect(view.getByText('2026-12-12 · 09:30 hrs')).toBeTruthy();
    expect(view.queryByText(/Fin ·/)).toBeNull();
  });

  it('mobile-003 CA-03 y CA-09: presenta categoría, publicación, vigencia y resumen con encabezados', async () => {
    const item = mapNewsToModel({
      id: 26, title: 'Aviso', category: 'Actividades', published_date: '2026-12-04',
      start_date: '2026-12-05', end_date: '2026-12-06', description: 'Consulta la cartelera.',
    });
    const view = await render(<NewsDetailScreen news={item} onBackPress={jest.fn()} />);
    expect(view.getByText('Categoría')).toBeTruthy();
    expect(view.getByText('Actividades')).toBeTruthy();
    expect(view.getByText('Fecha de publicación')).toBeTruthy();
    expect(view.getByText('4 de diciembre de 2026')).toBeTruthy();
    expect(view.getByText('Vigencia')).toBeTruthy();
    expect(view.getByText('Acerca de la noticia')).toBeTruthy();
    expect(view.getByText('Vigente del 5 de diciembre de 2026 al 6 de diciembre de 2026')).toBeTruthy();
    expect(view.getByText('Consulta la cartelera.')).toBeTruthy();
  });

  it('mobile-003 CA-03 y CA-09: omite bloques vacíos de ambos detalles', async () => {
    const view = await render(<>
      <NewsDetailScreen news={mapNewsToModel({ id: 1, title: 'Aviso' })} onBackPress={jest.fn()} />
      <EventDetailScreen event={mapEventToZooEventModel({ id: 2, title: 'Taller' })} onBackPress={jest.fn()} />
    </>);
    expect(view.getByText('Aviso')).toBeTruthy();
    expect(view.getByText('Taller')).toBeTruthy();
    expect(view.queryByText(/Categoría|Fecha de publicación|Vigencia|Fecha y horario|Lugar|Acerca de/)).toBeNull();
  });

  it('mobile-003 CA-03 y CA-08: ambas tarjetas muestran el título antes de los datos', async () => {
    const view = await render(<>
      <HighlightNewsCard news={{ ...news('1', 'Aviso'), category: 'Actividades' }} />
      <EventCard event={{ ...event('2', 'Taller'), time: '09:30 hrs', location: 'Plaza' }} onPress={jest.fn()} />
    </>);
    const text = view.queryAllByText(/Aviso|Actividades •|Taller|09:30 hrs/).map((node) => node.props.children);
    expect(text).toEqual(['Aviso', 'Actividades • 10 de noviembre de 2026', 'Taller', '2026-11-10 • 09:30 hrs • Plaza']);
  });

  it('CA-11: deslizar hacia abajo pide actualizar noticias y eventos', async () => {
    const onRefresh = jest.fn();
    const view = await render(
      <HomeScreen
        appName="ARCA-NB"
        featuredAnimals={[animal]}
        events={[event('e1', 'Primero')]}
        news={[news('n1', 'Aviso uno')]}
        onRefresh={onRefresh}
      />,
    );
    expect(view.getByText('Desliza hacia abajo para actualizar noticias y eventos.')).toBeTruthy();
    const found: Array<{ props: { onRefresh?: () => void } }> = [];
    const seen = new Set<unknown>();
    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object' || seen.has(node)) return;
      seen.add(node);
      const current = node as { props?: { onRefresh?: () => void; children?: unknown }; children?: unknown[]; instance?: unknown };
      if (typeof current.props?.onRefresh === 'function') found.push(current as { props: { onRefresh: () => void } });
      const nested = current.props?.children;
      const list = [
        ...(current.children ?? []),
        ...(Array.isArray(nested) ? nested : nested ? [nested] : []),
        current.instance,
      ];
      for (const child of list) walk(child);
    };
    walk(view.container);
    expect(found.length).toBeGreaterThan(0);
    found[0].props.onRefresh?.();
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('CA-12: Misiones se abre con un toque y el inicio vuelve en la misma pantalla', async () => {
    const onMissionPress = jest.fn();
    const view = await render(
      <HomeScreen
        appName="ARCA-NB"
        featuredAnimals={[animal]}
        events={[event('e1', 'Primero')]}
        news={[news('n1', 'Aviso uno')]}
        missions={[{ id: 'm1', title: 'Safari Matutino', objective: 'Mirar', progress: 1, total: 2, reward: '100 puntos' }]}
        onMissionPress={onMissionPress}
      />,
    );
    expect(view.queryByText('Tu próxima aventura te espera')).toBeNull();
    expect(view.getByText('Noticias actuales')).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Misiones'));
    expect(view.getByText('Safari Matutino')).toBeTruthy();
    expect(StyleSheet.flatten(view.getByTestId('missions-intro').props.style).paddingHorizontal).toBe(spacing.lg);
    expect(view.queryByText('Noticias actuales')).toBeNull();
    await fireEvent.press(view.getByText('Safari Matutino'));
    expect(onMissionPress).toHaveBeenCalledWith('m1');
    await fireEvent.press(view.getByLabelText('Inicio'));
    expect(view.getByText('Noticias actuales')).toBeTruthy();
    expect(view.queryByText('Safari Matutino')).toBeNull();
  });

  it('CA-03 y CA-08: el inicio muestra uno y despliega hasta tres', async () => {
    const onSeeAllEvents = jest.fn();
    const onSeeAllNews = jest.fn();
    const view = await render(
      <HomeScreen
        appName="ARCA-NB"
        featuredAnimals={[animal]}
        events={[event('e1', 'Primero'), event('e2', 'Segundo'), event('e3', 'Tercero'), event('e4', 'Cuarto')]}
        news={[news('n1', 'Aviso uno'), news('n2', 'Aviso dos')]}
        onSeeAllEventsPress={onSeeAllEvents}
        onSeeAllNewsPress={onSeeAllNews}
        visitorName="Ana"
        discoveredCount={0}
        totalAnimals={5}
      />,
    );
    expect(view.getByText('Te faltan 5 animales')).toBeTruthy();

    expect(view.getByText('Noticias actuales')).toBeTruthy();
    expect(view.getByText('Próximos eventos')).toBeTruthy();
    expect(view.getByText('Primero')).toBeTruthy();
    expect(view.queryByText('Segundo')).toBeNull();
    expect(view.getByText('Aviso uno')).toBeTruthy();
    expect(view.queryByText('Aviso dos')).toBeNull();

    await fireEvent.press(view.getByLabelText('Ver más eventos'));
    expect(view.getByText('Segundo')).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Ver menos eventos'));
    expect(view.queryByText('Segundo')).toBeNull();
    await fireEvent.press(view.getByLabelText('Ver más eventos'));
    expect(view.getByText('Tercero')).toBeTruthy();
    expect(view.queryByText('Cuarto')).toBeNull();

    await fireEvent.press(view.getByLabelText('Ver más noticias'));
    expect(view.getByText('Aviso dos')).toBeTruthy();

    fireEvent.press(view.getByLabelText('Ver todos los eventos en el portal'));
    fireEvent.press(view.getByLabelText('Ver todas las noticias en el portal'));
    expect(onSeeAllEvents).toHaveBeenCalledTimes(1);
    expect(onSeeAllNews).toHaveBeenCalledTimes(1);
  });

  it('CA-03: Ver todos arma el aviso y la página del portal', () => {
    expect(PORTAL_LEAVE_MESSAGE).toMatch(/salir de la app/);
    expect(PORTAL_MISSING_MESSAGE).toMatch(/No hay una dirección/);
    expect(resolvePortalPage('eventos.html', { portalUrl: 'https://zoo.test/', allowDevFallback: false }))
      .toBe('https://zoo.test/eventos.html');
    expect(resolvePortalPage('noticias.html', { portalUrl: 'http://localhost:8080', allowDevFallback: false }))
      .toBe('http://localhost:8080/noticias.html');
    expect(resolvePortalPage('noticias.html', { portalUrl: '  ', allowDevFallback: false })).toBeNull();
  });
});
