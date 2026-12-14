import { logging } from 'selenium-webdriver';
import { CONFIG } from '../config/env.js';
import { waitVisible } from '../utils/waitHelpers.js';

export class BasePage {
  constructor(driver) {
    this.driver = driver;
  }

  async openBase() {
    await this.driver.get(CONFIG.baseUrl);
  }

  async waitAndClick(locator) {
    const el = await waitVisible(this.driver, locator);
    await this.driver.executeScript(
      "arguments[0].scrollIntoView({block:'center', inline:'nearest'});",
      el,
    );
    try {
      await el.click();
    } catch {
      await this.driver.executeScript('arguments[0].click();', el);
    }
    return el;
  }

  async waitAndType(locator, text) {
    const el = await waitVisible(this.driver, locator);
    await el.clear();
    await el.sendKeys(text);
    return el;
  }

  async getText(locator) {
    const el = await waitVisible(this.driver, locator);
    return el.getText();
  }

  async exists(locator, timeout = 4000) {
    try {
      await waitVisible(this.driver, locator, timeout);
      return true;
    } catch {
      return false;
    }
  }

  async getBrowserLogs() {
    try {
      return await this.driver.manage().logs().get(logging.Type.BROWSER);
    } catch {
      return [];
    }
  }
}
