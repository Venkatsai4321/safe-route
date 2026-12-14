import { By } from 'selenium-webdriver';
import { BasePage } from './BasePage.js';

export class LoginPage extends BasePage {
  backBtn = By.xpath("//button[contains(., 'Back to Home')]");
  emailInput = By.css("input[type='email']");
  passwordInput = By.css("input[type='password']");
  submitBtn = By.css("button[type='submit']");
  demoBtn = By.xpath("//button[contains(., 'Instant Demo Mode')]");
  createTabBtn = By.xpath("//div[contains(@class,'card')]//button[contains(., 'Create Account')]");

  async enterDemoMode() {
    await this.waitAndClick(this.demoBtn);
  }

  async goBackToLanding() {
    await this.waitAndClick(this.backBtn);
  }
}
