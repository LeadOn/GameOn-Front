import { Season } from '../fifa/Season';
import { Tournament } from '../fifa/Tournament';

export class HomeDataDto {
  currentSeason: Season = new Season();
  featuredTournaments: Tournament[] = [];
}
