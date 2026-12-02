/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, Suspense, lazy } from 'react';
import { AnnouncementBar } from './components/AnnouncementBar.tsx';
import { Navbar } from './components/Navbar.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { PropertySearch } from './components/PropertySearch.tsx';
import { BenefitsRow } from './components/BenefitsRow.tsx';
import { FeaturedProperties } from './components/FeaturedProperties.tsx';
import { HomeValuationBanner } from './components/HomeValuationBanner.tsx';
import { WhyChooseUs } from './components/WhyChooseUs.tsx';
import { Newsletter } from './components/Newsletter.tsx';
import { Footer } from './components/Footer.tsx';
import { FEATURED_PROPERTIES } from './data/properties.ts';
import { Property, SearchFilters, SiteContentConfig } from './types.ts';
import { Language, translations } from './i18n/translations.ts';
import { CheckCircle2 } from 'lucide-react';
import { useAuth } from './contexts/AuthContext.tsx';
import { collection, onSnapshot, doc, deleteDoc, setDoc } from 'firebase/firestore';
import { db } from './lib/firebase.ts';
import {
  PendingSasPayDraft,
  loadPendingPaymentDraft,
  clearPendingPaymentDraft,
  sanitizePropertyForPersistence,
  fetchSasPayStatus,
} from './utils/saspayClient.ts';
import {
  testFirestoreConnection,
  handleFirestoreError,
  OperationType,
} from './utils/firestoreErrors.ts';
import {
  removeLocalCreatedListingId,
  recordLocalCreatedListingId,
} from './utils/propertyOwnership.ts';
import {
  DEFAULT_SITE_CONTENT,
  mergeSiteContent,
  applySiteContentToTranslations,
  sanitizeSiteContentForFirestore,
  getLocalHiddenPropertyIds,
  saveLocalHiddenPropertyIds,
  loadLocalSiteContentCache,
  saveLocalSiteContentCache,
} from './utils/siteContent.ts';

const PropertyDetailModal = lazy(() =>
  import('./components/PropertyDetailModal.tsx').then((m) => ({ default: m.PropertyDetailModal }))
);
const ValuationModal = lazy(() =>
  import('./components/ValuationModal.tsx').then((m) => ({ default: m.ValuationModal }))
);
const ListPropertyModal = lazy(() =>
  import('./components/ListPropertyModal.tsx').then((m) => ({ default: m.ListPropertyModal }))
);
const HowItWorksModal = lazy(() =>
  import('./components/HowItWorksModal.tsx').then((m) => ({ default: m.HowItWorksModal }))
);
const AllPropertiesModal = lazy(() =>
  import('./components/AllPropertiesModal.tsx').then((m) => ({ default: m.AllPropertiesModal }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal.tsx').then((m) => ({ default: m.AuthModal }))
);
const HiddenAdminModal = lazy(() =>
  import('./components/HiddenAdminModal.tsx').then((m) => ({ default: m.HiddenAdminModal }))
);

export default function App() {
  // Persistent language state (defaulting to French 'fr', query param, or localStorage)
  const [lang, setLangState] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        const queryLang = params.get('lang');
        if (queryLang === 'fr' || queryLang === 'en') {
          localStorage.setItem('homeluxe_lang', queryLang);
          return queryLang;
        }
        const saved = localStorage.getItem('homeluxe_lang');
        if (saved === 'fr' || saved === 'en') return saved;
      } catch (_) {}
    }
    return 'fr';
  });

  const setLang = (newLang: Language) => {
    setLangState(newLang);
    try {
      localStorage.setItem('homeluxe_lang', newLang);
    } catch (_) {}
    if (typeof document !== 'undefined') {
      document.documentElement.lang = newLang;
      document.documentElement.setAttribute('lang', newLang);
    }
  };

  // Keep DOM root language in sync
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.setAttribute('lang', lang);
    }
  }, [lang]);

  const [siteContent, setSiteContent] = useState<SiteContentConfig>(() => {
    const cached = loadLocalSiteContentCache();
    const localHidden = getLocalHiddenPropertyIds();
    const base = cached || DEFAULT_SITE_CONTENT;
    return mergeSiteContent({
      ...base,
      hiddenPropertyIds: Array.from(
        new Set([...(base.hiddenPropertyIds || []), ...localHidden])
      ),
    });
  });

  const t = useMemo(
    () => applySiteContentToTranslations(translations[lang], lang, siteContent),
    [lang, siteContent]
  );

  const hiddenPropertyIdsSet = useMemo(
    () => new Set(siteContent.hiddenPropertyIds || []),
    [siteContent.hiddenPropertyIds]
  );

  const hiddenIdsRef = React.useRef<Set<string>>(hiddenPropertyIdsSet);
  useEffect(() => {
    hiddenIdsRef.current = hiddenPropertyIdsSet;
  }, [hiddenPropertyIdsSet]);

  const { user, userFavorites, toggleFavoriteInCloud } = useAuth();

  const [activeNavTab, setActiveNavTab] = useState('home');
  const [localFavorites, setLocalFavorites] = useState<Set<string>>(new Set(['prop-4']));
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [isValuationOpen, setIsValuationOpen] = useState(false);
  const [isListPropertyOpen, setIsListPropertyOpen] = useState(false);
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);
  const [isAllPropertiesOpen, setIsAllPropertiesOpen] = useState(false);
  const [allPropertiesInitialFilter, setAllPropertiesInitialFilter] = useState<'all' | 'FOR SALE' | 'FOR RENT' | 'my-listings'>('all');
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    return (
      typeof window !== 'undefined' &&
      (localStorage.getItem('homeluxe_admin_auth') === 'true' ||
        sessionStorage.getItem('homeluxe_admin_auth') === 'true')
    );
  });
  const [notification, setNotification] = useState<{ message: string; isError?: boolean } | null>(null);
  const [restoredDraft, setRestoredDraft] = useState<PendingSasPayDraft | null>(null);
  const [restoredStep, setRestoredStep] = useState<'checkout' | 'success' | undefined>(undefined);

  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Hidden Admin Panel triggers: Ctrl+Shift+A or #admin in URL
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        setIsAdminModalOpen((prev) => !prev);
      }
    };

    const checkHashOrQuery = () => {
      if (
        window.location.hash === '#admin' ||
        window.location.search.includes('admin=true') ||
        window.location.search.includes('admin=1')
      ) {
        setIsAdminModalOpen(true);
        try {
          history.replaceState(null, '', window.location.pathname);
        } catch (_) {}
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('hashchange', checkHashOrQuery);
    checkHashOrQuery();

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('hashchange', checkHashOrQuery);
    };
  }, []);

  // Verify and finalize SasPay payment when returning via return_url
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const isSasPayReturn = params.get('saspay_return') === '1';
    const draftId = params.get('draft');
    if (!isSasPayReturn && !draftId) return;

    // Strip SasPay return query params cleanly while preserving lang if set
    const cleanParams = new URLSearchParams();
    const langParam = params.get('lang');
    if (langParam === 'fr' || langParam === 'en') {
      cleanParams.set('lang', langParam);
    }
    const nextSearch = cleanParams.toString() ? `?${cleanParams.toString()}` : '';
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${nextSearch}`);
    } catch (_) {}

    const draft = loadPendingPaymentDraft(draftId);
    if (!draft) return;

    let cancelled = false;
    (async () => {
      const result = await fetchSasPayStatus(draft.sessionId, draft.kind || 'checkout');
      if (cancelled) return;

      if (result.state === 'paid') {
        const confirmedProp: Property = sanitizePropertyForPersistence({
          ...draft.property,
          paymentStatus: 'PAID',
          paymentReference: draft.sessionId,
          paidAt: new Date().toISOString(),
        });
        try {
          await setDoc(doc(db, 'properties', confirmedProp.id), confirmedProp);
          recordLocalCreatedListingId(confirmedProp.id);
        } catch (err) {
          console.warn('Firestore save on SasPay return error:', err);
        }
        clearPendingPaymentDraft();
        setPropertiesList((prev) => [confirmedProp, ...prev.filter((p) => p.id !== confirmedProp.id)]);
        setRestoredDraft({ ...draft, property: confirmedProp });
        setRestoredStep('success');
        setIsListPropertyOpen(true);
      } else if (result.state === 'pending' || result.state === 'error') {
        setRestoredDraft(draft);
        setRestoredStep('checkout');
        setIsListPropertyOpen(true);
      } else {
        clearPendingPaymentDraft();
        setNotification({
          message:
            lang === 'fr'
              ? 'La session de paiement SasPay a expiré ou a été annulée.'
              : 'The SasPay payment session expired or was cancelled.',
          isError: true,
        });
        setTimeout(() => setNotification(null), 5000);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Dynamic properties collection with Firestore real-time sync
  const [propertiesList, setPropertiesList] = useState<Property[]>(() =>
    FEATURED_PROPERTIES.filter((p) => !hiddenIdsRef.current.has(p.id))
  );

  // Sync dynamic site content & hidden default listing IDs from Firestore
  useEffect(() => {
    try {
      const contentRef = doc(db, 'site_settings', 'content');
      const unsub = onSnapshot(
        contentRef,
        (docSnap) => {
          if (!docSnap.exists()) return;
          const merged = mergeSiteContent(docSnap.data() as Partial<SiteContentConfig>);
          setSiteContent(merged);
          saveLocalSiteContentCache(merged);
          saveLocalHiddenPropertyIds(merged.hiddenPropertyIds || []);
        },
        (err) => {
          console.warn('Firestore onSnapshot site_settings error:', err);
        }
      );
      return () => unsub();
    } catch (e) {
      console.warn('Site settings subscription exception:', e);
    }
  }, []);

  // Immediately filter out newly hidden properties whenever hiddenPropertyIds changes
  useEffect(() => {
    setPropertiesList((prev) => prev.filter((p) => !hiddenPropertyIdsSet.has(p.id)));
  }, [hiddenPropertyIdsSet]);

  // Sync real-time properties from Firestore
  useEffect(() => {
    try {
      const propertiesCol = collection(db, 'properties');
      const unsub = onSnapshot(
        propertiesCol,
        (snapshot) => {
          const firestoreProps: Property[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const defaultLuxuryPhoto =
              'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1600&q=80';
            const rawImage = typeof data.image === 'string' ? data.image.trim() : '';
            const isClean = rawImage && rawImage !== 'data:,' && rawImage.length > 30;
            const safeImage = isClean ? rawImage : defaultLuxuryPhoto;
            const rawImages = Array.isArray(data.images) ? data.images : rawImage ? [rawImage] : [];
            const cleanImages = rawImages.filter(
              (img: string) => img && typeof img === 'string' && img !== 'data:,' && img.trim().length > 30
            );

            firestoreProps.push({
              id: docSnap.id,
              status: data.status || 'FOR SALE',
              price: String(data.price || ''),
              rawPrice: typeof data.rawPrice === 'number' ? data.rawPrice : Number(data.rawPrice) || 0,
              currency: data.currency,
              currencySymbol: data.currencySymbol,
              period: data.period || '',
              address: String(data.address || ''),
              location: String(data.location || ''),
              city: String(data.city || ''),
              state: String(data.state || ''),
              zip: String(data.zip || ''),
              country: String(data.country || ''),
              beds: typeof data.beds === 'number' ? data.beds : Number(data.beds) || 0,
              baths: typeof data.baths === 'number' ? data.baths : Number(data.baths) || 0,
              sqFt: String(data.sqFt || ''),
              image: safeImage,
              images: cleanImages.length > 0 ? cleanImages : [safeImage],
              video: data.video || undefined,
              type: String(data.type || 'Single Family Home'),
              description: String(data.description || ''),
              yearBuilt: data.yearBuilt,
              parking: data.parking,
              features: Array.isArray(data.features) ? data.features : [],
              authorUid: data.authorUid,
              authorEmail: data.authorEmail,
              createdAt: data.createdAt,
              featured: data.featured,
              badge: data.badge,
              isAdminListing: data.isAdminListing,
              isArchived: data.isArchived,
              paymentStatus: data.paymentStatus,
              paymentReference: data.paymentReference,
              paymentAmount: data.paymentAmount,
              paidAt: data.paidAt,
              agent: data.agent,
            });
          });

          const uniqueMap = new Map<string, Property>();
          firestoreProps.forEach((p) => {
            if (!hiddenIdsRef.current.has(p.id)) {
              uniqueMap.set(p.id, p);
            }
          });
          FEATURED_PROPERTIES.forEach((p) => {
            if (!uniqueMap.has(p.id) && !hiddenIdsRef.current.has(p.id)) {
              uniqueMap.set(p.id, p);
            }
          });
          setPropertiesList(Array.from(uniqueMap.values()));
        },
        (err) => {
          console.warn('Firestore onSnapshot properties error:', err);
        }
      );

      return () => unsub();
    } catch (e) {
      console.warn('Firestore subscription exception:', e);
    }
  }, []);

  // Use user favorites from Firestore if signed in, otherwise local favorites
  const activeFavorites = user ? userFavorites : localFavorites;

  const [filters, setFilters] = useState<SearchFilters>({
    tab: 'Buy',
    country: 'all',
    location: '',
    propertyType: 'Any Type',
    priceRange: 'all',
    beds: 'Any',
    baths: 'Any',
  });

  const [appliedFilters, setAppliedFilters] = useState<SearchFilters>(filters);

  // Toggle favorite property (syncs to Firestore if user is authenticated)
  const handleToggleFavorite = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (user) {
      await toggleFavoriteInCloud(id);
    } else {
      setLocalFavorites((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });
    }
  };

  // Add newly listed property from anywhere in the world (with strict deduplication)
  const handleAddProperty = (newProp: Property) => {
    setPropertiesList((prev) => [newProp, ...prev.filter((p) => p.id !== newProp.id)]);
  };

  // Save site content overrides & visibility settings to Firestore
  const handleSaveSiteContent = async (nextConfig: SiteContentConfig) => {
    const merged = mergeSiteContent(nextConfig);
    const sanitized = sanitizeSiteContentForFirestore(merged);
    try {
      await setDoc(doc(db, 'site_settings', 'content'), sanitized, { merge: true });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'site_settings/content');
      } catch {
        // Logged in structured FirestoreErrorInfo format
      }
      throw new Error(
        lang === 'fr'
          ? 'Impossible d’enregistrer le contenu du site sur le serveur.'
          : 'Unable to save site content on the server.'
      );
    }

    setSiteContent(merged);
    saveLocalSiteContentCache(merged);
    saveLocalHiddenPropertyIds(merged.hiddenPropertyIds || []);
    setNotification({
      message:
        lang === 'fr'
          ? 'Contenu du site mis à jour avec succès !'
          : 'Site content updated successfully!',
    });
    setTimeout(() => setNotification(null), 4000);
  };

  // Restore deleted default showcase listings
  const handleRestoreDefaultListings = async () => {
    const nextConfig: SiteContentConfig = {
      ...siteContent,
      hiddenPropertyIds: [],
    };
    await handleSaveSiteContent(nextConfig);
    setPropertiesList((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const missingSeeds = FEATURED_PROPERTIES.filter((p) => !existingIds.has(p.id));
      return [...prev, ...missingSeeds];
    });
  };

  // Update any property (admin-created, user-created, or built-in seed listing)
  const handleUpdateProperty = async (updatedProp: Property) => {
    const safeProp = sanitizePropertyForPersistence(updatedProp);
    try {
      await setDoc(doc(db, 'properties', safeProp.id), safeProp, { merge: true });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `properties/${safeProp.id}`);
      } catch {
        // Logged in structured format
      }
      setNotification({
        message:
          lang === 'fr'
            ? 'Impossible de modifier cette annonce (erreur serveur ou droits insuffisants).'
            : 'Unable to update this listing (server error or insufficient permissions).',
        isError: true,
      });
      setTimeout(() => setNotification(null), 5000);
      throw err;
    }

    setPropertiesList((prev) =>
      prev.some((p) => p.id === safeProp.id)
        ? prev.map((p) => (p.id === safeProp.id ? safeProp : p))
        : [safeProp, ...prev]
    );
    if (selectedProperty?.id === safeProp.id) {
      setSelectedProperty(safeProp);
    }
    setNotification({
      message:
        lang === 'fr'
          ? 'Annonce modifiée avec succès !'
          : 'Listing updated successfully!',
    });
    setTimeout(() => setNotification(null), 4000);
  };

  // Delete property (removes from Firestore, records hidden seed ID if applicable, and updates local state)
  const handleDeleteProperty = async (propertyId: string) => {
    const isSeedProperty = FEATURED_PROPERTIES.some((p) => p.id === propertyId);

    try {
      await deleteDoc(doc(db, 'properties', propertyId));
      removeLocalCreatedListingId(propertyId);
    } catch (err) {
      if (!isSeedProperty) {
        try {
          handleFirestoreError(err, OperationType.DELETE, `properties/${propertyId}`);
        } catch {
          // Error already logged in structured FirestoreErrorInfo format
        }
        setNotification({
          message:
            lang === 'fr'
              ? 'Impossible de supprimer cette annonce (erreur serveur ou droits insuffisants). Veuillez réessayer.'
              : 'Unable to delete this listing (server error or insufficient permissions). Please try again.',
          isError: true,
        });
        setTimeout(() => {
          setNotification(null);
        }, 5000);
        return;
      }
    }

    if (isSeedProperty) {
      const nextHiddenIds = Array.from(
        new Set([...(siteContent.hiddenPropertyIds || []), propertyId])
      );
      const nextConfig: SiteContentConfig = {
        ...siteContent,
        hiddenPropertyIds: nextHiddenIds,
      };
      setSiteContent(nextConfig);
      saveLocalSiteContentCache(nextConfig);
      saveLocalHiddenPropertyIds(nextHiddenIds);
      try {
        await setDoc(
          doc(db, 'site_settings', 'content'),
          sanitizeSiteContentForFirestore(nextConfig),
          { merge: true }
        );
      } catch (err) {
        console.warn('Firestore hiddenPropertyIds sync warning:', err);
      }
    }

    setPropertiesList((prev) => prev.filter((p) => p.id !== propertyId));
    if (selectedProperty?.id === propertyId) {
      setSelectedProperty(null);
    }
    setNotification({
      message:
        lang === 'fr'
          ? 'Votre annonce a été supprimée avec succès !'
          : 'Your listing has been successfully deleted!',
    });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  // Open "My Listings" in AllPropertiesModal
  const handleOpenMyListings = () => {
    setAllPropertiesInitialFilter('my-listings');
    setIsAllPropertiesOpen(true);
  };

  // Filter properties logic with global country filter and strict ID uniqueness
  const displayedProperties = useMemo(() => {
    const seenIds = new Set<string>();
    return propertiesList.filter((prop) => {
      if (seenIds.has(prop.id)) return false;
      seenIds.add(prop.id);

      // Tab filter (handles both English and French status values)
      const isPropForSale = prop.status === 'FOR SALE' || prop.status === 'À VENDRE';
      const isPropForRent = prop.status === 'FOR RENT' || prop.status === 'À LOUER';

      if (appliedFilters.tab === 'Buy' && !isPropForSale) {
        return false;
      }
      if (appliedFilters.tab === 'Rent' && !isPropForRent) {
        return false;
      }

      // Country filter
      const propC = (prop.country || '').toLowerCase();
      const propLoc = (prop.location || '').toLowerCase();
      const propAddr = (prop.address || '').toLowerCase();
      const propCity = (prop.city || '').toLowerCase();
      const propZip = String(prop.zip || '');
      const propTypeLower = (prop.type || '').toLowerCase();

      if (
        appliedFilters.country &&
        appliedFilters.country !== 'all'
      ) {
        const selC = appliedFilters.country.toLowerCase();
        const matchesCountry =
          propC === selC ||
          (selC === 'france' && (propC === 'france' || propLoc.includes('france'))) ||
          (selC === 'états-unis' && (propC === 'united states' || propC === 'états-unis')) ||
          (selC === 'united states' && (propC === 'united states' || propC === 'états-unis')) ||
          (selC === 'suisse' && (propC === 'switzerland' || propC === 'suisse')) ||
          (selC === 'émirats arabes unis' && (propC === 'united arab emirates' || propC === 'émirats arabes unis' || propLoc.includes('dubai')));
        if (!matchesCountry) return false;
      }

      // Location filter (city, neighborhood, zip)
      if (appliedFilters.location.trim()) {
        const query = appliedFilters.location.toLowerCase();
        const matchesLoc =
          propLoc.includes(query) ||
          propAddr.includes(query) ||
          propCity.includes(query) ||
          propC.includes(query) ||
          propZip.includes(query);
        if (!matchesLoc) return false;
      }

      // Property type filter (with support for Terrain / Parcelle & Land / Plot)
      if (appliedFilters.propertyType !== 'Any Type') {
        if (
          appliedFilters.propertyType === 'Land / Plot' ||
          appliedFilters.propertyType === 'Terrain / Parcelle' ||
          appliedFilters.propertyType === 'Terrain' ||
          appliedFilters.propertyType === 'Parcelle'
        ) {
          const isLand =
            prop.type === 'Land / Plot' ||
            prop.type === 'Terrain / Parcelle' ||
            propTypeLower.includes('terrain') ||
            propTypeLower.includes('parcelle') ||
            propTypeLower.includes('land') ||
            propTypeLower.includes('plot');
          if (!isLand) return false;
        } else if (prop.type !== appliedFilters.propertyType) {
          return false;
        }
      }

      // Price filter
      if (
        appliedFilters.priceRange &&
        appliedFilters.priceRange !== 'all' &&
        appliedFilters.priceRange !== '$Min - $Max'
      ) {
        const pRange = appliedFilters.priceRange;
        // Legacy range filters
        if (pRange === 'under-700k' && prop.rawPrice >= 700000) {
          return false;
        }
        if (
          pRange === '700k-1m' &&
          (prop.rawPrice < 700000 || prop.rawPrice > 1000000)
        ) {
          return false;
        }
        if (pRange === '1m-plus' && prop.rawPrice < 1000000) {
          return false;
        }

        // Dynamic country ranges: 'min-max' or 'min-plus' (e.g., '0-30000000', '30000000-80000000', '80000000-plus')
        if (pRange.includes('-')) {
          const parts = pRange.split('-');
          const minVal = parseFloat(parts[0]);
          if (!isNaN(minVal) && prop.rawPrice < minVal) {
            return false;
          }
          if (parts[1] && parts[1] !== 'plus') {
            const maxVal = parseFloat(parts[1]);
            if (!isNaN(maxVal) && prop.rawPrice > maxVal) {
              return false;
            }
          }
        }
      }

      const isLandProperty =
        prop.type === 'Land / Plot' ||
        prop.type === 'Terrain / Parcelle' ||
        (prop.beds === 0 && prop.baths === 0);

      // Beds filter (ignore for Land / Plot)
      if (!isLandProperty && appliedFilters.beds !== 'Any') {
        const reqBeds = parseInt(appliedFilters.beds, 10);
        if (prop.beds < reqBeds) return false;
      }

      // Baths filter (ignore for Land / Plot)
      if (!isLandProperty && appliedFilters.baths !== 'Any') {
        const reqBaths = parseInt(appliedFilters.baths, 10);
        if (prop.baths < reqBaths) return false;
      }

      return true;
    });
  }, [propertiesList, appliedFilters]);

  const handleSearch = () => {
    setAppliedFilters({ ...filters });
    const el = document.getElementById('featured-properties');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleResetFilters = () => {
    const defaultFilters: SearchFilters = {
      tab: 'Buy',
      country: 'all',
      location: '',
      propertyType: 'Any Type',
      priceRange: 'all',
      beds: 'Any',
      baths: 'Any',
    };
    setFilters(defaultFilters);
    setAppliedFilters(defaultFilters);
  };

  const handleExploreProperties = () => {
    const el = document.getElementById('featured-properties');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleFilterStatus = (status: 'all' | 'FOR SALE' | 'FOR RENT') => {
    if (status === 'FOR SALE') {
      setFilters((prev) => ({ ...prev, tab: 'Buy' }));
      setAppliedFilters((prev) => ({ ...prev, tab: 'Buy' }));
      setActiveNavTab('buy');
    } else if (status === 'FOR RENT') {
      setFilters((prev) => ({ ...prev, tab: 'Rent' }));
      setAppliedFilters((prev) => ({ ...prev, tab: 'Rent' }));
      setActiveNavTab('rent');
    } else {
      handleResetFilters();
      setActiveNavTab('listings');
    }
  };

  const handleFooterNavigate = (section: string) => {
    if (section === 'Home') {
      setActiveNavTab('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (section === 'Buy') {
      setActiveNavTab('buy');
      handleFilterStatus('FOR SALE');
      const el = document.getElementById('featured-properties');
      el?.scrollIntoView({ behavior: 'smooth' });
    } else if (section === 'Rent') {
      setActiveNavTab('rent');
      handleFilterStatus('FOR RENT');
      const el = document.getElementById('featured-properties');
      el?.scrollIntoView({ behavior: 'smooth' });
    } else if (section === 'Listings') {
      setIsAllPropertiesOpen(true);
    } else if (section === 'About Us' || section === 'Our Agents') {
      setActiveNavTab('aboutUs');
      const el = document.getElementById('why-choose-us');
      el?.scrollIntoView({ behavior: 'smooth' });
    } else if (section === 'Contact Us') {
      setActiveNavTab('contact');
      const el = document.getElementById('footer-contact');
      el?.scrollIntoView({ behavior: 'smooth' });
    } else {
      setIsAllPropertiesOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#101827] flex flex-col font-sans selection:bg-[#082653] selection:text-white">
      {/* 1. Announcement Bar with EN-FR switcher */}
      {siteContent.sections?.showAnnouncementBar !== false && (
        <AnnouncementBar
          onOpenValuation={() => setIsValuationOpen(true)}
          lang={lang}
          setLang={setLang}
          t={t.announcement}
          socialUrls={siteContent.socials}
        />
      )}

      {/* 2. Navigation Bar */}
      <Navbar
        activeTab={activeNavTab}
        setActiveTab={setActiveNavTab}
        onOpenListProperty={() => setIsListPropertyOpen(true)}
        onFilterStatus={handleFilterStatus}
        onOpenAuth={() => setIsAuthOpen(true)}
        onOpenFavorites={() => {
          setAllPropertiesInitialFilter('all');
          setIsAllPropertiesOpen(true);
        }}
        onOpenMyListings={handleOpenMyListings}
        onOpenValuation={() => setIsValuationOpen(true)}
        lang={lang}
        setLang={setLang}
        t={t.nav}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {/* 3. Hero Section */}
        <HeroSection
          onExploreProperties={handleExploreProperties}
          onHowItWorks={() => setIsHowItWorksOpen(true)}
          t={t.hero}
          heroImageUrl={siteContent.hero?.imageUrl}
        />

        {/* 4. Property Search Panel with Country Filter (overlapping lower hero) */}
        <PropertySearch
          filters={filters}
          setFilters={setFilters}
          onSearch={handleSearch}
          onTabChange={(tab) => {
            if (tab === 'Buy') handleFilterStatus('FOR SALE');
            else if (tab === 'Rent') handleFilterStatus('FOR RENT');
          }}
          onOpenValuation={() => setIsValuationOpen(true)}
          lang={lang}
          t={t.search}
        />

        {/* 5. Benefits Row */}
        {siteContent.sections?.showBenefitsRow !== false && <BenefitsRow t={t.benefits} />}

        {/* 6. Featured Properties (4 cards grid with working carousel control) */}
        {siteContent.sections?.showFeaturedProperties !== false && (
          <FeaturedProperties
            properties={displayedProperties}
            favorites={activeFavorites}
            onToggleFavorite={handleToggleFavorite}
            onSelectProperty={(prop) => setSelectedProperty(prop)}
            onViewAll={() => {
              setAllPropertiesInitialFilter('all');
              setIsAllPropertiesOpen(true);
            }}
            onResetFilters={handleResetFilters}
            t={t.featured}
            lang={lang}
            currentUserId={user?.uid}
            currentUserEmail={user?.email || undefined}
            onDeleteProperty={handleDeleteProperty}
          />
        )}

        {/* 7. Home Valuation Promotional Banner */}
        {siteContent.sections?.showValuationBanner !== false && (
          <HomeValuationBanner
            onOpenValuation={() => setIsValuationOpen(true)}
            t={t.valuationBanner}
            bannerImageUrl={siteContent.valuationBanner?.imageUrl}
            sampleEstimateAmount={siteContent.valuationBanner?.sampleEstimateAmount}
            marketTrendBadge={siteContent.valuationBanner?.marketTrendBadge}
          />
        )}

        {/* 8. Why Choose Us (4 columns) */}
        {siteContent.sections?.showWhyChooseUs !== false && (
          <WhyChooseUs t={t.whyChooseUs} />
        )}

        {/* 9. Newsletter Subscription */}
        {siteContent.sections?.showNewsletter !== false && (
          <Newsletter t={t.newsletter} />
        )}
      </main>

      {/* 10. Multi-column Footer */}
      <Footer
        onNavigate={handleFooterNavigate}
        onOpenValuation={() => setIsValuationOpen(true)}
        lang={lang}
        setLang={setLang}
        t={t.footer}
        onTriggerAdmin={() => setIsAdminModalOpen(true)}
        contactPhone={siteContent.footer?.phone}
        contactEmail={siteContent.footer?.email}
        officeAddress={siteContent.footer?.address}
        socialUrls={siteContent.socials}
      />

      {/* Lazy-loaded Modals (only downloaded and mounted when opened) */}
      <Suspense fallback={null}>
        {selectedProperty && (
          <PropertyDetailModal
            key={selectedProperty.id}
            property={selectedProperty}
            onClose={() => setSelectedProperty(null)}
            isFavorite={activeFavorites.has(selectedProperty.id)}
            onToggleFavorite={handleToggleFavorite}
            t={t.modals.propertyDetail}
            featuredT={t.featured}
            currentUserId={user?.uid}
            currentUserEmail={user?.email || undefined}
            onDeleteProperty={handleDeleteProperty}
            lang={lang}
          />
        )}

        {isValuationOpen && (
          <ValuationModal
            isOpen={isValuationOpen}
            onClose={() => setIsValuationOpen(false)}
            t={t.modals.valuation}
            lang={lang}
            defaultCountry={filters.country !== 'all' ? filters.country : undefined}
          />
        )}

        {isListPropertyOpen && (
          <ListPropertyModal
            isOpen={isListPropertyOpen}
            onClose={() => {
              setIsListPropertyOpen(false);
              setRestoredDraft(null);
              setRestoredStep(undefined);
            }}
            onAddProperty={handleAddProperty}
            lang={lang}
            t={t.modals.listProperty}
            restoredDraft={restoredDraft}
            restoredStep={restoredStep}
            onClearRestoredDraft={() => {
              setRestoredDraft(null);
              setRestoredStep(undefined);
            }}
          />
        )}

        {isHowItWorksOpen && (
          <HowItWorksModal
            isOpen={isHowItWorksOpen}
            onClose={() => setIsHowItWorksOpen(false)}
            onExplore={handleExploreProperties}
            t={t.modals.howItWorks}
          />
        )}

        {isAllPropertiesOpen && (
          <AllPropertiesModal
            isOpen={isAllPropertiesOpen}
            onClose={() => setIsAllPropertiesOpen(false)}
            properties={propertiesList}
            favorites={activeFavorites}
            onToggleFavorite={handleToggleFavorite}
            onSelectProperty={(prop) => {
              setIsAllPropertiesOpen(false);
              setSelectedProperty(prop);
            }}
            lang={lang}
            t={t.modals.allProperties}
            featuredT={t.featured}
            searchT={t.search}
            currentUserId={user?.uid}
            currentUserEmail={user?.email || undefined}
            onDeleteProperty={handleDeleteProperty}
            initialFilter={allPropertiesInitialFilter}
          />
        )}

        {isAuthOpen && (
          <AuthModal
            isOpen={isAuthOpen}
            onClose={() => setIsAuthOpen(false)}
            lang={lang}
          />
        )}

        {isAdminModalOpen && (
          <HiddenAdminModal
            isOpen={isAdminModalOpen}
            onClose={() => setIsAdminModalOpen(false)}
            properties={propertiesList}
            onAddProperty={handleAddProperty}
            onUpdateProperty={handleUpdateProperty}
            onDeleteProperty={handleDeleteProperty}
            onSelectProperty={(prop) => {
              setSelectedProperty(prop);
            }}
            siteContent={siteContent}
            onSaveSiteContent={handleSaveSiteContent}
            onRestoreDefaultListings={handleRestoreDefaultListings}
            isAdminAuthenticated={isAdminAuthenticated}
            setIsAdminAuthenticated={setIsAdminAuthenticated}
            lang={lang}
          />
        )}
      </Suspense>

      {/* Discreet Floating Admin Indicator (Only visible if owner is authenticated) */}
      {isAdminAuthenticated && (
        <aside aria-label="Administration" className="fixed bottom-4 left-4 z-40 bg-[#020e20]/95 backdrop-blur-md text-white border border-amber-500/40 rounded-full px-3.5 py-1.5 shadow-2xl flex items-center gap-2.5 text-xs animate-in fade-in slide-in-from-bottom-2 select-none">
          <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="font-bold text-amber-300 text-[11px] tracking-wide">
            Console Propriétaire
          </span>
          <button
            onClick={() => setIsAdminModalOpen(true)}
            className="bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer"
          >
            Ouvrir
          </button>
          <button
            onClick={() => {
              setIsAdminAuthenticated(false);
              localStorage.removeItem('homeluxe_admin_auth');
              sessionStorage.removeItem('homeluxe_admin_auth');
              setIsAdminModalOpen(false);
            }}
            className="text-slate-400 hover:text-red-400 text-[11px] transition-colors cursor-pointer px-1"
            title="Verrouiller la session confidentielle"
          >
            🔒
          </button>
        </aside>
      )}

      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed bottom-6 right-6 z-50 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-3 border max-w-sm ${
            notification.isError
              ? 'bg-red-700 border-red-500'
              : 'bg-[#082653] border-slate-700'
          }`}
        >
          <CheckCircle2
            className={`w-5 h-5 shrink-0 ${
              notification.isError ? 'text-red-200' : 'text-emerald-400'
            }`}
          />
          <span className="text-xs font-semibold">{notification.message}</span>
        </div>
      )}
    </div>
  );
}
