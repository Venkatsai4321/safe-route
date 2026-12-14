import { BaseMobilePage } from './BaseMobilePage.js';

export class TrackMobilePage extends BaseMobilePage {
  insightsHeading = "//h2[contains(., 'Safety Insights')]";
  tryChip = "//button[contains(., 'Try SR-')]";

  async verifyInsights() {
    return this.isDisplayed(this.insightsHeading, 8000);
  }
}
