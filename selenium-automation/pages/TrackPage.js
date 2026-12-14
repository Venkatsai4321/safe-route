import { By } from 'selenium-webdriver';
import { BasePage } from './BasePage.js';

export class TrackPage extends BasePage {
  lookupInput = By.css("input[placeholder='SR-9521']");
  trackBtn = By.xpath("//button[contains(., 'Track')]");
  tryDemoChip = By.xpath("//button[contains(., 'Try SR-')]");
  insightsHeading = By.xpath("//h2[contains(., 'Safety Insights')]");

  async lookupSampleTrip() {
    if (await this.exists(this.tryDemoChip, 3000)) {
      await this.waitAndClick(this.tryDemoChip);
      return true;
    }
    return false;
  }
}
