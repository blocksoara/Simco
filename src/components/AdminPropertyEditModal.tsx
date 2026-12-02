import React, { useState, useRef } from 'react';
import {
  X,
  Save,
  RefreshCw,
  Image as ImageIcon,
  Trash2,
  Star,
  AlertTriangle,
  Video as VideoIcon,
  Building2,
  DollarSign,
  User,
} from 'lucide-react';
import { Property, PropertyStatus } from '../types.ts';
import { Language, getAllCountriesList } from '../i18n/translations.ts';
import {
  CURRENCIES,
  formatPriceWithCurrency,
  getCurrency,
  getDefaultCurrencyForCountry,
} from '../data/currencies.ts';
import { compressImage } from '../utils/media.ts';
import { sanitizePropertyForPersistence } from '../utils/saspayClient.ts';

interface AdminPropertyEditModalProps {
  property: Property;
  lang: Language;
  onCancel: () => void;
  onSave: (updatedProp: Property) => Promise<void> | void;
}

export const AdminPropertyEditModal: React.FC<AdminPropertyEditModalProps> = ({
  property,
  lang,
  onCancel,
  onSave,
}) => {
  const initialCurrency =
    property.currency || getDefaultCurrencyForCountry(property.country || 'France') || 'USD';

  const [status, setStatus] = useState<PropertyStatus>(property.status || 'FOR SALE');
  const [propertyType, setPropertyType] = useState(property.type || 'Single Family Home');
  const [country, setCountry] = useState(property.country || 'France');
  const [city, setCity] = useState(property.city || '');
  const [address, setAddress] = useState(property.address || '');
  const [locationText, setLocationText] = useState(property.location || '');
  const [currency, setCurrency] = useState(initialCurrency);
  const [rawPrice, setRawPrice] = useState(String(property.rawPrice || 0));
  const [beds, setBeds] = useState(String(property.beds ?? 0));
  const [baths, setBaths] = useState(String(property.baths ?? 0));
  const [sqFt, setSqFt] = useState(property.sqFt || '');
  const [yearBuilt, setYearBuilt] = useState(
    property.yearBuilt ? String(property.yearBuilt) : String(new Date().getFullYear())
  );
  const [parking, setParking] = useState(property.parking || '');
  const [badge, setBadge] = useState(property.badge || '');
  const [featured, setFeatured] = useState(Boolean(property.featured));
  const [description, setDescription] = useState(property.description || '');

  const [coverImage, setCoverImage] = useState(property.image || '');
  const [galleryImages, setGalleryImages] = useState<string[]>(
    Array.isArray(property.images) && property.images.length > 0
      ? property.images
      : property.image
      ? [property.image]
      : []
  );
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState(property.video || '');

  const [agentName, setAgentName] = useState(property.agent?.name || '');
  const [agentPhone, setAgentPhone] = useState(property.agent?.phone || '');
  const [agentEmail, setAgentEmail] = useState(property.agent?.email || '');

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const countries = getAllCountriesList(lang);
  const hasExactCountryMatch = countries.some((c) => c.value === country);

  const handleUploadPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      const uploaded: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const isImage =
          file.type.startsWith('image/') ||
          /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(file.name);
        if (isImage) {
          const compressed = await compressImage(file, 1400, 1050, 0.78);
          if (compressed && compressed.length > 50 && compressed !== 'data:,') {
            uploaded.push(compressed);
          }
        }
      }
      if (uploaded.length > 0) {
        setGalleryImages((prev) => {
          const merged = [...prev, ...uploaded];
          if (!coverImage) {
            setCoverImage(uploaded[0]);
          }
          return merged;
        });
      }
    } catch (err) {
      console.warn('Admin edit image compression error:', err);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAddPhotoUrl = () => {
    const trimmed = newPhotoUrl.trim();
    if (!trimmed) return;
    setGalleryImages((prev) => {
      if (prev.includes(trimmed)) return prev;
      if (!coverImage) setCoverImage(trimmed);
      return [...prev, trimmed];
    });
    setNewPhotoUrl('');
  };

  const handleSetCover = (url: string) => {
    setCoverImage(url);
    setGalleryImages((prev) => [url, ...prev.filter((u) => u !== url)]);
  };

  const handleRemoveGalleryPhoto = (url: string) => {
    setGalleryImages((prev) => {
      const next = prev.filter((u) => u !== url);
      if (coverImage === url) {
        setCoverImage(next[0] || '');
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);

    if (!address.trim()) {
      setSaveError("L'adresse ou le titre du bien est obligatoire.");
      return;
    }

    setIsSaving(true);
    try {
      const numericPrice = Math.max(0, parseFloat(String(rawPrice).replace(/\s+/g, '')) || 0);
      const curr = getCurrency(currency);
      const formattedPrice = formatPriceWithCurrency(numericPrice, curr.code);
      const isRent = status === 'FOR RENT' || status === 'À LOUER';
      const period = isRent ? (lang === 'fr' ? '/mois' : '/mo') : '';

      const orderedImages = Array.from(
        new Set([coverImage.trim(), ...galleryImages.map((g) => g.trim())].filter(Boolean))
      );

      const computedLocation =
        locationText.trim() ||
        [city.trim(), country.trim()].filter(Boolean).join(', ');

      const updatedProp: Property = sanitizePropertyForPersistence({
        ...property,
        status,
        type: propertyType.trim() || 'Single Family Home',
        country: country.trim(),
        city: city.trim(),
        address: address.trim(),
        location: computedLocation,
        currency: curr.code,
        currencySymbol: curr.symbol,
        rawPrice: numericPrice,
        price: formattedPrice,
        period,
        beds: Math.max(0, parseInt(beds, 10) || 0),
        baths: Math.max(0, parseInt(baths, 10) || 0),
        sqFt: sqFt.trim(),
        yearBuilt: parseInt(yearBuilt, 10) || undefined,
        parking: parking.trim() || undefined,
        badge: badge.trim() || undefined,
        featured,
        description: description.trim(),
        image: orderedImages[0] || property.image,
        images: orderedImages.length > 0 ? orderedImages : [property.image],
        video: videoUrl.trim(),
        agent:
          agentName.trim() || agentPhone.trim() || agentEmail.trim()
            ? {
                ...(property.agent || {}),
                name: agentName.trim() || property.agent?.name || 'Direction Homeluxe',
                phone: agentPhone.trim() || property.agent?.phone || '',
                email: agentEmail.trim() || property.agent?.email || '',
              }
            : property.agent,
      });

      await onSave(updatedProp);
      onCancel();
    } catch (err: any) {
      setSaveError(
        err?.message || "Impossible d'enregistrer les modifications de cette annonce."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onCancel}
    >
      <div
        className="bg-[#03152d] border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[90vh] shadow-2xl flex flex-col overflow-hidden text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#020e20] px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white">
              Modifier l'annonce
            </h3>
            <p className="text-[11px] text-slate-400 truncate max-w-md">
              ID : {property.id} • {property.address}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {saveError && (
            <div className="bg-red-500/10 border border-red-500/40 text-red-300 p-3 rounded-xl text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Section 1: Main Info */}
          <div className="bg-[#041a38] p-4 rounded-xl border border-slate-800 space-y-3.5">
            <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              <span>Informations générales</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">
                  Adresse / Titre *
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">
                  Ville
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">
                  Pays
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  {!hasExactCountryMatch && country && (
                    <option value={country}>{country}</option>
                  )}
                  {countries.map((c) => (
                    <option key={c.value} value={c.value}>
                      {lang === 'fr' ? c.labelFr : c.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">
                  Statut
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PropertyStatus)}
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="FOR SALE">À VENDRE (FOR SALE)</option>
                  <option value="FOR RENT">À LOUER (FOR RENT)</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">
                  Type de bien
                </label>
                <input
                  type="text"
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                  list="admin-property-types"
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
                <datalist id="admin-property-types">
                  <option value="Single Family Home" />
                  <option value="Condo / Apartment" />
                  <option value="Coastal Villa" />
                  <option value="Luxury Villa" />
                  <option value="Terrain / Parcelle" />
                  <option value="Villa d'Architecte" />
                </datalist>
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-300 font-medium block mb-1">
                Localisation affichée (optionnel)
              </label>
              <input
                type="text"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="ex: Beverly Hills, CA 90210, United States"
                className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Section 2: Pricing & Specs */}
          <div className="bg-[#041a38] p-4 rounded-xl border border-slate-800 space-y-3.5">
            <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2">
              <DollarSign className="w-4 h-4" />
              <span>Prix & Caractéristiques</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">
                  Devise
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.labelFr}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">
                  Montant ({currency})
                </label>
                <input
                  type="number"
                  min="0"
                  value={rawPrice}
                  onChange={(e) => setRawPrice(e.target.value)}
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">
                  Badge (optionnel)
                </label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="ex: Exclusivité Homeluxe"
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">Chambres</label>
                <input
                  type="number"
                  min="0"
                  value={beds}
                  onChange={(e) => setBeds(e.target.value)}
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">Bains</label>
                <input
                  type="number"
                  min="0"
                  value={baths}
                  onChange={(e) => setBaths(e.target.value)}
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">Surface</label>
                <input
                  type="text"
                  value={sqFt}
                  onChange={(e) => setSqFt(e.target.value)}
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">Année</label>
                <input
                  type="number"
                  value={yearBuilt}
                  onChange={(e) => setYearBuilt(e.target.value)}
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">Parking</label>
                <input
                  type="text"
                  value={parking}
                  onChange={(e) => setParking(e.target.value)}
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="w-4 h-4 rounded text-amber-500"
              />
              <span className="text-xs font-semibold text-white">
                Mettre ce bien en vedette (Featured)
              </span>
            </label>

            <div>
              <label className="text-xs text-slate-300 font-medium block mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-[#020e20] border border-slate-700 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Section 3: Media */}
          <div className="bg-[#041a38] p-4 rounded-xl border border-slate-800 space-y-3.5">
            <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2">
              <ImageIcon className="w-4 h-4" />
              <span>Photos & Vidéo</span>
            </h4>

            <div>
              <label className="text-xs text-slate-300 font-medium block mb-1">
                Photo principale (URL ou import)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={coverImage}
                  onChange={(e) => setCoverImage(e.target.value)}
                  className="flex-1 bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-600 cursor-pointer shrink-0"
                >
                  Importer photo(s)
                </button>
              </div>
              <input
                type="file"
                ref={fileInputRef}
                multiple
                accept="image/*"
                onChange={handleUploadPhotos}
                className="hidden"
              />
            </div>

            <div>
              <label className="text-xs text-slate-300 font-medium block mb-1">
                Ajouter une URL à la galerie ({galleryImages.length} photo(s))
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={newPhotoUrl}
                  onChange={(e) => setNewPhotoUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={handleAddPhotoUrl}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-white font-semibold cursor-pointer"
                >
                  Ajouter
                </button>
              </div>

              {galleryImages.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-3">
                  {galleryImages.map((imgUrl, index) => {
                    const isCover = imgUrl === coverImage;
                    return (
                      <div
                        key={`${index}-${imgUrl.slice(0, 24)}`}
                        className={`relative aspect-video rounded-lg overflow-hidden border ${
                          isCover ? 'border-amber-400' : 'border-slate-700'
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`Photo ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-black/70 px-1.5 py-1 flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => handleSetCover(imgUrl)}
                            className={`text-[10px] font-semibold flex items-center gap-0.5 cursor-pointer ${
                              isCover ? 'text-amber-300' : 'text-slate-200 hover:text-white'
                            }`}
                            title="Définir comme photo principale"
                          >
                            <Star className={`w-3 h-3 ${isCover ? 'fill-amber-300' : ''}`} />
                            <span>{isCover ? 'Couverture' : 'Principale'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveGalleryPhoto(imgUrl)}
                            className="text-red-400 hover:text-red-300 cursor-pointer"
                            title="Retirer cette photo"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs text-slate-300 font-medium block mb-1">
                URL Vidéo (optionnel)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white pr-9 focus:outline-none focus:border-amber-400"
                />
                <VideoIcon className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
              </div>
            </div>
          </div>

          {/* Section 4: Agent Info */}
          <div className="bg-[#041a38] p-4 rounded-xl border border-slate-800 space-y-3">
            <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2">
              <User className="w-4 h-4" />
              <span>Contact / Conseiller associé</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                placeholder="Nom du conseiller"
                className="bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              />
              <input
                type="text"
                value={agentPhone}
                onChange={(e) => setAgentPhone(e.target.value)}
                placeholder="Téléphone"
                className="bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              />
              <input
                type="email"
                value={agentEmail}
                onChange={(e) => setAgentEmail(e.target.value)}
                placeholder="Email"
                className="bg-[#020e20] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Enregistrement...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Enregistrer les modifications</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
