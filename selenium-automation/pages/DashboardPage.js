import { By } from 'selenium-webdriver';
import { BasePage } from './BasePage.js';

export class DashboardPage extends BasePage {
  heroSection = By.css('.dashboard-hero');
  kpiCards = By.css('.dashboard-kpi');
  sideNavBtn = (label) =>
    By.xpath(`//aside[contains(@class,'side-nav')]//button[contains(., '${label}')]`);
  bottomNavBtn = (label) =>
    By.xpath(`//nav[contains(@class,'bottom-nav')]//button[contains(., '${label}')]`);

  async navigateTab(label) {
    const isDesktop = await this.exists(this.sideNavBtn(label), 1500);
    if (isDesktop) {
      await this.waitAndClick(this.sideNavBtn(label));
    } else {
      await this.waitAndClick(this.bottomNavBtn(label));
    }
  }
}
