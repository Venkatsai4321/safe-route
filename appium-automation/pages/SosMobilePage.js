import { BaseMobilePage } from './BaseMobilePage.js';

export class SosMobilePage extends BaseMobilePage {
  sosButton = '.sos-button';
  dialInput = "input[type='tel'][placeholder*='mobile number']";

  async verifySosButton() {
    return this.isDisplayed(this.sosButton, 8000);
  }
}
