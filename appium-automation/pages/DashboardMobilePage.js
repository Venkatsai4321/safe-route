import { BaseMobilePage } from './BaseMobilePage.js';

export class DashboardMobilePage extends BaseMobilePage {
  hero = '.dashboard-hero';
  bottomTab = (label) => `//nav[contains(@class,'bottom-nav')]//button[contains(., '${label}')]`;

  async isLoaded() {
    return this.isDisplayed(this.hero, 10000);
  }

  async tapBottomTab(label) {
    await this.click(this.bottomTab(label));
  }
}
