import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building2, 
  MapPin, 
  DollarSign, 
  Maximize2, 
  Info, 
  Save, 
  ArrowLeft,
  CheckCircle,
  AlertCircle,
  Check,
  ImagePlus,
  Trash2,
  Star
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../services/api';
import { PropertyType, ListingPurpose, FurnishingStatus, AreaUnit, PropertyVisibility } from '../types';

interface FormState {
  title: string;
  description: string;
  propertyType: PropertyType;
  listingPurpose: ListingPurpose;
  visibility: PropertyVisibility;
  priceAmount: string;
  priceCurrency: string;
  securityDepositAmount: string;
  securityDepositCurrency: string;
  maintenanceChargesAmount: string;
  maintenanceChargesCurrency: string;
  negotiable: boolean;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  country: string;
  zipCode: string;
  latitude: string;
  longitude: string;
  areaValue: string;
  areaUnit: AreaUnit;
  bedrooms: string;
  bathrooms: string;
  parkingCount: number;
  parkingType: string;
  furnishingStatus: FurnishingStatus | '';
  constructionYear: string;
  floorNumber: string;
  totalFloors: string;
  facingDirection: string;
  possessionStatus: string;
  petFriendly: boolean;
  availabilityDate: string;
  slug: string;
  amenities: string[];
}

const initialFormState: FormState = {
  title: '',
  description: '',
  propertyType: 'FLAT',
  listingPurpose: 'RENT',
  visibility: 'PUBLIC',
  priceAmount: '',
  priceCurrency: 'INR',
  securityDepositAmount: '',
  securityDepositCurrency: 'INR',
  maintenanceChargesAmount: '',
  maintenanceChargesCurrency: 'INR',
  negotiable: false,
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  country: 'India',
  zipCode: '',
  latitude: '',
  longitude: '',
  areaValue: '',
  areaUnit: 'SQ_FT',
  bedrooms: '',
  bathrooms: '',
  parkingCount: 0,
  parkingType: '',
  furnishingStatus: '',
  constructionYear: '',
  floorNumber: '',
  totalFloors: '',
  facingDirection: '',
  possessionStatus: '',
  petFriendly: false,
  availabilityDate: '',
  slug: '',
  amenities: []
};

const defaultAmenitiesList = [
  { key: 'LIFT', label: 'Elevator / Lift' },
  { key: 'BALCONY', label: 'Balcony' },
  { key: 'GYM', label: 'Gym / Fitness Center' },
  { key: 'POWER_BACKUP', label: 'Power Backup' },
  { key: 'SECURITY', label: '24/7 Security' },
  { key: 'SWIMMING_POOL', label: 'Swimming Pool' },
  { key: 'CLUBHOUSE', label: 'Club House' },
  { key: 'WIFI', label: 'Broadband Internet' },
  { key: 'WATER_HEATER', label: 'Water Heater / Geyser' },
  { key: 'AC', label: 'Air Conditioning' }
];

interface SelectedImageItem {
  id: string;
  file: File;
  previewUrl: string;
  isCover: boolean;
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export default function CreatePropertyPage() {
  const [formData, setFormData] = useState<FormState>(initialFormState);
  const [selectedImages, setSelectedImages] = useState<SelectedImageItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [createdPropertyId, setCreatedPropertyId] = useState<string | null>(null);
  const [autosaveMsg, setAutosaveMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      selectedImages.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    };
  }, []);

  const handleImageFilesSelected = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    const additions: SelectedImageItem[] = [];
    for (const file of Array.from(files)) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
        setError(`Unsupported file type for "${file.name}". Please upload JPEG, PNG, WEBP, or GIF images.`);
        continue;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setError(`"${file.name}" exceeds the 10MB size limit.`);
        continue;
      }
      if (selectedImages.length + additions.length >= 20) {
        setError('Maximum 20 images allowed per property.');
        break;
      }
      additions.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        isCover: selectedImages.length === 0 && additions.length === 0,
      });
    }
    if (additions.length > 0) {
      setSelectedImages((prev) => [...prev, ...additions]);
    }
  };

  const handleRemoveImage = (imageId: string) => {
    setSelectedImages((prev) => {
      const target = prev.find((i) => i.id === imageId);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      const next = prev.filter((i) => i.id !== imageId);
      if (next.length > 0 && !next.some((i) => i.isCover)) {
        next[0] = { ...next[0], isCover: true };
      }
      return next;
    });
  };

  const handleSetCoverPreview = (imageId: string) => {
    setSelectedImages((prev) => prev.map((img) => ({ ...img, isCover: img.id === imageId })));
  };

  // Load draft from localStorage on mount
  useEffect(() => {
    const savedDraft = localStorage.getItem('rw-property-create-draft');
    if (savedDraft) {
      try {
        setFormData(JSON.parse(savedDraft));
        setAutosaveMsg('Restored draft from local storage');
        setTimeout(() => setAutosaveMsg(null), 3000);
      } catch (e) {
        console.error('Failed to parse saved draft:', e);
      }
    }
  }, []);

  // Autosave to localStorage when formData changes
  useEffect(() => {
    if (formData === initialFormState) {
      return;
    }
    const timer = setTimeout(() => {
      localStorage.setItem('rw-property-create-draft', JSON.stringify(formData));
      setAutosaveMsg('Draft auto-saved');
      setTimeout(() => setAutosaveMsg(null), 2000);
    }, 1000); // Debounce save by 1 second

    return () => clearTimeout(timer);
  }, [formData]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const isCheckbox = type === 'checkbox';
    
    setFormData(prev => ({
      ...prev,
      [name]: isCheckbox ? (e.target as HTMLInputElement).checked : value
    }));
  };

  const handleParkingCount = (change: number) => {
    setFormData(prev => ({
      ...prev,
      parkingCount: Math.max(0, prev.parkingCount + change)
    }));
  };

  const handleAmenityChange = (amenityKey: string) => {
    setFormData(prev => {
      const isSelected = prev.amenities.includes(amenityKey);
      const amenities = isSelected
        ? prev.amenities.filter(a => a !== amenityKey)
        : [...prev.amenities, amenityKey];
      return { ...prev, amenities };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const parsedPrice = parseFloat(formData.priceAmount);
    const parsedArea = parseFloat(formData.areaValue);
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      setError('Please enter a valid price greater than 0.');
      setLoading(false);
      return;
    }
    if (isNaN(parsedArea) || parsedArea <= 0) {
      setError('Please enter a valid property area greater than 0.');
      setLoading(false);
      return;
    }

    // Format request payload to match backend DTO (publish immediately without admin approval)
    const payload = {
      title: formData.title.trim(),
      description: formData.description?.trim() || null,
      propertyType: formData.propertyType,
      listingPurpose: formData.listingPurpose,
      visibility: formData.visibility,
      publishImmediately: true,
      price: {
        amount: parsedPrice,
        currency: formData.priceCurrency
      },
      securityDeposit: formData.securityDepositAmount ? {
        amount: parseFloat(formData.securityDepositAmount),
        currency: formData.securityDepositCurrency
      } : null,
      maintenanceCharges: formData.maintenanceChargesAmount ? {
        amount: parseFloat(formData.maintenanceChargesAmount),
        currency: formData.maintenanceChargesCurrency
      } : null,
      negotiable: formData.negotiable,
      address: {
        line1: formData.addressLine1.trim(),
        line2: formData.addressLine2?.trim() || null,
        city: formData.city.trim(),
        state: formData.state.trim(),
        country: formData.country.trim() || 'India',
        zipCode: formData.zipCode.trim()
      },
      geoLocation: (formData.latitude && formData.longitude) ? {
        latitude: parseFloat(formData.latitude),
        longitude: parseFloat(formData.longitude)
      } : null,
      area: {
        value: parsedArea,
        unit: formData.areaUnit
      },
      bedrooms: formData.bedrooms ? parseInt(formData.bedrooms, 10) : null,
      bathrooms: formData.bathrooms ? parseInt(formData.bathrooms, 10) : null,
      parkingCount: formData.parkingCount,
      parkingType: formData.parkingType || null,
      furnishingStatus: formData.furnishingStatus || null,
      constructionYear: formData.constructionYear ? parseInt(formData.constructionYear, 10) : null,
      floorNumber: formData.floorNumber ? parseInt(formData.floorNumber, 10) : null,
      totalFloors: formData.totalFloors ? parseInt(formData.totalFloors, 10) : null,
      facingDirection: formData.facingDirection || null,
      possessionStatus: formData.possessionStatus || null,
      petFriendly: formData.petFriendly,
      availabilityDate: formData.availabilityDate || null,
      slug: formData.slug || null,
      amenities: formData.amenities
    };

    try {
      setUploadStatus('Publishing property listing...');
      const createRes = await apiClient.post('/properties', payload);
      const createdId: string = createRes.data?.data?.id;
      setCreatedPropertyId(createdId);

      // Upload selected images if any
      if (createdId && selectedImages.length > 0) {
        let failedCount = 0;
        for (let idx = 0; idx < selectedImages.length; idx++) {
          const item = selectedImages[idx];
          setUploadStatus(`Uploading image ${idx + 1} of ${selectedImages.length}...`);
          try {
            const fd = new FormData();
            fd.append('file', item.file);
            fd.append('mediaType', 'IMAGE');
            const uploadRes = await apiClient.post(`/media/properties/${createdId}`, fd, {
              headers: { 'Content-Type': 'multipart/form-data' },
            });
            const uploadedMediaId = uploadRes.data?.data?.id;
            if (item.isCover && uploadedMediaId && idx > 0) {
              await apiClient.patch(`/media/${uploadedMediaId}/cover`).catch(() => {});
            }
          } catch (uploadErr) {
            console.error(`Failed to upload image ${item.file.name}:`, uploadErr);
            failedCount++;
          }
        }
        if (failedCount > 0) {
          setError(`Property published, but ${failedCount} image(s) could not be uploaded. You can retry from Manage Photos.`);
        }
      }

      setSuccess(true);
      localStorage.removeItem('rw-property-create-draft'); // Clear autosave draft on success
      setTimeout(() => {
        navigate(createdId ? `/properties/${createdId}` : '/dashboard');
      }, 1500);
    } catch (err: any) {
      console.error(err);
      setError(getApiErrorMessage(err, 'Validation failed. Please check your fields.'));
    } finally {
      setUploadStatus(null);
      setLoading(false);
    }
  };

  const handleClearDraft = () => {
    if (window.confirm('Clear all form fields and delete saved draft?')) {
      setFormData(initialFormState);
      localStorage.removeItem('rw-property-create-draft');
      setAutosaveMsg('Draft cleared');
      setTimeout(() => setAutosaveMsg(null), 2000);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 animate-fade-in">
      <div className="mb-6 flex items-center justify-between">
        <button 
          onClick={() => navigate('/listings')} 
          className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Listings</span>
        </button>

        {autosaveMsg && (
          <span className="text-xs text-indigo-400 flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-ping"></span>
            {autosaveMsg}
          </span>
        )}
      </div>

      <div className="glass border border-slate-800 rounded-3xl p-6 md:p-8">
        <div className="flex justify-between items-start border-b border-slate-900 pb-6 mb-8">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-100 to-indigo-200 bg-clip-text text-transparent">
              List &amp; Publish Your Property
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Enter your property details, upload photos, and publish directly. Your listing goes live immediately.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClearDraft}
            className="px-3 py-1.5 text-xs text-slate-400 hover:text-white border border-slate-800 hover:border-slate-700 rounded-lg transition-colors"
          >
            Clear Draft
          </button>
        </div>

        {success ? (
          <div className="text-center py-12 space-y-4">
            <CheckCircle className="w-16 h-16 text-emerald-500 mx-auto animate-bounce" />
            <h2 className="text-2xl font-bold text-slate-200">Property Published Live!</h2>
            <p className="text-slate-400">Your property is now publicly visible and searchable.</p>
            {createdPropertyId && (
              <button
                type="button"
                onClick={() => navigate(`/properties/${createdPropertyId}`)}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold"
              >
                View Published Property
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8">
            {error && (
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Section 1: Basic Property Details */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-indigo-400 flex items-center gap-2 border-b border-slate-900 pb-2">
                <Building2 className="w-5 h-5" />
                <span>Basic Details</span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Property Title *</label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    required
                    placeholder="e.g. Modern 2 BHK Apartment near IT Park"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">SEO Friendly Slug</label>
                  <input
                    type="text"
                    name="slug"
                    value={formData.slug}
                    onChange={handleChange}
                    placeholder="e.g. 2bhk-flat-baner (Optional)"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="md:col-span-3 space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Description</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    rows={4}
                    placeholder="Describe amenities, location advantages, house rules, etc."
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all resize-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Property Type *</label>
                  <select
                    name="propertyType"
                    value={formData.propertyType}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-300 text-sm transition-all"
                  >
                    <option value="ROOM">Room</option>
                    <option value="FLAT">Flat / Apartment</option>
                    <option value="APARTMENT">Apartment Complex</option>
                    <option value="HOUSE">Independent House</option>
                    <option value="VILLA">Villa</option>
                    <option value="PG">PG (Paying Guest)</option>
                    <option value="HOSTEL">Hostel</option>
                    <option value="OFFICE">Office Space</option>
                    <option value="SHOP">Shop</option>
                    <option value="COMMERCIAL_SPACE">Commercial Space</option>
                    <option value="LAND">Land / Plot</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Listing Purpose *</label>
                  <select
                    name="listingPurpose"
                    value={formData.listingPurpose}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-300 text-sm transition-all"
                  >
                    <option value="RENT">Rent</option>
                    <option value="SALE">Sale</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Listing Visibility *</label>
                  <select
                    name="visibility"
                    value={formData.visibility}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-300 text-sm transition-all"
                  >
                    <option value="PUBLIC">Public</option>
                    <option value="PRIVATE">Private</option>
                    <option value="HIDDEN">Hidden</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 2: Pricing details */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-indigo-400 flex items-center gap-2 border-b border-slate-900 pb-2">
                <DollarSign className="w-5 h-5" />
                <span>Pricing Model</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Price Amount *</label>
                  <input
                    type="number"
                    name="priceAmount"
                    value={formData.priceAmount}
                    onChange={handleChange}
                    required
                    min="0"
                    placeholder="e.g. 15000"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Security Deposit</label>
                  <input
                    type="number"
                    name="securityDepositAmount"
                    value={formData.securityDepositAmount}
                    onChange={handleChange}
                    min="0"
                    placeholder="Optional (e.g. 30000)"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Maintenance Charges</label>
                  <input
                    type="number"
                    name="maintenanceChargesAmount"
                    value={formData.maintenanceChargesAmount}
                    onChange={handleChange}
                    min="0"
                    placeholder="Optional (e.g. 1500)"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="sm:col-span-3 py-1 flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="negotiable"
                    name="negotiable"
                    checked={formData.negotiable}
                    onChange={handleChange}
                    className="w-4.5 h-4.5 rounded bg-slate-950 border border-slate-800 focus:ring-indigo-500 accent-indigo-500 cursor-pointer"
                  />
                  <label htmlFor="negotiable" className="text-sm text-slate-350 cursor-pointer font-medium select-none">
                    Price is Negotiable
                  </label>
                </div>
              </div>
            </div>

            {/* Section 3: Address / Location details */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-indigo-400 flex items-center gap-2 border-b border-slate-900 pb-2">
                <MapPin className="w-5 h-5" />
                <span>Location details</span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Complete Address *</label>
                  <input
                    type="text"
                    name="addressLine1"
                    value={formData.addressLine1}
                    onChange={handleChange}
                    required
                    placeholder="House/Flat No., Building, Street"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Locality / Neighbourhood *</label>
                  <input
                    type="text"
                    name="addressLine2"
                    value={formData.addressLine2}
                    onChange={handleChange}
                    required
                    placeholder="e.g. Baner, Bandra West, Koramangala"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4 md:col-span-2">
                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">City *</label>
                    <input
                      type="text"
                      name="city"
                      value={formData.city}
                      onChange={handleChange}
                      required
                      placeholder="e.g. Pune"
                      className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">State *</label>
                    <input
                      type="text"
                      name="state"
                      value={formData.state}
                      onChange={handleChange}
                      required
                      placeholder="e.g. Maharashtra"
                      className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">ZIP Code *</label>
                    <input
                      type="text"
                      name="zipCode"
                      value={formData.zipCode}
                      onChange={handleChange}
                      required
                      placeholder="e.g. 411001"
                      className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Country *</label>
                    <input
                      type="text"
                      name="country"
                      value={formData.country}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 md:col-span-2">
                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Latitude</label>
                    <input
                      type="number"
                      step="any"
                      name="latitude"
                      value={formData.latitude}
                      onChange={handleChange}
                      placeholder="Optional (e.g. 18.5204)"
                      className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Longitude</label>
                    <input
                      type="number"
                      step="any"
                      name="longitude"
                      value={formData.longitude}
                      onChange={handleChange}
                      placeholder="Optional (e.g. 73.8567)"
                      className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 4: Property Specifications */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-indigo-400 flex items-center gap-2 border-b border-slate-900 pb-2">
                <Maximize2 className="w-5 h-5" />
                <span>Property Specifications</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Area Value *</label>
                  <input
                    type="number"
                    step="any"
                    name="areaValue"
                    value={formData.areaValue}
                    onChange={handleChange}
                    required
                    placeholder="e.g. 1200"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Area Unit *</label>
                  <select
                    name="areaUnit"
                    value={formData.areaUnit}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-300 text-sm transition-all"
                  >
                    <option value="SQ_FT">Square Feet (sq ft)</option>
                    <option value="SQ_M">Square Meters (sq m)</option>
                    <option value="ACRE">Acre</option>
                    <option value="HECTARE">Hectare</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Bedrooms (BHK)</label>
                  <input
                    type="number"
                    name="bedrooms"
                    value={formData.bedrooms}
                    onChange={handleChange}
                    placeholder="e.g. 2"
                    min="1"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Bathrooms</label>
                  <input
                    type="number"
                    name="bathrooms"
                    value={formData.bathrooms}
                    onChange={handleChange}
                    placeholder="e.g. 2"
                    min="1"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Furnishing Status</label>
                  <select
                    name="furnishingStatus"
                    value={formData.furnishingStatus}
                    onChange={handleChange}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-350 text-sm transition-all"
                  >
                    <option value="">Select Status</option>
                    <option value="UNFURNISHED">Unfurnished</option>
                    <option value="SEMI_FURNISHED">Semi-Furnished</option>
                    <option value="FULLY_FURNISHED">Fully-Furnished</option>
                  </select>
                </div>

                <div className="space-y-1.5 flex flex-col justify-between">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Parking Count</label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleParkingCount(-1)}
                      className="w-10 h-10 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 flex items-center justify-center text-slate-300 font-bold"
                    >
                      -
                    </button>
                    <span className="text-slate-200 font-bold text-sm w-8 text-center">{formData.parkingCount}</span>
                    <button
                      type="button"
                      onClick={() => handleParkingCount(1)}
                      className="w-10 h-10 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 flex items-center justify-center text-slate-300 font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 5: Extensible Amenities */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-indigo-400 flex items-center gap-2 border-b border-slate-900 pb-2">
                <Building2 className="w-5 h-5" />
                <span>Amenities & Features</span>
              </h2>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {defaultAmenitiesList.map(amenity => {
                  const isSelected = formData.amenities.includes(amenity.key);
                  return (
                    <button
                      key={amenity.key}
                      type="button"
                      onClick={() => handleAmenityChange(amenity.key)}
                      className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-sm font-semibold transition-all text-left ${
                        isSelected 
                          ? 'bg-indigo-500/10 border-indigo-500 text-indigo-300 shadow-md shadow-indigo-500/5' 
                          : 'bg-slate-950 border-slate-850 hover:border-slate-750 text-slate-400 hover:text-slate-300'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded flex items-center justify-center border transition-all ${
                        isSelected ? 'bg-indigo-500 border-indigo-500 text-white' : 'border-slate-700'
                      }`}>
                        {isSelected && <Check className="w-3 h-3" />}
                      </div>
                      <span>{amenity.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 6: Enriched Optional Metadata */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-indigo-400 flex items-center gap-2 border-b border-slate-900 pb-2">
                <Info className="w-5 h-5" />
                <span>Enriched Metadata (Optional)</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Construction Year</label>
                  <input
                    type="number"
                    name="constructionYear"
                    value={formData.constructionYear}
                    onChange={handleChange}
                    placeholder="e.g. 2020"
                    min="1900"
                    max={new Date().getFullYear() + 5}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Floor Number</label>
                  <input
                    type="number"
                    name="floorNumber"
                    value={formData.floorNumber}
                    onChange={handleChange}
                    placeholder="e.g. 4"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Total Floors</label>
                  <input
                    type="number"
                    name="totalFloors"
                    value={formData.totalFloors}
                    onChange={handleChange}
                    placeholder="e.g. 10"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Facing Direction</label>
                  <input
                    type="text"
                    name="facingDirection"
                    value={formData.facingDirection}
                    onChange={handleChange}
                    placeholder="e.g. East, North-East"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Possession Status</label>
                  <input
                    type="text"
                    name="possessionStatus"
                    value={formData.possessionStatus}
                    onChange={handleChange}
                    placeholder="e.g. Immediate, Dec 2026"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-200 text-sm transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Availability Date</label>
                  <input
                    type="date"
                    name="availabilityDate"
                    value={formData.availabilityDate}
                    onChange={handleChange}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none text-slate-350 text-sm transition-all"
                  />
                </div>

                <div className="sm:col-span-3 py-1 flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="petFriendly"
                    name="petFriendly"
                    checked={formData.petFriendly}
                    onChange={handleChange}
                    className="w-4.5 h-4.5 rounded bg-slate-950 border border-slate-800 focus:ring-indigo-500 accent-indigo-500 cursor-pointer"
                  />
                  <label htmlFor="petFriendly" className="text-sm text-slate-350 cursor-pointer font-medium select-none">
                    Pet Friendly Listing
                  </label>
                </div>
              </div>
            </div>

            {/* Section 7: Property Photos & Preview */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-indigo-400 flex items-center gap-2 border-b border-slate-900 pb-2">
                <ImagePlus className="w-5 h-5" />
                <span>Property Photos (Preview Before Publishing)</span>
              </h2>

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleImageFilesSelected(e.dataTransfer.files);
                }}
                className="border-2 border-dashed border-slate-800 hover:border-indigo-500/60 rounded-2xl p-6 text-center cursor-pointer transition-all bg-slate-950/40 hover:bg-indigo-500/[0.03]"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleImageFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                />
                <ImagePlus className="w-8 h-8 text-indigo-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-200">
                  Click or drag &amp; drop multiple property photos
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  JPEG, PNG, WEBP, GIF up to 10MB each (max 20 photos)
                </p>
              </div>

              {selectedImages.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {selectedImages.map((img) => (
                    <div
                      key={img.id}
                      className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800 group"
                    >
                      <img
                        src={img.previewUrl}
                        alt={img.file.name}
                        className="w-full h-32 object-cover"
                      />
                      {img.isCover && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-bold uppercase flex items-center gap-1">
                          <Star className="w-3 h-3 fill-current" /> Cover
                        </span>
                      )}
                      <div className="p-2 flex items-center justify-between gap-1 bg-slate-950/90 border-t border-slate-900">
                        {!img.isCover ? (
                          <button
                            type="button"
                            onClick={() => handleSetCoverPreview(img.id)}
                            className="text-[10px] font-semibold text-amber-400 hover:underline"
                          >
                            Set Cover
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400 truncate">{img.file.name}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(img.id)}
                          className="p-1 text-slate-400 hover:text-rose-400"
                          title="Remove image"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions Footer */}
            <div className="pt-6 border-t border-slate-900 flex justify-end items-center gap-4">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="px-5 py-3 rounded-xl border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white transition-all text-sm font-semibold"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-secondary text-white font-semibold shadow-lg shadow-indigo-500/10 hover:opacity-95 disabled:opacity-50 transition-all text-sm"
              >
                {loading ? (
                  <div className="w-4.5 h-4.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{uploadStatus || 'Publish Property Now'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
