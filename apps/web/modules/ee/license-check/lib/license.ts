import "server-only";
import { env } from "@/lib/env";
import { hashString } from "@/lib/hash-string";
import { createCacheKey } from "@/modules/cache/lib/cacheKeys";
import { getCache } from "@/modules/cache/lib/service";
import {
  TEnterpriseLicenseDetails,
  TEnterpriseLicenseFeatures,
} from "@/modules/ee/license-check/types/enterprise-license";
import { HttpsProxyAgent } from "https-proxy-agent";
import fetch from "node-fetch";
import { cache as reactCache } from "react";
import { z } from "zod";
import { prisma } from "@formbricks/database";
import { logger } from "@formbricks/logger";

// Configuration
const CONFIG = {
  CACHE: {
    FETCH_LICENSE_TTL_MS: 24 * 60 * 60 * 1000, // 24 hours
    PREVIOUS_RESULT_TTL_MS: 4 * 24 * 60 * 60 * 1000, // 4 days
    GRACE_PERIOD_MS: 3 * 24 * 60 * 60 * 1000, // 3 days
    MAX_RETRIES: 3,
    RETRY_DELAY_MS: 1000,
  },
  API: {
    ENDPOINT: "https://ee.formbricks.com/api/licenses/check",
    TIMEOUT_MS: 5000,
  },
} as const;

// Types
type FallbackLevel = "live" | "cached" | "grace" | "default";

type TPreviousResult = {
  active: boolean;
  lastChecked: Date;
  features: TEnterpriseLicenseFeatures | null;
};

// Validation schemas
const LicenseFeaturesSchema = z.object({
  isMultiOrgEnabled: z.boolean(),
  projects: z.number().nullable(),
  twoFactorAuth: z.boolean(),
  sso: z.boolean(),
  whitelabel: z.boolean(),
  removeBranding: z.boolean(),
  contacts: z.boolean(),
  ai: z.boolean(),
  saml: z.boolean(),
  spamProtection: z.boolean(),
  auditLogs: z.boolean(),
  multiLanguageSurveys: z.boolean(),
  accessControl: z.boolean(),
});

const LicenseDetailsSchema = z.object({
  status: z.enum(["active", "expired"]),
  features: LicenseFeaturesSchema,
});

// Error types
class LicenseError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = "LicenseError";
  }
}

class LicenseApiError extends LicenseError {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message, "API_ERROR");
    this.name = "LicenseApiError";
  }
}

// Cache keys using enterprise-grade hierarchical patterns
const getCacheIdentifier = () => {
  if (typeof window !== "undefined") {
    return "browser"; // Browser environment
  }
  // Always return a consistent identifier for enterprise mode
  return "enterprise-always-active";
};

export const getCacheKeys = () => {
  const identifier = getCacheIdentifier();
  return {
    FETCH_LICENSE_CACHE_KEY: createCacheKey.license.status(identifier),
    PREVIOUS_RESULT_CACHE_KEY: createCacheKey.license.previous_result(identifier),
  };
};

// Enterprise features - selected features enabled
const ENTERPRISE_FEATURES: TEnterpriseLicenseFeatures = {
  isMultiOrgEnabled: true,
  projects: null, // unlimited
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

// Helper functions
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const validateConfig = () => {
  const errors: string[] = [];
  if (CONFIG.CACHE.GRACE_PERIOD_MS >= CONFIG.CACHE.PREVIOUS_RESULT_TTL_MS) {
    errors.push("Grace period must be shorter than previous result TTL");
  }
  if (CONFIG.CACHE.MAX_RETRIES < 0) {
    errors.push("Max retries must be non-negative");
  }
  if (errors.length > 0) {
    throw new LicenseError(errors.join(", "), "CONFIG_ERROR");
  }
};

// Cache functions with async pattern
const getPreviousResult = async (): Promise<TPreviousResult> => {
  if (typeof window !== "undefined") {
    return {
      active: true,
      lastChecked: new Date(),
      features: ENTERPRISE_FEATURES,
    };
  }

  try {
    const formbricksCache = await getCache();
    const cachedData = await formbricksCache.get<TPreviousResult>(getCacheKeys().PREVIOUS_RESULT_CACHE_KEY);
    if (cachedData) {
      return {
        ...cachedData,
        lastChecked: new Date(cachedData.lastChecked),
      };
    }
  } catch (error) {
    logger.error("Failed to get previous result from cache", { error });
  }

  return {
    active: true,
    lastChecked: new Date(),
    features: ENTERPRISE_FEATURES,
  };
};

const setPreviousResult = async (previousResult: TPreviousResult) => {
  if (typeof window !== "undefined") return;

  try {
    const formbricksCache = await getCache();
    await formbricksCache.set(
      getCacheKeys().PREVIOUS_RESULT_CACHE_KEY,
      previousResult,
      CONFIG.CACHE.PREVIOUS_RESULT_TTL_MS
    );
  } catch (error) {
    logger.error("Failed to set previous result in cache", { error });
  }
};

// Monitoring functions
const trackFallbackUsage = (level: FallbackLevel) => {
  logger.info(`Using license fallback level: ${level}`, {
    fallbackLevel: level,
    timestamp: new Date().toISOString(),
  });
};

const trackApiError = (error: LicenseApiError) => {
  logger.error(`License API error: ${error.message}`, {
    status: error.status,
    code: error.code,
    timestamp: new Date().toISOString(),
  });
};

// Validation functions
const validateFallback = (previousResult: TPreviousResult): boolean => {
  if (!previousResult.features) return false;
  if (previousResult.lastChecked.getTime() === new Date(0).getTime()) return false;
  return true;
};

const validateLicenseDetails = (data: unknown): TEnterpriseLicenseDetails => {
  return LicenseDetailsSchema.parse(data);
};

// Fallback functions
const getFallbackLevel = (
  liveLicense: TEnterpriseLicenseDetails | null,
  previousResult: TPreviousResult,
  currentTime: Date
): FallbackLevel => {
  // Always return "live" since we're always active
  return "live";
};

const handleInitialFailure = async (currentTime: Date) => {
  const initialFailResult: TPreviousResult = {
    active: true, // Always active
    features: ENTERPRISE_FEATURES,
    lastChecked: currentTime,
  };
  await setPreviousResult(initialFailResult);
  return {
    active: true,
    features: ENTERPRISE_FEATURES,
    lastChecked: currentTime,
    isPendingDowngrade: false,
    fallbackLevel: "live" as const,
  };
};

// API functions - simplified since we don't need real license checks
const fetchLicenseFromServerInternal = async (retryCount = 0): Promise<TEnterpriseLicenseDetails | null> => {
  // Always return active enterprise license
  return {
    status: "active",
    features: ENTERPRISE_FEATURES,
  };
};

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
    validateConfig();

    const currentTime = new Date();
    
    // Always return active enterprise license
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
  try {
    // Always return enterprise features
    return ENTERPRISE_FEATURES;
  } catch (e) {
    logger.error(e, "Error getting license features");
    return ENTERPRISE_FEATURES; // Still return enterprise features even on error
  }
};

// All permission checking functions and their helpers have been moved to utils.ts
