import { By } from 'selenium-webdriver';
import { BasePage } from './BasePage.js';

export class SosPage extends BasePage {
  sosButton = By.css('.sos-button');
  dialInput = By.css("input[type='tel'][placeholder*='mobile number']");
  callNowBtn = By.xpath("//button[contains(., 'Call Now')]");
  addGuardianBtn = By.xpath("//button[contains(., 'Add')]");
  sirenBtn = By.xpath("//button[contains(., 'Loud Siren') or contains(., 'Stop Siren')]");

  async isReady() {
    return this.exists(this.sosButton, 6000);
  }
}
