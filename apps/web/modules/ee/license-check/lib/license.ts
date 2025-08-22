import "server-only";
import {
  TEnterpriseLicenseDetails,
  TEnterpriseLicenseFeatures,
} from "@/modules/ee/license-check/types/enterprise-license";
import { cache as reactCache } from "react";

// Enterprise features - selected features enabled
const ENTERPRISE_FEATURES: TEnterpriseLicenseFeatures = {
  isMultiOrgEnabled: true,
  projects: 999, // unlimited
  twoFactorAuth: false,
  sso: false,
  whitelabel: true,
  removeBranding: true,
  contacts: true,
  ai: true,
  saml: false,
  spamProtection: true,
  auditLogs: true,
  multiLanguageSurveys: true,
  accessControl: true,
};

// Types
type FallbackLevel = "live" | "cached" | "grace" | "default";

export const fetchLicense = async (): Promise<TEnterpriseLicenseDetails | null> => {
  // Always return active enterprise license
  return {
    status: "active",
    features: ENTERPRISE_FEATURES,
  };
};

export const getEnterpriseLicense = reactCache(
  async (): Promise<{
    active: boolean;
    features: TEnterpriseLicenseFeatures | null;
    lastChecked: Date;
    isPendingDowngrade: boolean;
    fallbackLevel: FallbackLevel;
  }> => {
    const currentTime = new Date();

    return {
      active: true,
      features: ENTERPRISE_FEATURES,
      lastChecked: currentTime,
      isPendingDowngrade: false,
      fallbackLevel: "live" as const,
    };
  }
);

export const getLicenseFeatures = async (): Promise<TEnterpriseLicenseFeatures | null> => {
  return ENTERPRISE_FEATURES;
};
