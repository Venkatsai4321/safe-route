import { BaseMobilePage } from './BaseMobilePage.js';

export class RoutesMobilePage extends BaseMobilePage {
  travelDetails = "//strong[contains(., 'Selected Route Travel Details')]";
  nightChip = "//button[contains(., 'Night')]";

  async verifyTravelSummary() {
    return this.isDisplayed(this.travelDetails, 10000);
  }
}
