import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { EnclosureDetailModal } from '../src/components/map/EnclosureDetailModal';
import { MOCK_MAP_PLACES } from '../src/mocks/zoo';
import { getAnimalCardData, getEnclosureAnimalsList } from '../src/utils/enclosureAnimals';
import type { MapPlace } from '../src/models';

describe('Mobile — Ficha Técnica del Recinto y Acordeones de Animales (Nivel 2)', () => {
  const monkeyPlace = MOCK_MAP_PLACES.find((p) => p.id === 'monkey')!;
  const tigerPlace = MOCK_MAP_PLACES.find((p) => p.id === 'juan')!;

  it('abre y cierra sin convertir los datos faltantes en datos de un ejemplar real', async () => {
    const onClose = jest.fn();
    const view = await render(<EnclosureDetailModal visible={false} place={null} onClose={onClose} />);
    const place: MapPlace = {
      ...tigerPlace, id: '88', name: 'Estanque', description: 'Ocupa el lado oriental.',
      animals: [{ id: '50', name: 'Suri', speciesName: 'Cocodrilo' }],
    };
    await view.rerender(<EnclosureDetailModal visible place={place} onClose={onClose} />);
    expect(view.getByText('No especificado')).toBeTruthy();
    expect(view.getByText('Edad no registrada')).toBeTruthy();
    expect(view.queryByText(/Dieta|Situación en el zoológico|Dato curioso/)).toBeNull();
    expect(getAnimalCardData(place)).toMatchObject({ description: 'Ocupa el lado oriental.', diet: undefined, funFact: undefined });
    await view.rerender(<EnclosureDetailModal visible={false} place={place} onClose={onClose} />);
    expect(view.queryByText('Suri')).toBeNull();
  });

  it('distingue lugares públicos de ejemplos y conserva los campos disponibles', () => {
    const place: MapPlace = {
      ...tigerPlace, id: '99', name: 'Recinto nuevo', description: undefined,
      animals: [
        { id: '', name: '', sex: 'H', diet: ' Semillas ' },
        { id: '3', name: 'Luna', speciesName: 'Loro', sex: ' Pendiente ', origin: ' Bosque ' },
        { id: '4', name: 'Sol', speciesName: 'Tigre', sex: ' Macho ' },
      ],
    };
    expect(getEnclosureAnimalsList(place, { allowMocks: false })).toMatchObject([
      { id: '99-animal-0', nickname: 'Ejemplar 1', commonName: 'Recinto nuevo', diet: 'Semillas', sex: 'Hembra' },
      { nickname: 'Luna', origin: 'Bosque' },
      { nickname: 'Sol', sex: 'Macho' },
    ]);
    expect(getAnimalCardData(place).description).toContain('Ejemplar 1 (Hembra)');
    expect(getEnclosureAnimalsList({ ...place, animals: [] }, { allowMocks: false })).toEqual([]);
    expect(getEnclosureAnimalsList({ ...place, animals: [] }, { allowMocks: true })).toHaveLength(1);
  });

  it.each([
    ['Jaguar', '🐯'], ['León', '🦁'], ['Mono', '🐒'], ['Pingüino', '🐧'],
    ['Elefante', '🐘'], ['Guacamaya', '🦜'], ['Cocodrilo', '🦎'], ['Oso', '🐻'],
    ['Lobo', '🐺'], ['Venado', '🦌'], ['Capibara', '🐾'],
  ])('identifica el icono de %s sin asumir atributos del animal', (speciesName, iconEmoji) => {
    const place: MapPlace = { ...tigerPlace, id: '98', animals: [{ id: '7', name: '', speciesName }] };
    expect(getEnclosureAnimalsList(place, { allowMocks: false })[0]).toMatchObject({ iconEmoji, sex: 'No especificado', diet: undefined });
  });

  it('renderiza la pastilla con el nombre del recinto y los acordeones de cada animal habitante', async () => {
    const onClose = jest.fn();

    const { getByTestId, getByText } = await render(
      <EnclosureDetailModal
        visible={true}
        place={monkeyPlace}
        onClose={onClose}
      />,
    );

    // Debe mostrar la pastilla superior con el nombre del recinto (boceto)
    expect(getByTestId('enclosure-sheet-title-pill')).toBeTruthy();
    expect(getByText('Bosque de Monos')).toBeTruthy();

    // En el bosque de monos habitan Koko y Chita (2 acordeones)
    expect(getByTestId('enclosure-animal-accordion-monkey-koko')).toBeTruthy();
    expect(getByTestId('enclosure-animal-accordion-monkey-chita')).toBeTruthy();

    // Verificamos nombres y sexos
    expect(getByText('Koko')).toBeTruthy();
    expect(getByText('♂ Macho')).toBeTruthy();
    expect(getByText('Chita')).toBeTruthy();
    expect(getByText('♀ Hembra')).toBeTruthy();
  });

  it('permite desplegar y colapsar la ficha técnica completa de cada animal con sus datos biológicos', async () => {
    const onClose = jest.fn();

    const { getByTestId, getByText, queryByText } = await render(
      <EnclosureDetailModal
        visible={true}
        place={monkeyPlace}
        onClose={onClose}
      />,
    );

    // Koko viene desplegado por defecto (primer animal)
    expect(getByText('Ateles geoffroyi')).toBeTruthy();
    expect(getByText('5 años')).toBeTruthy();
    expect(getByText('Selva Lacandona, Chiapas (Rescate)')).toBeTruthy();
    expect(getByText('Gestación de 225 días • 1 cría por camada')).toBeTruthy();
    expect(getByText('25 años')).toBeTruthy();

    // Desplegamos a Chita tocando su cabecera
    const chitaToggle = getByTestId('toggle-animal-monkey-chita');
    await fireEvent.press(chitaToggle);

    expect(getByText('4 años')).toBeTruthy();
    expect(getByText('Rescate PROFEPA Hidalgo')).toBeTruthy();

    // Botón de cerrar superior
    const closeBtn = getByTestId('enclosure-sheet-close-btn');
    await fireEvent.press(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);

    // Botón de volver inferior
    const returnBtn = getByTestId('enclosure-sheet-return-btn');
    await fireEvent.press(returnBtn);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('muestra la ficha de un solo animal cuando el recinto tiene un ejemplar único', async () => {
    const onClose = jest.fn();

    const { getByText } = await render(
      <EnclosureDetailModal
        visible={true}
        place={tigerPlace}
        onClose={onClose}
      />,
    );

    expect(getByText('Hábitat del Tigre')).toBeTruthy();
    expect(getByText('Juan')).toBeTruthy();
    expect(getByText('Panthera tigris tigris')).toBeTruthy();
    expect(getByText('6 años')).toBeTruthy();
    expect(getByText(/8 a 10 kg diarios de carne fresca/)).toBeTruthy();
    expect(getByText(/Gestación de 105 días/)).toBeTruthy();
  });

  it('prioriza y muestra los datos reales de los animales que vienen de la Base de Datos / API', async () => {
    const onClose = jest.fn();
    const dbPlace = {
      id: '1',
      name: 'Zona de Felinos y Sabana',
      kind: 'animal' as const,
      sectionId: 'enclosure-1',
      mapX: 0.4732,
      mapY: 0.4674,
      visible: true,
      animals: [
        {
          id: '5',
          name: 'Juan',
          speciesName: 'Jaguar',
          scientificName: 'Panthera onca',
          sex: 'M',
          age: '1000',
          origin: 'Miami',
          longevity: 'hasta donde dure papi',
          diet: 'MANZANAS',
          reproduction: 'DVD',
          funFact: 'CARA Y ISTICAS',
          veterinaryStatus: 'Estatus: Permanente',
        },
      ],
    };

    const { getByText } = await render(
      <EnclosureDetailModal
        visible={true}
        place={dbPlace}
        onClose={onClose}
      />,
    );

    expect(getByText('Zona de Felinos y Sabana')).toBeTruthy();
    expect(getByText('Juan')).toBeTruthy();
    expect(getByText('♂ Macho')).toBeTruthy();
    expect(getByText('Panthera onca')).toBeTruthy();
    expect(getByText('1000')).toBeTruthy();
    expect(getByText('Miami')).toBeTruthy();
    expect(getByText('hasta donde dure papi')).toBeTruthy();
    expect(getByText('MANZANAS')).toBeTruthy();
    expect(getByText('DVD')).toBeTruthy();
    expect(getByText('CARA Y ISTICAS')).toBeTruthy();
    expect(getByText('Estatus: Permanente')).toBeTruthy();
  });
});
