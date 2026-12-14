import { By } from 'selenium-webdriver';
import { BasePage } from './BasePage.js';

export class AlertsPage extends BasePage {
  reportBtn = By.xpath("//button[contains(., 'Report')]");
  modalTitle = By.xpath("//h3[contains(., 'Report Safety Update')]");
  titleInput = By.css("input[placeholder*='Dark alley']");
  publishBtn = By.xpath("//button[contains(., 'Publish Safety Report')]");

  async openReportModal() {
    await this.waitAndClick(this.reportBtn);
    return this.exists(this.modalTitle, 5000);
  }
}
