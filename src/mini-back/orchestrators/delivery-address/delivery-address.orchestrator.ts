import { EsriProvider } from "leaflet-geosearch";

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export type GeocodeResult =
  | {
      success: true;
      coordinates: Coordinates;
    }
  | {
      success: false;
      reason: "EMPTY" | "NOT_FOUND" | "ERROR";
    };

// Límites de Concepción del Uruguay
export const CDU_BOUNDS = {
  minLat: -32.545,
  maxLat: -32.425,
  minLon: -58.32,
  maxLon: -58.175,
};

export function isInsideBounds(
  latitude: number,
  longitude: number,
  bounds = CDU_BOUNDS
): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= bounds.minLat &&
    latitude <= bounds.maxLat &&
    longitude >= bounds.minLon &&
    longitude <= bounds.maxLon
  );
}

function cleanAddress(address: string): string {
  return address
    .replace(
      /concepción del uruguay|concepcion del uruguay|entre ríos|entre rios|argentina/gi,
      ""
    )
    .replace(/,\s*$/, "")
    .trim();
}

const provider = new EsriProvider({
  params: {
    searchExtent: JSON.stringify({
      xmin: CDU_BOUNDS.minLon,
      ymin: CDU_BOUNDS.minLat,
      xmax: CDU_BOUNDS.maxLon,
      ymax: CDU_BOUNDS.maxLat,
      spatialReference: { wkid: 4326 },
    }),
  },
});

/**
 * Consulta Esri y devuelve las coordenadas si caen dentro de los límites configurados.
 */
export async function geocodeAddress(rawAddress: string): Promise<GeocodeResult> {
  const address = rawAddress.trim();

  if (!address) {
    return {
      success: false,
      reason: "EMPTY",
    };
  }

  try {
    const clean = cleanAddress(address);
    const query = `${clean || address}, Concepción del Uruguay, Entre Ríos, Argentina`;

    const response = await provider.search({ query });

    const match = (response ?? []).find((item) => {
      const latitude = Number(item.y);
      const longitude = Number(item.x);

      return isInsideBounds(latitude, longitude);
    });

    if (!match) {
      return {
        success: false,
        reason: "NOT_FOUND",
      };
    }

    return {
      success: true,
      coordinates: {
        latitude: Number(match.y),
        longitude: Number(match.x),
      },
    };
  } catch {
    return {
      success: false,
      reason: "ERROR",
    };
  }
}