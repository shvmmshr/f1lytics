/** Where a Grand Prix is held. Identity only: dates, rounds and formats belong to a season calendar. */
export interface Venue {
  name: string;
  country: string;
  countryCode: string;
  city: string;
  coordinates: { lat: number; lng: number };
}

export const VENUES = {
  albert_park: { name: "Albert Park", country: "Australia", countryCode: "AU", city: "Melbourne", coordinates: { lat: -37.8497, lng: 144.968 } },
  shanghai: { name: "Shanghai International Circuit", country: "China", countryCode: "CN", city: "Shanghai", coordinates: { lat: 31.3389, lng: 121.2198 } },
  suzuka: { name: "Suzuka International Racing Course", country: "Japan", countryCode: "JP", city: "Suzuka", coordinates: { lat: 34.8431, lng: 136.5407 } },
  bahrain: { name: "Bahrain International Circuit", country: "Bahrain", countryCode: "BH", city: "Sakhir", coordinates: { lat: 26.0325, lng: 50.5106 } },
  jeddah: { name: "Jeddah Corniche Circuit", country: "Saudi Arabia", countryCode: "SA", city: "Jeddah", coordinates: { lat: 21.6319, lng: 39.1044 } },
  miami: { name: "Miami International Autodrome", country: "United States", countryCode: "US", city: "Miami", coordinates: { lat: 25.9581, lng: -80.2389 } },
  montreal: { name: "Circuit Gilles Villeneuve", country: "Canada", countryCode: "CA", city: "Montreal", coordinates: { lat: 45.5017, lng: -73.5228 } },
  monaco: { name: "Circuit de Monaco", country: "Monaco", countryCode: "MC", city: "Monte Carlo", coordinates: { lat: 43.7347, lng: 7.4206 } },
  barcelona: { name: "Circuit de Barcelona-Catalunya", country: "Spain", countryCode: "ES", city: "Barcelona", coordinates: { lat: 41.57, lng: 2.2611 } },
  spielberg: { name: "Red Bull Ring", country: "Austria", countryCode: "AT", city: "Spielberg", coordinates: { lat: 47.2197, lng: 14.7647 } },
  silverstone: { name: "Silverstone Circuit", country: "United Kingdom", countryCode: "GB", city: "Silverstone", coordinates: { lat: 52.0786, lng: -1.0169 } },
  spa: { name: "Circuit de Spa-Francorchamps", country: "Belgium", countryCode: "BE", city: "Stavelot", coordinates: { lat: 50.4372, lng: 5.9714 } },
  budapest: { name: "Hungaroring", country: "Hungary", countryCode: "HU", city: "Budapest", coordinates: { lat: 47.5789, lng: 19.2486 } },
  zandvoort: { name: "Circuit Zandvoort", country: "Netherlands", countryCode: "NL", city: "Zandvoort", coordinates: { lat: 52.3888, lng: 4.5409 } },
  monza: { name: "Autodromo Nazionale Monza", country: "Italy", countryCode: "IT", city: "Monza", coordinates: { lat: 45.6156, lng: 9.2811 } },
  madrid: { name: "Madring", country: "Spain", countryCode: "ES", city: "Madrid", coordinates: { lat: 40.4168, lng: -3.7038 } },
  baku: { name: "Baku City Circuit", country: "Azerbaijan", countryCode: "AZ", city: "Baku", coordinates: { lat: 40.3725, lng: 49.8533 } },
  sepang: { name: "Sepang International Circuit", country: "Malaysia", countryCode: "MY", city: "Kuala Lumpur", coordinates: { lat: 2.76083, lng: 101.738 } },
  singapore: { name: "Marina Bay Street Circuit", country: "Singapore", countryCode: "SG", city: "Singapore", coordinates: { lat: 1.2914, lng: 103.8636 } },
  austin: { name: "Circuit of the Americas", country: "United States", countryCode: "US", city: "Austin", coordinates: { lat: 30.1328, lng: -97.6411 } },
  mexico_city: { name: "Autodromo Hermanos Rodriguez", country: "Mexico", countryCode: "MX", city: "Mexico City", coordinates: { lat: 19.4042, lng: -99.0907 } },
  interlagos: { name: "Autodromo Jose Carlos Pace", country: "Brazil", countryCode: "BR", city: "Sao Paulo", coordinates: { lat: -23.7036, lng: -46.6997 } },
  las_vegas: { name: "Las Vegas Strip Circuit", country: "United States", countryCode: "US", city: "Las Vegas", coordinates: { lat: 36.1147, lng: -115.1728 } },
  lusail: { name: "Lusail International Circuit", country: "Qatar", countryCode: "QA", city: "Lusail", coordinates: { lat: 25.49, lng: 51.4542 } },
  yas_marina: { name: "Yas Marina Circuit", country: "United Arab Emirates", countryCode: "AE", city: "Abu Dhabi", coordinates: { lat: 24.4672, lng: 54.6031 } },
  portimao: { name: "Autódromo Internacional do Algarve", country: "Portugal", countryCode: "PT", city: "Portimão", coordinates: { lat: 37.227, lng: -8.6267 } },
  istanbul: { name: "Istanbul Park", country: "Türkiye", countryCode: "TR", city: "Istanbul", coordinates: { lat: 40.9517, lng: 29.405 } },
} as const satisfies Record<string, Venue>;

export type VenueId = keyof typeof VENUES;
