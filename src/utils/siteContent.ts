import { LocalizedTextOverride, SiteContentConfig } from '../types.ts';
import { Language, Translations } from '../i18n/translations.ts';

const LOCAL_HIDDEN_PROPS_KEY = 'homeluxe_hidden_props';
const LOCAL_SITE_CONTENT_KEY = 'homeluxe_site_content_cache';

export const DEFAULT_SITE_CONTENT: SiteContentConfig = {
  hiddenPropertyIds: [],
  sections: {
    showAnnouncementBar: true,
    showBenefitsRow: true,
    showFeaturedProperties: true,
    showValuationBanner: true,
    showWhyChooseUs: true,
    showNewsletter: true,
  },
  announcement: {
    phone: '(800) 123-4567',
  },
  hero: {
    imageUrl: undefined,
  },
  featured: {},
  valuationBanner: {
    sampleEstimateAmount: '$875,000',
    marketTrendBadge: '+12.5%',
    imageUrl: undefined,
  },
  whyChooseUs: {},
  newsletter: {},
  footer: {
    phone: '(800) 123-4567',
    email: 'info@homeluxe.com',
    address: '123 Real Estate Blvd, Suite 100, Los Angeles, CA 90001',
  },
  socials: {
    facebook: 'https://facebook.com',
    instagram: 'https://instagram.com',
    twitter: 'https://twitter.com',
    linkedin: 'https://linkedin.com',
  },
};

export function getLocalHiddenPropertyIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_HIDDEN_PROPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function saveLocalHiddenPropertyIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_HIDDEN_PROPS_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // Ignore storage errors
  }
}

export function loadLocalSiteContentCache(): SiteContentConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LOCAL_SITE_CONTENT_KEY);
    if (!raw) return null;
    return mergeSiteContent(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveLocalSiteContentCache(config: SiteContentConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_SITE_CONTENT_KEY, JSON.stringify(config));
  } catch {
    // Ignore quota or storage errors
  }
}

export function mergeSiteContent(raw?: Partial<SiteContentConfig> | null): SiteContentConfig {
  const safe = raw || {};
  return {
    hiddenPropertyIds: Array.isArray(safe.hiddenPropertyIds)
      ? Array.from(new Set(safe.hiddenPropertyIds.map(String)))
      : [],
    sections: {
      showAnnouncementBar: safe.sections?.showAnnouncementBar !== false,
      showBenefitsRow: safe.sections?.showBenefitsRow !== false,
      showFeaturedProperties: safe.sections?.showFeaturedProperties !== false,
      showValuationBanner: safe.sections?.showValuationBanner !== false,
      showWhyChooseUs: safe.sections?.showWhyChooseUs !== false,
      showNewsletter: safe.sections?.showNewsletter !== false,
    },
    announcement: {
      ...DEFAULT_SITE_CONTENT.announcement,
      ...(safe.announcement || {}),
    },
    hero: {
      ...DEFAULT_SITE_CONTENT.hero,
      ...(safe.hero || {}),
    },
    featured: {
      ...DEFAULT_SITE_CONTENT.featured,
      ...(safe.featured || {}),
    },
    valuationBanner: {
      ...DEFAULT_SITE_CONTENT.valuationBanner,
      ...(safe.valuationBanner || {}),
    },
    whyChooseUs: {
      ...DEFAULT_SITE_CONTENT.whyChooseUs,
      ...(safe.whyChooseUs || {}),
    },
    newsletter: {
      ...DEFAULT_SITE_CONTENT.newsletter,
      ...(safe.newsletter || {}),
    },
    footer: {
      ...DEFAULT_SITE_CONTENT.footer,
      ...(safe.footer || {}),
    },
    socials: {
      ...DEFAULT_SITE_CONTENT.socials,
      ...(safe.socials || {}),
    },
    updatedAt: safe.updatedAt,
  };
}

function pickText(
  override: LocalizedTextOverride | undefined,
  lang: Language,
  fallback: string
): string {
  if (!override) return fallback;
  const val = override[lang];
  if (val !== undefined) return val;
  return fallback;
}

/**
 * Removes undefined keys recursively before saving to Firestore, and guards against oversized images.
 */
export function sanitizeSiteContentForFirestore(config: SiteContentConfig): Record<string, any> {
  const cleanObject = (obj: Record<string, any>): Record<string, any> => {
    const result: Record<string, any> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        result[key] = value;
      } else if (value && typeof value === 'object') {
        result[key] = cleanObject(value);
      } else {
        result[key] = value;
      }
    }
    return result;
  };

  const sanitized = cleanObject({
    ...config,
    updatedAt: new Date().toISOString(),
  });

  if (sanitized.hero?.imageUrl && typeof sanitized.hero.imageUrl === 'string') {
    if (sanitized.hero.imageUrl.startsWith('blob:') || sanitized.hero.imageUrl.length > 450_000) {
      delete sanitized.hero.imageUrl;
    }
  }
  if (
    sanitized.valuationBanner?.imageUrl &&
    typeof sanitized.valuationBanner.imageUrl === 'string'
  ) {
    if (
      sanitized.valuationBanner.imageUrl.startsWith('blob:') ||
      sanitized.valuationBanner.imageUrl.length > 450_000
    ) {
      delete sanitized.valuationBanner.imageUrl;
    }
  }

  return sanitized;
}

/**
 * Applies saved Firestore SiteContentConfig overrides cleanly onto the active Translations object.
 */
export function applySiteContentToTranslations(
  baseT: Translations,
  lang: Language,
  siteContent?: SiteContentConfig | null
): Translations {
  if (!siteContent) return baseT;

  return {
    ...baseT,
    announcement: {
      ...baseT.announcement,
      trusted: pickText(siteContent.announcement?.trusted, lang, baseT.announcement.trusted),
      rated: pickText(siteContent.announcement?.rated, lang, baseT.announcement.rated),
      freeValuation: pickText(
        siteContent.announcement?.freeValuation,
        lang,
        baseT.announcement.freeValuation
      ),
      phone:
        siteContent.announcement?.phone !== undefined
          ? siteContent.announcement.phone
          : baseT.announcement.phone,
    },
    hero: {
      ...baseT.hero,
      headingPart1: pickText(siteContent.hero?.headingPart1, lang, baseT.hero.headingPart1),
      headingPart2: pickText(siteContent.hero?.headingPart2, lang, baseT.hero.headingPart2),
      headingHighlight: pickText(
        siteContent.hero?.headingHighlight,
        lang,
        baseT.hero.headingHighlight
      ),
      description: pickText(siteContent.hero?.description, lang, baseT.hero.description),
      exploreProperties: pickText(
        siteContent.hero?.exploreProperties,
        lang,
        baseT.hero.exploreProperties
      ),
      howItWorks: pickText(siteContent.hero?.howItWorks, lang, baseT.hero.howItWorks),
    },
    featured: {
      ...baseT.featured,
      eyebrow: pickText(siteContent.featured?.eyebrow, lang, baseT.featured.eyebrow),
      title: pickText(siteContent.featured?.title, lang, baseT.featured.title),
      viewAll: pickText(siteContent.featured?.viewAll, lang, baseT.featured.viewAll),
    },
    valuationBanner: {
      ...baseT.valuationBanner,
      eyebrow: pickText(siteContent.valuationBanner?.eyebrow, lang, baseT.valuationBanner.eyebrow),
      title: pickText(siteContent.valuationBanner?.title, lang, baseT.valuationBanner.title),
      description: pickText(
        siteContent.valuationBanner?.description,
        lang,
        baseT.valuationBanner.description
      ),
      button: pickText(siteContent.valuationBanner?.button, lang, baseT.valuationBanner.button),
      cardEstimateLabel: pickText(
        siteContent.valuationBanner?.cardEstimateLabel,
        lang,
        baseT.valuationBanner.cardEstimateLabel
      ),
      marketTrend: pickText(
        siteContent.valuationBanner?.marketTrend,
        lang,
        baseT.valuationBanner.marketTrend
      ),
    },
    whyChooseUs: {
      ...baseT.whyChooseUs,
      eyebrow: pickText(siteContent.whyChooseUs?.eyebrow, lang, baseT.whyChooseUs.eyebrow),
      title: pickText(siteContent.whyChooseUs?.title, lang, baseT.whyChooseUs.title),
      item1Title: pickText(siteContent.whyChooseUs?.item1Title, lang, baseT.whyChooseUs.item1Title),
      item1Desc: pickText(siteContent.whyChooseUs?.item1Desc, lang, baseT.whyChooseUs.item1Desc),
      item2Title: pickText(siteContent.whyChooseUs?.item2Title, lang, baseT.whyChooseUs.item2Title),
      item2Desc: pickText(siteContent.whyChooseUs?.item2Desc, lang, baseT.whyChooseUs.item2Desc),
      item3Title: pickText(siteContent.whyChooseUs?.item3Title, lang, baseT.whyChooseUs.item3Title),
      item3Desc: pickText(siteContent.whyChooseUs?.item3Desc, lang, baseT.whyChooseUs.item3Desc),
      item4Title: pickText(siteContent.whyChooseUs?.item4Title, lang, baseT.whyChooseUs.item4Title),
      item4Desc: pickText(siteContent.whyChooseUs?.item4Desc, lang, baseT.whyChooseUs.item4Desc),
    },
    newsletter: {
      ...baseT.newsletter,
      title: pickText(siteContent.newsletter?.title, lang, baseT.newsletter.title),
      subtitle: pickText(siteContent.newsletter?.subtitle, lang, baseT.newsletter.subtitle),
      placeholder: pickText(siteContent.newsletter?.placeholder, lang, baseT.newsletter.placeholder),
      button: pickText(siteContent.newsletter?.button, lang, baseT.newsletter.button),
    },
    footer: {
      ...baseT.footer,
      description: pickText(siteContent.footer?.description, lang, baseT.footer.description),
      rights: pickText(siteContent.footer?.rights, lang, baseT.footer.rights),
    },
  };
}
