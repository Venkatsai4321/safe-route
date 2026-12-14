import { By } from 'selenium-webdriver';
import { BasePage } from './BasePage.js';

export class LandingPage extends BasePage {
  heroTitle = By.css('.landing-title');
  signInBtn = By.xpath("//button[contains(., 'Sign In')]");
  createAccountBtn = By.xpath("//button[contains(., 'Create Account')]");
  demoBtn = By.xpath("//button[contains(., 'Instant Demo Mode')]");
  themeToggleBtn = By.css("button[aria-label='Toggle Theme']");
  langSelect = By.css("select[aria-label='Language']");

  async open() {
    await this.openBase();
    await this.getText(this.heroTitle);
  }

  async goToSignIn() {
    await this.waitAndClick(this.signInBtn);
  }

  async startDemoMode() {
    await this.waitAndClick(this.demoBtn);
  }

  async toggleTheme() {
    await this.waitAndClick(this.themeToggleBtn);
  }

  async selectLanguage(code) {
    const el = await this.waitAndClick(this.langSelect);
    await el.sendKeys(code);
  }
}
