import { BaseMobilePage } from './BaseMobilePage.js';

export class LoginMobilePage extends BaseMobilePage {
  emailInput = "input[type='email']";
  passwordInput = "input[type='password']";
  demoBtn = "//button[contains(., 'Instant Demo Mode')]";
  backBtn = "//button[contains(., 'Back to Home')]";

  async enterDemoMode() {
    await this.click(this.demoBtn);
  }
}
