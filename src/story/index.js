import { cockpitSpots } from './spots/cockpit.js';
import { engineeringSpots } from './spots/engineering.js';
import { exteriorSpots } from './spots/exterior.js';

export * from './progression.js';

export function spots(game) {
  return {
    cockpit: cockpitSpots(game),
    engineering: engineeringSpots(game),
    exterior: exteriorSpots(game),
  };
}
