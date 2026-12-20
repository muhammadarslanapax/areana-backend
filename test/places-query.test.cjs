const assert = require('node:assert/strict');
const test = require('node:test');
const {
  formatLocationLabel,
  isCityPlace,
  mapAutocompletePredictions,
  mapNewAutocomplete,
  mapNewPlaceDetails,
  mapPlaceDetails,
  placeCity,
} = require('../src/places/places-query');

test('location label prefers area plus city and never uses Nearby', () => {
  assert.equal(
    formatLocationLabel(
      [
        { long_name: 'DHA Phase 5', types: ['sublocality_level_1'] },
        { long_name: 'Lahore', types: ['locality'] },
      ],
      'fallback',
    ),
    'DHA Phase 5, Lahore',
  );
  assert.equal(
    formatLocationLabel([{ long_name: 'Lahore', types: ['locality'] }], 'x'),
    'Lahore',
  );
  assert.equal(formatLocationLabel([], 'Current location'), 'Current location');
});

test('autocomplete maps Google predictions', () => {
  const items = mapAutocompletePredictions([
    {
      place_id: 'ChIJ-lahore',
      structured_formatting: { main_text: 'Lahore', secondary_text: 'Punjab, Pakistan' },
    },
    { place_id: '', structured_formatting: { main_text: 'Skip' } },
  ]);
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'ChIJ-lahore');
  assert.equal(items[0].primaryText, 'Lahore');
  assert.equal(items[0].label, 'Lahore, Punjab');
});

test('Places API (New) autocomplete maps structured predictions', () => {
  const items = mapNewAutocomplete([
    {
      placePrediction: {
        placeId: 'ChIJ-lahore',
        structuredFormat: {
          mainText: { text: 'Lahore' },
          secondaryText: { text: 'Punjab, Pakistan' },
        },
      },
    },
    {
      placePrediction: {
        place: 'places/ChIJ-dha',
        text: { text: 'DHA, Lahore, Pakistan' },
      },
    },
  ]);
  assert.equal(items.length, 2);
  assert.equal(items[0].id, 'ChIJ-lahore');
  assert.equal(items[0].primaryText, 'Lahore');
  assert.equal(items[1].id, 'ChIJ-dha');
  assert.equal(items[1].primaryText, 'DHA');
});

test('Places API (New) details maps lat/lng and area label', () => {
  const mapped = mapNewPlaceDetails({
    id: 'places/ChIJ-lahore',
    displayName: { text: 'Lahore' },
    formattedAddress: 'Lahore, Punjab, Pakistan',
    location: { latitude: 31.52, longitude: 74.35 },
    types: ['locality', 'political'],
    primaryType: 'locality',
    addressComponents: [{ longText: 'Lahore', types: ['locality'] }],
  });
  assert.equal(mapped.id, 'ChIJ-lahore');
  assert.equal(mapped.label, 'Lahore');
  assert.equal(mapped.lat, 31.52);
  assert.equal(mapped.lng, 74.35);
  assert.equal(mapped.city, 'Lahore');
  assert.equal(mapped.isCity, true);
});

test('city picks are classified apart from neighborhoods', () => {
  assert.equal(
    isCityPlace({
      types: ['locality', 'political'],
      primaryType: 'locality',
      city: 'Lahore',
      label: 'Lahore',
    }),
    true,
  );
  assert.equal(
    isCityPlace({
      types: ['sublocality_level_1', 'political'],
      primaryType: 'sublocality_level_1',
      city: 'Lahore',
      area: 'DHA Phase 5',
      label: 'DHA Phase 5, Lahore',
    }),
    false,
  );
  const neighborhood = mapPlaceDetails({
    place_id: 'dha',
    name: 'DHA Phase 5',
    formatted_address: 'DHA Phase 5, Lahore, Pakistan',
    types: ['sublocality_level_1', 'political'],
    address_components: [
      { long_name: 'DHA Phase 5', types: ['sublocality_level_1'] },
      { long_name: 'Lahore', types: ['locality'] },
    ],
    geometry: { location: { lat: 31.47, lng: 74.41 } },
  });
  assert.equal(neighborhood.city, 'Lahore');
  assert.equal(neighborhood.area, 'DHA Phase 5');
  assert.equal(neighborhood.isCity, false);
  assert.equal(placeCity([{ long_name: 'Haroonabad', types: ['locality'] }]), 'Haroonabad');
});

test('details require coordinates', () => {
  assert.equal(mapPlaceDetails({ name: 'Lahore' }), null);
  const mapped = mapPlaceDetails({
    place_id: 'abc',
    name: 'Lahore',
    formatted_address: 'Lahore, Punjab, Pakistan',
    address_components: [{ long_name: 'Lahore', types: ['locality'] }],
    geometry: { location: { lat: 31.52, lng: 74.35 } },
  });
  assert.equal(mapped.label, 'Lahore');
  assert.equal(mapped.lat, 31.52);
  assert.equal(mapped.lng, 74.35);
});
