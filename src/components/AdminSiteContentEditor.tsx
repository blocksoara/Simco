import React, { useState, useEffect } from 'react';
import {
  Save,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
  Trash2,
  Image as ImageIcon,
  Layout,
  Type,
  Phone,
  Globe,
  RefreshCw,
} from 'lucide-react';
import { LocalizedTextOverride, SiteContentConfig } from '../types.ts';
import { translations } from '../i18n/translations.ts';
import { DEFAULT_SITE_CONTENT, mergeSiteContent } from '../utils/siteContent.ts';
import { compressImage } from '../utils/media.ts';

interface AdminSiteContentEditorProps {
  siteContent: SiteContentConfig;
  onSaveSiteContent: (next: SiteContentConfig) => Promise<void>;
  hiddenListingsCount: number;
  onRestoreDefaultListings?: () => Promise<void>;
}

type ContentGroupKey =
  | 'sections'
  | 'announcement'
  | 'hero'
  | 'featured'
  | 'valuation'
  | 'whyChooseUs'
  | 'footerAndNewsletter';

export const AdminSiteContentEditor: React.FC<AdminSiteContentEditorProps> = ({
  siteContent,
  onSaveSiteContent,
  hiddenListingsCount,
  onRestoreDefaultListings,
}) => {
  const [draft, setDraft] = useState<SiteContentConfig>(() => mergeSiteContent(siteContent));
  const [activeGroup, setActiveGroup] = useState<ContentGroupKey>('sections');
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setDraft(mergeSiteContent(siteContent));
  }, [siteContent]);

  const frDefault = translations.fr;
  const enDefault = translations.en;

  const getLocalized = (
    override: LocalizedTextOverride | undefined,
    fallbackFr: string,
    fallbackEn: string
  ) => ({
    fr: override?.fr !== undefined ? override.fr : fallbackFr,
    en: override?.en !== undefined ? override.en : fallbackEn,
  });

  const updateLocalized = (
    section: keyof Pick<
      SiteContentConfig,
      'announcement' | 'hero' | 'featured' | 'valuationBanner' | 'whyChooseUs' | 'newsletter' | 'footer'
    >,
    field: string,
    langKey: 'fr' | 'en',
    value: string
  ) => {
    setDraft((prev) => {
      const sectionObj = (prev[section] || {}) as Record<string, any>;
      const existingPair = (sectionObj[field] || {}) as LocalizedTextOverride;
      return {
        ...prev,
        [section]: {
          ...sectionObj,
          [field]: {
            ...existingPair,
            [langKey]: value,
          },
        },
      };
    });
  };

  const clearLocalizedField = (
    section: keyof Pick<
      SiteContentConfig,
      'announcement' | 'hero' | 'featured' | 'valuationBanner' | 'whyChooseUs' | 'newsletter' | 'footer'
    >,
    field: string
  ) => {
    setDraft((prev) => {
      const sectionObj = (prev[section] || {}) as Record<string, any>;
      return {
        ...prev,
        [section]: {
          ...sectionObj,
          [field]: { fr: '', en: '' },
        },
      };
    });
  };

  const resetLocalizedField = (
    section: keyof Pick<
      SiteContentConfig,
      'announcement' | 'hero' | 'featured' | 'valuationBanner' | 'whyChooseUs' | 'newsletter' | 'footer'
    >,
    field: string
  ) => {
    setDraft((prev) => {
      const sectionObj = { ...((prev[section] || {}) as Record<string, any>) };
      delete sectionObj[field];
      return {
        ...prev,
        [section]: sectionObj,
      };
    });
  };

  const handleUploadSectionImage = async (
    section: 'hero' | 'valuationBanner',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, 1400, 900, 0.78);
      if (compressed && compressed.length > 50 && compressed !== 'data:,') {
        setDraft((prev) => ({
          ...prev,
          [section]: {
            ...(prev[section] || {}),
            imageUrl: compressed,
          },
        }));
      }
    } catch (err) {
      setSaveError("Erreur lors du traitement de l'image.");
      console.warn('Section image upload error:', err);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      await onSaveSiteContent({
        ...draft,
        hiddenPropertyIds: siteContent.hiddenPropertyIds || draft.hiddenPropertyIds || [],
      });
      setSaveMessage('Contenu du site enregistré et publié en direct pour tous les visiteurs !');
      setTimeout(() => setSaveMessage(null), 4500);
    } catch (err: any) {
      setSaveError(
        err?.message || "Impossible d'enregistrer le contenu du site dans Firestore."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetAllContent = async () => {
    setIsSaving(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      const resetConfig: SiteContentConfig = {
        ...DEFAULT_SITE_CONTENT,
        hiddenPropertyIds: siteContent.hiddenPropertyIds || [],
      };
      setDraft(mergeSiteContent(resetConfig));
      await onSaveSiteContent(resetConfig);
      setConfirmReset(false);
      setSaveMessage('Le contenu du site a été réinitialisé aux valeurs par défaut.');
      setTimeout(() => setSaveMessage(null), 4500);
    } catch (err: any) {
      setSaveError(err?.message || 'Erreur lors de la réinitialisation.');
    } finally {
      setIsSaving(false);
    }
  };

  const renderBilingualField = (
    label: string,
    section: keyof Pick<
      SiteContentConfig,
      'announcement' | 'hero' | 'featured' | 'valuationBanner' | 'whyChooseUs' | 'newsletter' | 'footer'
    >,
    field: string,
    fallbackFr: string,
    fallbackEn: string,
    multiline = false
  ) => {
    const sectionObj = (draft[section] || {}) as Record<string, any>;
    const current = getLocalized(sectionObj[field], fallbackFr, fallbackEn);
    return (
      <div className="bg-[#020e20]/80 border border-slate-800 rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold text-slate-200">{label}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => resetLocalizedField(section, field)}
              className="text-[11px] text-slate-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
              title="Restaurer le texte d'origine"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Défaut</span>
            </button>
            <button
              type="button"
              onClick={() => clearLocalizedField(section, field)}
              className="text-[11px] text-red-400 hover:text-red-300 flex items-center gap-1 cursor-pointer"
              title="Supprimer / vider ce texte sur le site"
            >
              <Trash2 className="w-3 h-3" />
              <span>Supprimer</span>
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div>
            <label className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
              Français (FR)
            </label>
            {multiline ? (
              <textarea
                rows={2}
                value={current.fr}
                onChange={(e) => updateLocalized(section, field, 'fr', e.target.value)}
                className="w-full bg-[#041a38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            ) : (
              <input
                type="text"
                value={current.fr}
                onChange={(e) => updateLocalized(section, field, 'fr', e.target.value)}
                className="w-full bg-[#041a38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            )}
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
              English (EN)
            </label>
            {multiline ? (
              <textarea
                rows={2}
                value={current.en}
                onChange={(e) => updateLocalized(section, field, 'en', e.target.value)}
                className="w-full bg-[#041a38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            ) : (
              <input
                type="text"
                value={current.en}
                onChange={(e) => updateLocalized(section, field, 'en', e.target.value)}
                className="w-full bg-[#041a38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            )}
          </div>
        </div>
      </div>
    );
  };

  const toggleSection = (key: keyof NonNullable<SiteContentConfig['sections']>) => {
    setDraft((prev) => ({
      ...prev,
      sections: {
        ...(prev.sections || {}),
        [key]: !(prev.sections?.[key] !== false),
      },
    }));
  };

  const groups: { key: ContentGroupKey; label: string }[] = [
    { key: 'sections', label: 'Sections visibles' },
    { key: 'announcement', label: 'Bandeau & Réseaux' },
    { key: 'hero', label: 'Bannière Héro' },
    { key: 'featured', label: 'Biens en vedette' },
    { key: 'valuation', label: 'Bannière Estimation' },
    { key: 'whyChooseUs', label: 'Pourquoi nous choisir' },
    { key: 'footerAndNewsletter', label: 'Newsletter & Pied de page' },
  ];

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {saveMessage && (
        <div className="bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 p-3.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{saveMessage}</span>
        </div>
      )}

      {saveError && (
        <div className="bg-red-500/10 border border-red-500/40 text-red-300 p-3.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold">
          <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{saveError}</span>
        </div>
      )}

      {/* Group selector pills */}
      <div className="bg-[#041a38] p-3 rounded-xl border border-slate-800 flex flex-wrap gap-1.5">
        {groups.map((g) => (
          <button
            key={g.key}
            type="button"
            onClick={() => setActiveGroup(g.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeGroup === g.key
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      {/* 1. Section Visibility */}
      {activeGroup === 'sections' && (
        <div className="bg-[#041a38] p-5 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h4 className="text-xs font-bold text-amber-400 uppercase tracking-widest flex items-center gap-2">
                <Layout className="w-4 h-4" />
                <span>Afficher ou masquer les blocs du site</span>
              </h4>
              <p className="text-xs text-slate-400 mt-1">
                Masquez temporairement ou retirez une section entière de la page d'accueil, puis enregistrez.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                key: 'showAnnouncementBar' as const,
                title: "Barre d'annonce supérieure",
                desc: 'Confiance, téléphone, réseaux sociaux et sélecteur de langue',
              },
              {
                key: 'showBenefitsRow' as const,
                title: 'Rangée des 4 avantages',
                desc: 'Maison idéale, Agents experts, Fiable & sécurisé, Meilleures offres',
              },
              {
                key: 'showFeaturedProperties' as const,
                title: 'Section Propriétés en vedette',
                desc: 'Grille des annonces principales sur la page d’accueil',
              },
              {
                key: 'showValuationBanner' as const,
                title: 'Bannière Estimation gratuite',
                desc: 'Bloc promotionnel avec carte de valeur estimée',
              },
              {
                key: 'showWhyChooseUs' as const,
                title: 'Section Pourquoi nous choisir',
                desc: 'Les 4 arguments d’expertise immobilière',
              },
              {
                key: 'showNewsletter' as const,
                title: 'Bloc Newsletter',
                desc: 'Formulaire d’inscription aux alertes immobilières',
              },
            ].map((item) => {
              const isVisible = draft.sections?.[item.key] !== false;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleSection(item.key)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    isVisible
                      ? 'bg-[#020e20] border-emerald-500/40 hover:border-emerald-400'
                      : 'bg-[#020e20]/40 border-red-500/30 opacity-75 hover:opacity-100'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-white">{item.title}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{item.desc}</p>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-md text-[10px] font-bold flex items-center gap-1 shrink-0 ${
                      isVisible
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-red-500/20 text-red-300'
                    }`}
                  >
                    {isVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    <span>{isVisible ? 'Visible' : 'Masqué'}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {hiddenListingsCount > 0 && onRestoreDefaultListings && (
            <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3 flex-wrap">
              <p className="text-xs text-slate-300">
                {hiddenListingsCount} annonce(s) de démonstration par défaut ont été supprimée(s).
              </p>
              <button
                type="button"
                onClick={onRestoreDefaultListings}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restaurer les annonces démo supprimées</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* 2. Announcement & Socials */}
      {activeGroup === 'announcement' && (
        <div className="bg-[#041a38] p-5 rounded-2xl border border-slate-800 space-y-4">
          <h4 className="text-xs font-bold text-amber-400 uppercase tracking-widest flex items-center gap-2">
            <Type className="w-4 h-4" />
            <span>Bandeau d'annonce & Réseaux sociaux</span>
          </h4>

          {renderBilingualField(
            'Message de confiance',
            'announcement',
            'trusted',
            frDefault.announcement.trusted,
            enDefault.announcement.trusted
          )}
          {renderBilingualField(
            'Note / Distinction',
            'announcement',
            'rated',
            frDefault.announcement.rated,
            enDefault.announcement.rated
          )}
          {renderBilingualField(
            'Lien Estimation gratuite',
            'announcement',
            'freeValuation',
            frDefault.announcement.freeValuation,
            enDefault.announcement.freeValuation
          )}

          <div className="bg-[#020e20]/80 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-amber-400" />
                <span>Téléphone du bandeau supérieur</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({ ...p, announcement: { ...(p.announcement || {}), phone: '' } }))
                }
                className="text-[11px] text-red-400 hover:text-red-300 cursor-pointer"
              >
                Supprimer
              </button>
            </div>
            <input
              type="text"
              value={draft.announcement?.phone ?? frDefault.announcement.phone}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  announcement: { ...(p.announcement || {}), phone: e.target.value },
                }))
              }
              className="w-full bg-[#041a38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="bg-[#020e20]/80 border border-slate-800 rounded-xl p-3 space-y-3">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-amber-400" />
              <span>Liens des réseaux sociaux (laisser vide pour masquer l'icône)</span>
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(['facebook', 'instagram', 'twitter', 'linkedin'] as const).map((net) => (
                <div key={net}>
                  <label className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
                    {net}
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={draft.socials?.[net] ?? ''}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          socials: { ...(p.socials || {}), [net]: e.target.value },
                        }))
                      }
                      placeholder={`https://${net}.com/...`}
                      className="flex-1 bg-[#041a38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          socials: { ...(p.socials || {}), [net]: '' },
                        }))
                      }
                      className="px-2 rounded-lg bg-red-500/10 text-red-300 hover:bg-red-500/20 text-[11px] cursor-pointer"
                      title="Supprimer ce lien"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. Hero */}
      {activeGroup === 'hero' && (
        <div className="bg-[#041a38] p-5 rounded-2xl border border-slate-800 space-y-4">
          <h4 className="text-xs font-bold text-amber-400 uppercase tracking-widest flex items-center gap-2">
            <ImageIcon className="w-4 h-4" />
            <span>Bannière Héro (Accueil)</span>
          </h4>

          {renderBilingualField(
            'Titre - Ligne 1',
            'hero',
            'headingPart1',
            frDefault.hero.headingPart1,
            enDefault.hero.headingPart1
          )}
          {renderBilingualField(
            'Titre - Ligne 2 (avant le mot surligné)',
            'hero',
            'headingPart2',
            frDefault.hero.headingPart2,
            enDefault.hero.headingPart2
          )}
          {renderBilingualField(
            'Titre - Mot mis en valeur (bleu)',
            'hero',
            'headingHighlight',
            frDefault.hero.headingHighlight,
            enDefault.hero.headingHighlight
          )}
          {renderBilingualField(
            'Sous-titre / Description',
            'hero',
            'description',
            frDefault.hero.description,
            enDefault.hero.description,
            true
          )}
          {renderBilingualField(
            'Bouton principal',
            'hero',
            'exploreProperties',
            frDefault.hero.exploreProperties,
            enDefault.hero.exploreProperties
          )}
          {renderBilingualField(
            'Bouton secondaire',
            'hero',
            'howItWorks',
            frDefault.hero.howItWorks,
            enDefault.hero.howItWorks
          )}

          <div className="bg-[#020e20]/80 border border-slate-800 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200">
                Image d'arrière-plan du Héro (URL ou fichier)
              </span>
              {draft.hero?.imageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      hero: { ...(p.hero || {}), imageUrl: undefined },
                    }))
                  }
                  className="text-[11px] text-amber-300 hover:underline cursor-pointer"
                >
                  Restaurer l'image par défaut
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={draft.hero?.imageUrl || ''}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    hero: { ...(p.hero || {}), imageUrl: e.target.value },
                  }))
                }
                placeholder="Laisser vide pour l'image par défaut ou coller https://..."
                className="flex-1 min-w-[200px] bg-[#041a38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
              />
              <label className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer border border-slate-600">
                Importer une image
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadSectionImage('hero', e)}
                  className="hidden"
                />
              </label>
            </div>
            {draft.hero?.imageUrl && (
              <img
                src={draft.hero.imageUrl}
                alt="Aperçu Héro"
                className="w-full h-32 object-cover rounded-lg border border-slate-700"
              />
            )}
          </div>
        </div>
      )}

      {/* 4. Featured Section */}
      {activeGroup === 'featured' && (
        <div className="bg-[#041a38] p-5 rounded-2xl border border-slate-800 space-y-4">
          <h4 className="text-xs font-bold text-amber-400 uppercase tracking-widest">
            Textes de la section Propriétés en vedette
          </h4>
          {renderBilingualField(
            'Sur-titre (Eyebrow)',
            'featured',
            'eyebrow',
            frDefault.featured.eyebrow,
            enDefault.featured.eyebrow
          )}
          {renderBilingualField(
            'Titre principal',
            'featured',
            'title',
            frDefault.featured.title,
            enDefault.featured.title
          )}
          {renderBilingualField(
            'Libellé "Voir tous les biens"',
            'featured',
            'viewAll',
            frDefault.featured.viewAll,
            enDefault.featured.viewAll
          )}
        </div>
      )}

      {/* 5. Valuation Banner */}
      {activeGroup === 'valuation' && (
        <div className="bg-[#041a38] p-5 rounded-2xl border border-slate-800 space-y-4">
          <h4 className="text-xs font-bold text-amber-400 uppercase tracking-widest">
            Bannière Estimation Immobilière
          </h4>
          {renderBilingualField(
            'Sur-titre',
            'valuationBanner',
            'eyebrow',
            frDefault.valuationBanner.eyebrow,
            enDefault.valuationBanner.eyebrow
          )}
          {renderBilingualField(
            'Titre',
            'valuationBanner',
            'title',
            frDefault.valuationBanner.title,
            enDefault.valuationBanner.title
          )}
          {renderBilingualField(
            'Description',
            'valuationBanner',
            'description',
            frDefault.valuationBanner.description,
            enDefault.valuationBanner.description,
            true
          )}
          {renderBilingualField(
            'Bouton d’action',
            'valuationBanner',
            'button',
            frDefault.valuationBanner.button,
            enDefault.valuationBanner.button
          )}
          {renderBilingualField(
            'Titre de la carte flottante',
            'valuationBanner',
            'cardEstimateLabel',
            frDefault.valuationBanner.cardEstimateLabel,
            enDefault.valuationBanner.cardEstimateLabel
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#020e20]/80 border border-slate-800 rounded-xl p-3">
            <div>
              <label className="text-xs font-bold text-slate-200 block mb-1">
                Montant exemple affiché sur la carte
              </label>
              <input
                type="text"
                value={draft.valuationBanner?.sampleEstimateAmount ?? '$875,000'}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    valuationBanner: {
                      ...(p.valuationBanner || {}),
                      sampleEstimateAmount: e.target.value,
                    },
                  }))
                }
                className="w-full bg-[#041a38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-200 block mb-1">
                Badge tendance marché
              </label>
              <input
                type="text"
                value={draft.valuationBanner?.marketTrendBadge ?? '+12.5%'}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    valuationBanner: {
                      ...(p.valuationBanner || {}),
                      marketTrendBadge: e.target.value,
                    },
                  }))
                }
                className="w-full bg-[#041a38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="bg-[#020e20]/80 border border-slate-800 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200">
                Photo de la bannière Estimation
              </span>
              {draft.valuationBanner?.imageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      valuationBanner: { ...(p.valuationBanner || {}), imageUrl: undefined },
                    }))
                  }
                  className="text-[11px] text-amber-300 hover:underline cursor-pointer"
                >
                  Restaurer l'image par défaut
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={draft.valuationBanner?.imageUrl || ''}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    valuationBanner: { ...(p.valuationBanner || {}), imageUrl: e.target.value },
                  }))
                }
                placeholder="Laisser vide pour l'image par défaut ou coller https://..."
                className="flex-1 min-w-[200px] bg-[#041a38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
              />
              <label className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer border border-slate-600">
                Importer une image
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadSectionImage('valuationBanner', e)}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* 6. Why Choose Us */}
      {activeGroup === 'whyChooseUs' && (
        <div className="bg-[#041a38] p-5 rounded-2xl border border-slate-800 space-y-4">
          <h4 className="text-xs font-bold text-amber-400 uppercase tracking-widest">
            Section "Pourquoi nous choisir"
          </h4>
          {renderBilingualField(
            'Sur-titre',
            'whyChooseUs',
            'eyebrow',
            frDefault.whyChooseUs.eyebrow,
            enDefault.whyChooseUs.eyebrow
          )}
          {renderBilingualField(
            'Titre principal',
            'whyChooseUs',
            'title',
            frDefault.whyChooseUs.title,
            enDefault.whyChooseUs.title
          )}
          {renderBilingualField(
            'Atout 1 - Titre',
            'whyChooseUs',
            'item1Title',
            frDefault.whyChooseUs.item1Title,
            enDefault.whyChooseUs.item1Title
          )}
          {renderBilingualField(
            'Atout 1 - Description',
            'whyChooseUs',
            'item1Desc',
            frDefault.whyChooseUs.item1Desc,
            enDefault.whyChooseUs.item1Desc
          )}
          {renderBilingualField(
            'Atout 2 - Titre',
            'whyChooseUs',
            'item2Title',
            frDefault.whyChooseUs.item2Title,
            enDefault.whyChooseUs.item2Title
          )}
          {renderBilingualField(
            'Atout 2 - Description',
            'whyChooseUs',
            'item2Desc',
            frDefault.whyChooseUs.item2Desc,
            enDefault.whyChooseUs.item2Desc
          )}
          {renderBilingualField(
            'Atout 3 - Titre',
            'whyChooseUs',
            'item3Title',
            frDefault.whyChooseUs.item3Title,
            enDefault.whyChooseUs.item3Title
          )}
          {renderBilingualField(
            'Atout 3 - Description',
            'whyChooseUs',
            'item3Desc',
            frDefault.whyChooseUs.item3Desc,
            enDefault.whyChooseUs.item3Desc
          )}
          {renderBilingualField(
            'Atout 4 - Titre',
            'whyChooseUs',
            'item4Title',
            frDefault.whyChooseUs.item4Title,
            enDefault.whyChooseUs.item4Title
          )}
          {renderBilingualField(
            'Atout 4 - Description',
            'whyChooseUs',
            'item4Desc',
            frDefault.whyChooseUs.item4Desc,
            enDefault.whyChooseUs.item4Desc
          )}
        </div>
      )}

      {/* 7. Newsletter & Footer */}
      {activeGroup === 'footerAndNewsletter' && (
        <div className="bg-[#041a38] p-5 rounded-2xl border border-slate-800 space-y-4">
          <h4 className="text-xs font-bold text-amber-400 uppercase tracking-widest">
            Newsletter & Pied de page (Footer)
          </h4>

          {renderBilingualField(
            'Newsletter - Titre',
            'newsletter',
            'title',
            frDefault.newsletter.title,
            enDefault.newsletter.title
          )}
          {renderBilingualField(
            'Newsletter - Sous-titre',
            'newsletter',
            'subtitle',
            frDefault.newsletter.subtitle,
            enDefault.newsletter.subtitle
          )}
          {renderBilingualField(
            'Newsletter - Texte du bouton',
            'newsletter',
            'button',
            frDefault.newsletter.button,
            enDefault.newsletter.button
          )}

          {renderBilingualField(
            'Footer - Description agence',
            'footer',
            'description',
            frDefault.footer.description,
            enDefault.footer.description,
            true
          )}
          {renderBilingualField(
            'Footer - Mentions copyright',
            'footer',
            'rights',
            frDefault.footer.rights,
            enDefault.footer.rights
          )}

          <div className="bg-[#020e20]/80 border border-slate-800 rounded-xl p-3 space-y-3">
            <span className="text-xs font-bold text-slate-200 block">
              Coordonnées de contact (Footer)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] uppercase text-slate-400 block mb-1">
                  Téléphone
                </label>
                <input
                  type="text"
                  value={draft.footer?.phone ?? '(800) 123-4567'}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      footer: { ...(p.footer || {}), phone: e.target.value },
                    }))
                  }
                  className="w-full bg-[#041a38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase text-slate-400 block mb-1">
                  Email de contact
                </label>
                <input
                  type="text"
                  value={draft.footer?.email ?? 'info@homeluxe.com'}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      footer: { ...(p.footer || {}), email: e.target.value },
                    }))
                  }
                  className="w-full bg-[#041a38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
            <div>
              <label className="text-[10px] uppercase text-slate-400 block mb-1">
                Adresse physique du bureau
              </label>
              <input
                type="text"
                value={
                  draft.footer?.address ??
                  '123 Real Estate Blvd, Suite 100, Los Angeles, CA 90001'
                }
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    footer: { ...(p.footer || {}), address: e.target.value },
                  }))
                }
                className="w-full bg-[#041a38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>
        </div>
      )}

      {/* Save / Reset Bottom Bar */}
      <div className="bg-[#05224a] p-4 rounded-2xl border border-slate-700/80 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Réinitialiser le contenu par défaut</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/40 px-3 py-1.5 rounded-xl">
              <span className="text-xs text-red-200 font-medium">Confirmer la réinitialisation ?</span>
              <button
                type="button"
                onClick={handleResetAllContent}
                disabled={isSaving}
                className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer"
              >
                Oui
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] cursor-pointer"
              >
                Annuler
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-extrabold text-xs transition-all shadow-lg cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {isSaving ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Enregistrement...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>Enregistrer le contenu du site</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
