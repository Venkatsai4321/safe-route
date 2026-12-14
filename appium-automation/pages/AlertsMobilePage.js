import { BaseMobilePage } from './BaseMobilePage.js';

export class AlertsMobilePage extends BaseMobilePage {
  reportBtn = "//button[contains(., 'Report')]";
  modalTitle = "//h3[contains(., 'Report Safety Update')]";
  closeModalBtn = "//div[contains(@class,'modal-sheet')]//button[not(@type='submit')]";

  async openReportSheet() {
    await this.click(this.reportBtn);
    return this.isDisplayed(this.modalTitle, 6000);
  }

  async closeReportSheet() {
    if (await this.isDisplayed(this.closeModalBtn, 2000)) {
      await this.click(this.closeModalBtn);
    }
  }
}
