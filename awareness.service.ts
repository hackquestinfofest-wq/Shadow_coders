import { AWARENESS_VIDEOS } from "../data/awarenessVideos";
import { FAKE_MESSAGE_DEMOS } from "../data/fakeMessageDemos";
import { MOCK_GOA_ALERTS } from "../data/mockAlerts";
import { DAILY_SAFETY_TIPS_30 } from "../data/safetyTips";
import { AWARENESS_CARDS } from "../data/scamCategories";
import { SCAM_SCENARIOS } from "../data/scamScenarios";
import type {
  AwarenessCardItem,
  AwarenessVideoItem,
  DailySafetyTipItem,
  FakeMessageDemoItem,
  GoaCommunityAlert,
  ScamScenarioItem,
} from "../types/awareness";

export interface AwarenessService {
  fetchGoaAlerts(filters?: {
    category?: string;
    location?: string;
    simulateError?: boolean;
  }): Promise<GoaCommunityAlert[]>;
  getAwarenessCards(): AwarenessCardItem[];
  getScamScenarios(): ScamScenarioItem[];
  getFakeMessageDemos(): FakeMessageDemoItem[];
  getDailySafetyTips(): DailySafetyTipItem[];
  getAwarenessVideos(): AwarenessVideoItem[];
}

class LocalDemoAwarenessService implements AwarenessService {
  async fetchGoaAlerts(filters?: {
    category?: string;
    location?: string;
    simulateError?: boolean;
  }): Promise<GoaCommunityAlert[]> {
    await new Promise((resolve) => window.setTimeout(resolve, 140));
    if (filters?.simulateError) {
      throw new Error("Simulated network error loading community alerts.");
    }
    const category = filters?.category || "All Categories";
    const location = filters?.location || "All Locations";

    return MOCK_GOA_ALERTS.filter((alert) => {
      const catMatch =
        category === "All Categories" ||
        alert.category.toLowerCase() === category.toLowerCase();
      const locMatch =
        location === "All Locations" ||
        alert.affectedLocation.toLowerCase() === location.toLowerCase();
      return catMatch && locMatch;
    }).sort((a, b) => (a.publishedAt > b.publishedAt ? -1 : 1));
  }

  getAwarenessCards(): AwarenessCardItem[] {
    return AWARENESS_CARDS;
  }

  getScamScenarios(): ScamScenarioItem[] {
    return SCAM_SCENARIOS;
  }

  getFakeMessageDemos(): FakeMessageDemoItem[] {
    return FAKE_MESSAGE_DEMOS;
  }

  getDailySafetyTips(): DailySafetyTipItem[] {
    return DAILY_SAFETY_TIPS_30;
  }

  getAwarenessVideos(): AwarenessVideoItem[] {
    return AWARENESS_VIDEOS;
  }
}

export const awarenessService: AwarenessService = new LocalDemoAwarenessService();
