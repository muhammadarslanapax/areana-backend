export type AddressComponent = {
  long_name?: string;
  short_name?: string;
  types?: string[];
};

export type AutocompletePrediction = {
  place_id?: string;
  description?: string;
  structured_formatting?: {
    main_text?: string;
    secondary_text?: string;
  };
};

export type MappedPlace = {
  id: string;
  primaryText: string;
  secondaryText: string;
  label: string;
  lat?: number;
  lng?: number;
  /** Locality / city name from address components, when Google returns one. */
  city?: string;
  /** Neighborhood or sublocality, when the pick is an area rather than a city. */
  area?: string;
  types?: string[];
  /** True when the pick is a city/tehsil and listings should filter by city. */
  isCity?: boolean;
};

const CITY_PLACE_TYPES = new Set([
  'locality',
  'postal_town',
  'administrative_area_level_2',
  'administrative_area_level_3',
]);

const AREA_PLACE_TYPES = new Set([
  'sublocality',
  'sublocality_level_1',
  'sublocality_level_2',
  'neighborhood',
  'route',
  'street_address',
  'premise',
  'point_of_interest',
  'establishment',
]);

function component(parts: AddressComponent[], type: string): string {
  const hit = parts.find((part) => (part.types ?? []).includes(type));
  return (hit?.long_name ?? '').trim();
}

export function placeArea(parts: AddressComponent[] | undefined): string {
  const list = parts ?? [];
  return (
    component(list, 'sublocality_level_1') ||
    component(list, 'neighborhood') ||
    component(list, 'sublocality') ||
    component(list, 'sublocality_level_2')
  );
}

export function placeCity(parts: AddressComponent[] | undefined): string {
  const list = parts ?? [];
  return (
    component(list, 'locality') ||
    component(list, 'administrative_area_level_2') ||
    component(list, 'postal_town')
  );
}

/**
 * City-level picks (Lahore, Haroonabad) should filter listings by city.
 * Neighborhoods and landmarks stay distance searches.
 */
export function isCityPlace(input: {
  types?: string[];
  primaryType?: string;
  city?: string;
  area?: string;
  label?: string;
  name?: string;
}): boolean {
  const types = (input.types ?? []).map((type) => type.trim()).filter(Boolean);
  const primary = (input.primaryType ?? '').trim();
  if (primary && AREA_PLACE_TYPES.has(primary)) return false;
  if (primary && CITY_PLACE_TYPES.has(primary)) return true;
  const hasCityType = types.some((type) => CITY_PLACE_TYPES.has(type));
  const hasAreaType = types.some((type) => AREA_PLACE_TYPES.has(type));
  if (hasCityType && !hasAreaType) return true;
  const city = (input.city ?? '').trim();
  const area = (input.area ?? '').trim();
  const label = (input.label ?? input.name ?? '').trim();
  return Boolean(city && !area && label && label.toLowerCase() === city.toLowerCase());
}

const GENERIC_PLACE = /^(current location|nearby|near me)$/i;

export function isGenericPlaceLabel(value: string | undefined): boolean {
  const label = (value ?? '').trim();
  return !label || GENERIC_PLACE.test(label);
}

/** Prefer the area name. A formatted address fills in when the label is generic. */
export function withPlaceName(place: MappedPlace): MappedPlace | null {
  if (!isGenericPlaceLabel(place.label)) return place;
  const address = place.secondaryText.trim();
  if (isGenericPlaceLabel(address)) return null;
  const short = address
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(', ');
  if (isGenericPlaceLabel(short)) return null;
  return { ...place, primaryText: short, label: short };
}

/** Area + city for the Explore search field. Never returns "Nearby". */
export function formatLocationLabel(
  parts: AddressComponent[] | undefined,
  fallback: string,
): string {
  const area = placeArea(parts);
  const city = placeCity(parts);
  if (area && city && area.toLowerCase() !== city.toLowerCase()) {
    return `${area}, ${city}`;
  }
  return city || area || fallback.trim();
}

export function mapAutocompletePredictions(
  predictions: AutocompletePrediction[] | undefined,
): MappedPlace[] {
  const out: MappedPlace[] = [];
  for (const prediction of predictions ?? []) {
    const id = (prediction.place_id ?? '').trim();
    if (!id) continue;
    const primary =
      (prediction.structured_formatting?.main_text ?? '').trim() ||
      (prediction.description ?? '').split(',')[0]?.trim() ||
      '';
    if (!primary) continue;
    const secondary = (prediction.structured_formatting?.secondary_text ?? '').trim();
    out.push({
      id,
      primaryText: primary,
      secondaryText: secondary,
      label: secondary ? `${primary}, ${secondary.split(',')[0]!.trim()}` : primary,
    });
  }
  return out;
}

export type NewPlacePrediction = {
  placeId?: string;
  place?: string;
  text?: { text?: string };
  structuredFormat?: {
    mainText?: { text?: string };
    secondaryText?: { text?: string };
  };
};

export type NewPlaceDetails = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  primaryType?: string;
  addressComponents?: Array<{
    longText?: string;
    shortText?: string;
    types?: string[];
  }>;
};

function placeIdFromNew(placeId?: string, place?: string): string {
  const raw = (placeId ?? place ?? '').trim();
  return raw.startsWith('places/') ? raw.slice('places/'.length) : raw;
}

/** Places API (New) autocomplete → the same MappedPlace list as legacy. */
export function mapNewAutocomplete(
  suggestions:
    | Array<{ placePrediction?: NewPlacePrediction }>
    | undefined,
): MappedPlace[] {
  return mapAutocompletePredictions(
    (suggestions ?? []).map((suggestion) => {
      const prediction = suggestion.placePrediction ?? {};
      return {
        place_id: placeIdFromNew(prediction.placeId, prediction.place),
        description: prediction.text?.text,
        structured_formatting: {
          main_text: prediction.structuredFormat?.mainText?.text,
          secondary_text: prediction.structuredFormat?.secondaryText?.text,
        },
      };
    }),
  );
}

export function mapNewPlaceDetails(body: NewPlaceDetails): MappedPlace | null {
  return mapPlaceDetails({
    place_id: placeIdFromNew(body.id),
    name: body.displayName?.text,
    formatted_address: body.formattedAddress,
    types: body.types,
    primaryType: body.primaryType,
    address_components: (body.addressComponents ?? []).map((part) => ({
      long_name: part.longText,
      short_name: part.shortText,
      types: part.types,
    })),
    geometry: {
      location: {
        lat: body.location?.latitude,
        lng: body.location?.longitude,
      },
    },
  });
}

export function mapPlaceDetails(body: {
  place_id?: string;
  name?: string;
  formatted_address?: string;
  types?: string[];
  primaryType?: string;
  address_components?: AddressComponent[];
  geometry?: { location?: { lat?: number; lng?: number } };
}): MappedPlace | null {
  const lat = body.geometry?.location?.lat;
  const lng = body.geometry?.location?.lng;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  const name = (body.name ?? '').trim();
  const address = (body.formatted_address ?? '').trim();
  const label = formatLocationLabel(body.address_components, name || address);
  if (!label) return null;
  const city = placeCity(body.address_components);
  const area = placeArea(body.address_components);
  const types = (body.types ?? []).map((type) => type.trim()).filter(Boolean);
  return {
    id: (body.place_id ?? '').trim(),
    primaryText: name || label,
    secondaryText: address,
    label,
    lat,
    lng,
    ...(city ? { city } : {}),
    ...(area ? { area } : {}),
    ...(types.length ? { types } : {}),
    isCity: isCityPlace({
      types,
      primaryType: body.primaryType,
      city,
      area,
      label,
      name,
    }),
  };
}
