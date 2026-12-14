import { BaseMobilePage } from './BaseMobilePage.js';

export class AlertsMobilePage extends BaseMobilePage {
  reportBtn = "//button[contains(., 'Report')]";
  modalTitle = "//h3[contains(., 'Report Safety Update')]";

  async openReportSheet() {
    await this.click(this.reportBtn);
    return this.isDisplayed(this.modalTitle, 6000);
  }
}
