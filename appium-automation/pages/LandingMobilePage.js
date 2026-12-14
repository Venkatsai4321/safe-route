import { BaseMobilePage } from './BaseMobilePage.js';

export class LandingMobilePage extends BaseMobilePage {
  heroTitle = '.landing-title';
  signInBtn = "//button[contains(., 'Sign In')]";
  demoBtn = "//button[contains(., 'Instant Demo Mode')]";

  async isLoaded() {
    return this.isDisplayed(this.heroTitle, 12000);
  }

  async tapSignIn() {
    await this.click(this.signInBtn);
  }

  async tapDemoMode() {
    await this.click(this.demoBtn);
  }
}
