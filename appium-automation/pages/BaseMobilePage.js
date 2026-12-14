export class BaseMobilePage {
  constructor(driver) {
    this.driver = driver;
  }

  async click(selector) {
    const el = await this.driver.$(selector);
    await el.waitForDisplayed({ timeout: 12000 });
    await el.click();
    return el;
  }

  async type(selector, value) {
    const el = await this.driver.$(selector);
    await el.waitForDisplayed({ timeout: 12000 });
    await el.setValue(value);
    return el;
  }

  async isDisplayed(selector, timeout = 8000) {
    try {
      const el = await this.driver.$(selector);
      await el.waitForDisplayed({ timeout });
      return true;
    } catch {
      return false;
    }
  }
}
