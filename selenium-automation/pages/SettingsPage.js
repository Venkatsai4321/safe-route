import { By } from 'selenium-webdriver';
import { BasePage } from './BasePage.js';

export class SettingsPage extends BasePage {
  parentHeading = By.xpath("//h3[contains(., 'Parents & Emergency Alert Contacts')]");
  darkThemeBtn = By.xpath("//button[contains(@class,'choice-tile') and contains(., 'Dark')]");
  lightThemeBtn = By.xpath("//button[contains(@class,'choice-tile') and contains(., 'Light')]");
  hindiLangBtn = By.xpath("//button[contains(@class,'choice-tile') and contains(., 'Hindi')]");
  englishLangBtn = By.xpath("//button[contains(@class,'choice-tile') and contains(., 'English')]");

  async switchToDarkAndBack() {
    await this.waitAndClick(this.darkThemeBtn);
    const themeAttr = await this.driver.executeScript(
      "return document.documentElement.getAttribute('data-theme');",
    );
    await this.waitAndClick(this.lightThemeBtn);
    return themeAttr === 'dark';
  }
}
