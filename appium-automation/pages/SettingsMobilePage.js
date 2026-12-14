import { BaseMobilePage } from './BaseMobilePage.js';

export class SettingsMobilePage extends BaseMobilePage {
  parentHeading = "//h3[contains(., 'Parents & Emergency Alert Contacts')]";
  darkTile = "//button[contains(@class,'choice-tile') and contains(., 'Dark')]";
  lightTile = "//button[contains(@class,'choice-tile') and contains(., 'Light')]";

  async verifyParentsSection() {
    return this.isDisplayed(this.parentHeading, 8000);
  }
}
