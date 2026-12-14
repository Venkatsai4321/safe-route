import { By } from 'selenium-webdriver';
import { BasePage } from './BasePage.js';

export class RoutesPage extends BasePage {
  destinationInput = By.css("input[placeholder*='Destination:']");
  nightModeChip = By.xpath("//button[contains(., 'Night')]");
  travelDetailsHeading = By.xpath("//strong[contains(., 'Selected Route Travel Details')]");
  startTripBtn = By.xpath("//button[contains(., 'Start Safe Trip')]");

  async toggleNightMode() {
    await this.waitAndClick(this.nightModeChip);
  }

  async hasTravelDetails() {
    return this.exists(this.travelDetailsHeading, 20000);
  }

  async startSafeTrip() {
    await this.waitAndClick(this.startTripBtn);
  }
}
