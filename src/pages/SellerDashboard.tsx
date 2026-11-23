import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  ShieldCheck, 
  TrendingUp, 
  Users, 
  ArrowLeft, 
  Send, 
  Boxes, 
  Plus, 
  Trash2, 
  Package, 
  MessageSquare, 
  Upload, 
  Loader2, 
  X, 
  Building2,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { productService } from '../services/productService';
import { manufacturerService } from '../services/manufacturerService';
import { enquiryService } from '../services/enquiryService';
import { storageService } from '../services/storageService';
import { DataError } from '../components/DataStates';
import { applyImageFallback } from '../lib/productImage';
import type { Product, Category, Manufacturer } from '../types';
import type { EnquiryRecord } from '../types/database';

export const SellerDashboard: React.FC = () => {
  const {
    manufacturer,
    role,
    isAuthenticated,
    signup,
    login,
    setupError,
    retryManufacturerSetup,
    clearSetupError,
  } = useAuth();

  // Mode for unauthenticated / non-manufacturer view
  const [activePortalTab, setActivePortalTab] = useState<'products' | 'enquiries'>('products');
  const [formMode, setFormMode] = useState<'register' | 'login'>('register');

  // Registration Form states
  const [workshopName, setWorkshopName] = useState('');
  const [city, setCity] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPassword, setContactPassword] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [specialization, setSpecialization] = useState('Solid Wood & Heritage Furniture');
  const [submittingAuth, setSubmittingAuth] = useState(false);
  const [authMsg, setAuthMsg] = useState<{ text: string; isError: boolean } | null>(null);

  // Authenticated Manufacturer Dashboard states
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  // Verified workshops shown on the public onboarding view.
  const [partnerManufacturers, setPartnerManufacturers] = useState<Manufacturer[]>([]);
  const [partnersError, setPartnersError] = useState<string | null>(null);

  // Add Product Modal states
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdCategory, setNewProdCategory] = useState('');
  const [newProdPrice, setNewProdPrice] = useState<number>(35000);
  const [newProdMaterial, setNewProdMaterial] = useState('Seasoned Hardwood & Brass');
  const [newProdWidth, setNewProdWidth] = useState<number>(180);
  const [newProdHeight, setNewProdHeight] = useState<number>(85);
  const [newProdDepth, setNewProdDepth] = useState<number>(90);
  const [newProdCity, setNewProdCity] = useState('Saharanpur');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdImageUrl, setNewProdImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  const isManufacturer = isAuthenticated && (role === 'manufacturer' || Boolean(manufacturer));
  const isVerifiedManufacturer = isManufacturer && Boolean(manufacturer?.is_verified);
  const isPendingVerification = isManufacturer && Boolean(manufacturer) && !isVerifiedManufacturer;

  // Load Dashboard Data for the signed-in workshop only.
  useEffect(() => {
    let active = true;
    const mfrId = manufacturer?.id;
    if (!isManufacturer || !mfrId) return;

    const fetchDashboardData = async () => {
      setLoadingDashboard(true);
      setDashboardError(null);
      try {
        const [prods, enqs, cats] = await Promise.all([
          productService.getProductsByManufacturer(mfrId),
          enquiryService.getEnquiriesForManufacturer(mfrId),
          productService.getCategories(),
        ]);
        if (active) {
          setMyProducts(prods);
          setEnquiries(enqs);
          setCategories(cats);
          setNewProdCategory((current) => current || cats[0]?.id || '');
        }
      } catch (err) {
        console.error('Failed to load seller dashboard data:', err);
        if (active) {
          setDashboardError(err instanceof Error ? err.message : 'Failed to load workshop data.');
        }
      } finally {
        if (active) setLoadingDashboard(false);
      }
    };

    fetchDashboardData();
    return () => {
      active = false;
    };
  }, [isManufacturer, manufacturer?.id]);

  // Verified workshops on the public onboarding view.
  useEffect(() => {
    let active = true;
    const loadPartners = async () => {
      try {
        const mfrs = await manufacturerService.getManufacturers();
        if (active) setPartnerManufacturers(mfrs.slice(0, 3));
      } catch (err) {
        console.error('Failed to load partner workshops:', err);
        if (active) {
          setPartnersError(err instanceof Error ? err.message : 'Failed to load partner workshops.');
        }
      }
    };
    loadPartners();
    return () => {
      active = false;
    };
  }, []);

  // Handle Registration
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAuth(true);
    setAuthMsg(null);

    try {
      if (formMode === 'register') {
        const { error, needsEmailConfirmation } = await signup({
          email: contactEmail,
          password: contactPassword,
          fullName: ownerName || workshopName,
          role: 'manufacturer',
          manufacturerDetails: {
            businessName: workshopName,
            city: city || 'Saharanpur',
            specialization,
          },
        });
        if (error) {
          setAuthMsg({ text: error, isError: true });
        } else if (needsEmailConfirmation) {
          setAuthMsg({
            text: 'Check your email to confirm your account. After confirming, sign in here to finish setting up your workshop.',
            isError: false,
          });
        } else {
          setAuthMsg({
            text: 'Workshop registered. Your account is pending verification before products can be published.',
            isError: false,
          });
        }
      } else {
        const { error } = await login(contactEmail, contactPassword);
        if (error) {
          setAuthMsg({ text: error, isError: true });
        }
      }
    } catch (err: any) {
      setAuthMsg({ text: err.message || 'Auth action failed', isError: true });
    } finally {
      setSubmittingAuth(false);
    }
  };

  // Handle Image Upload
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!manufacturer?.id) {
      alert('Complete your workshop registration before uploading product images.');
      return;
    }

    setUploadingImage(true);
    try {
      const { publicUrl, error } = await storageService.uploadProductImage(file, manufacturer.id);
      if (error) {
        alert(error);
      } else if (publicUrl) {
        setNewProdImageUrl(publicUrl);
      }
    } catch (err: any) {
      alert(err.message || 'Image upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  // Handle Create Product
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdImageUrl) {
      alert('Please upload a product image or provide an image URL');
      return;
    }

    if (!manufacturer?.id) {
      alert('Complete your workshop registration before listing products.');
      return;
    }
    if (categories.length === 0) {
      alert('Furniture categories are unavailable. Please refresh and try again.');
      return;
    }

    setSavingProduct(true);
    try {
      const catId = newProdCategory || categories[0].id;

      const { data, error } = await productService.createProduct({
        manufacturer_id: manufacturer.id,
        category_id: catId,
        name: newProdName,
        description: newProdDesc,
        price: Number(newProdPrice),
        material: newProdMaterial,
        width: Number(newProdWidth),
        height: Number(newProdHeight),
        depth: Number(newProdDepth),
        image_url: newProdImageUrl,
        city: newProdCity || manufacturer?.city || 'Saharanpur',
        stock_status: 'in_stock',
        // Unverified workshops may only save inactive drafts (Option B).
        is_active: isVerifiedManufacturer,
      });

      if (error) {
        alert(error);
      } else {
        setAddModalOpen(false);
        resetProductForm();
        if (data) {
          setMyProducts((prev) => [data, ...prev]);
        }
      }
    } catch (err: any) {
      alert(err.message || 'Product creation failed');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this furniture piece?')) return;
    try {
      await productService.deleteProduct(id);
      setMyProducts((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  const handleUpdateStatus = async (enquiryId: string, status: any) => {
    try {
      await enquiryService.updateEnquiryStatus(enquiryId, status);
      setEnquiries((prev) =>
        prev.map((e) => (e.id === enquiryId ? { ...e, status } : e))
      );
    } catch (err) {
      console.error('Update enquiry status error:', err);
    }
  };

  const resetProductForm = () => {
    setNewProdName('');
    setNewProdPrice(35000);
    setNewProdDesc('');
    setNewProdImageUrl('');
  };

  // If user is a verified manufacturer, render the active Seller Portal
  if (isManufacturer) {
    return (
      <div className="py-10 bg-[#F7F5F0] min-h-screen">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          {/* Dashboard Header */}
          <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF1EC] border border-[#C47C58]/20 text-[#C47C58] text-xs font-bold uppercase tracking-widest mb-2">
                <Building2 className="w-3.5 h-3.5" />
                <span>ARTISAN WORKSHOP CONSOLE</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#252525]">
                {manufacturer?.business_name || 'Manufacturer Studio'}
              </h1>
              <p className="text-xs text-[#777777] mt-1">
                {manufacturer?.city || 'India'} • {manufacturer?.specialization || 'Fine Furniture'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#354B3A] text-white font-medium text-xs hover:bg-[#2B3D2F] transition-colors shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Furniture Piece</span>
            </button>
          </div>

          {/* Metric Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
            <div className="bg-white p-5 rounded-2xl border border-[#E5E1D8] shadow-xs">
              <span className="text-xs text-[#777777] font-semibold uppercase tracking-wider">Active Pieces</span>
              <div className="text-2xl font-serif font-bold text-[#252525] mt-1">{myProducts.length} Listed</div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-[#E5E1D8] shadow-xs">
              <span className="text-xs text-[#777777] font-semibold uppercase tracking-wider">Direct Enquiries</span>
              <div className="text-2xl font-serif font-bold text-[#C47C58] mt-1">{enquiries.length} Inquiries</div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-[#E5E1D8] shadow-xs">
              <span className="text-xs text-[#777777] font-semibold uppercase tracking-wider">Workshop Status</span>
              <div className={`text-2xl font-serif font-bold mt-1 ${
                isVerifiedManufacturer ? 'text-emerald-700' : 'text-amber-700'
              }`}>
                {isVerifiedManufacturer ? 'Verified Partner' : 'Pending Verification'}
              </div>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex items-center gap-2 mb-6 border-b border-[#E5E1D8] pb-3">
            <button
              type="button"
              onClick={() => setActivePortalTab('products')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                activePortalTab === 'products'
                  ? 'bg-[#354B3A] text-white'
                  : 'bg-white text-[#777777] hover:text-[#252525]'
              }`}
            >
              <Package className="w-4 h-4" />
              <span>Cataloged Pieces ({myProducts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePortalTab('enquiries')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                activePortalTab === 'enquiries'
                  ? 'bg-[#354B3A] text-white'
                  : 'bg-white text-[#777777] hover:text-[#252525]'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>Customer Enquiries ({enquiries.length})</span>
            </button>
          </div>

          {dashboardError && <DataError message={dashboardError} className="mb-6" />}

          {setupError && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{setupError}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={retryManufacturerSetup}
                  className="px-3 py-1.5 rounded-lg bg-[#354B3A] text-white font-semibold hover:bg-[#2B3D2F] transition-colors cursor-pointer"
                >
                  Retry setup
                </button>
                <button
                  type="button"
                  onClick={clearSetupError}
                  className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 font-semibold hover:bg-red-100 transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {!manufacturer?.id && (
            <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
              Your workshop profile is still being set up. Product and enquiry tools will become available once it is ready.
            </div>
          )}

          {isPendingVerification && manufacturer?.id && (
            <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
              Your workshop is registered but not yet verified. You can save inactive product drafts; they become visible to customers after verification.
            </div>
          )}

          {/* Tab Content: Products */}
          {activePortalTab === 'products' && (
            <div>
              {loadingDashboard ? (
                <div className="py-20 text-center">
                  <Loader2 className="w-8 h-8 text-[#354B3A] animate-spin mx-auto mb-2" />
                  <p className="text-xs text-[#777777]">Loading workshop products...</p>
                </div>
              ) : myProducts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {myProducts.map((p) => (
                    <div key={p.id} className="bg-white rounded-2xl border border-[#E5E1D8] overflow-hidden shadow-xs flex flex-col justify-between">
                      <div>
                        <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-100 relative">
                          <img src={p.image} alt={p.name} onError={(e) => applyImageFallback(e.currentTarget)} className="w-full h-full object-cover" />
                          <span className="absolute top-3 left-3 bg-[#354B3A] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                            {p.category}
                          </span>
                        </div>
                        <div className="p-4">
                          <h4 className="font-serif text-base font-bold text-[#252525] line-clamp-1 mb-1">{p.name}</h4>
                          <div className="text-xs text-[#777777] line-clamp-2 mb-3">{p.description}</div>
                          <div className="text-base font-bold text-[#354B3A]">₹{p.price.toLocaleString('en-IN')}</div>
                        </div>
                      </div>
                      <div className="p-4 pt-0 border-t border-[#E5E1D8]/50 flex items-center justify-between mt-3">
                        <Link to={`/product/${p.id}`} className="text-xs font-semibold text-[#354B3A] hover:underline">
                          View Live Page
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Delete product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-white rounded-3xl p-12 text-center border border-[#E5E1D8]">
                  <Package className="w-12 h-12 text-[#777777] mx-auto mb-3" />
                  <h3 className="font-serif text-xl font-bold text-[#252525] mb-2">No Pieces Cataloged Yet</h3>
                  <p className="text-xs text-[#777777] mb-6">List your handcrafted furniture to receive direct inquiries from designers and homeowners.</p>
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(true)}
                    className="px-6 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F]"
                  >
                    Add Your First Piece
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Tab Content: Enquiries */}
          {activePortalTab === 'enquiries' && (
            <div className="space-y-4">
              {enquiries.length > 0 ? (
                enquiries.map((enq) => (
                  <div key={enq.id} className="bg-white p-6 rounded-2xl border border-[#E5E1D8] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                          enq.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : enq.status === 'in_progress'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}>
                          {enq.status.replace(/_/g, ' ')}
                        </span>
                        <span className="text-xs text-[#777777]">
                          Received: {new Date(enq.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#252525] mt-2">"{enq.message}"</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#777777]">Set Status:</span>
                      <select
                        value={enq.status}
                        onChange={(e) => handleUpdateStatus(enq.id, e.target.value as any)}
                        className="px-3 py-1.5 rounded-lg border border-[#E5E1D8] bg-[#F7F5F0] text-xs font-medium"
                      >
                        <option value="pending">Pending</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  </div>
                ))
              ) : (
                <div className="bg-white rounded-3xl p-12 text-center border border-[#E5E1D8]">
                  <MessageSquare className="w-12 h-12 text-[#777777] mx-auto mb-3" />
                  <h3 className="font-serif text-xl font-bold text-[#252525] mb-2">No Enquiries Yet</h3>
                  <p className="text-xs text-[#777777]">Customer customization and order requests will appear here in real-time.</p>
                </div>
              )}
            </div>
          )}

          {/* Add Product Modal */}
          {addModalOpen && (
            <div 
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
              onClick={() => setAddModalOpen(false)}
            >
              <div 
                className="w-full max-w-xl bg-white rounded-3xl shadow-2xl p-6 sm:p-8 border border-[#E5E1D8] max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between pb-4 border-b border-[#E5E1D8] mb-4">
                  <h3 className="font-serif text-xl font-bold text-[#252525]">List New Furniture Piece</h3>
                  <button onClick={() => setAddModalOpen(false)} className="text-[#777777] hover:text-[#252525]">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleCreateProduct} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1">
                      Piece Title
                    </label>
                    <input
                      type="text"
                      required
                      value={newProdName}
                      onChange={(e) => setNewProdName(e.target.value)}
                      placeholder="e.g. Malabar Hand-Chiseled Teak Coffee Table"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1">
                        Category
                      </label>
                      <select
                        value={newProdCategory}
                        onChange={(e) => setNewProdCategory(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1">
                        Price (₹ INR)
                      </label>
                      <input
                        type="number"
                        required
                        value={newProdPrice}
                        onChange={(e) => setNewProdPrice(Number(e.target.value))}
                        className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1">
                        Materials & Joinery
                      </label>
                      <input
                        type="text"
                        value={newProdMaterial}
                        onChange={(e) => setNewProdMaterial(e.target.value)}
                        placeholder="e.g. 100% Solid Sheesham Wood"
                        className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1">
                        Workshop City
                      </label>
                      <input
                        type="text"
                        value={newProdCity}
                        onChange={(e) => setNewProdCity(e.target.value)}
                        placeholder="e.g. Saharanpur"
                        className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#252525] mb-1">Width (cm)</label>
                      <input
                        type="number"
                        value={newProdWidth}
                        onChange={(e) => setNewProdWidth(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-[#E5E1D8] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#252525] mb-1">Height (cm)</label>
                      <input
                        type="number"
                        value={newProdHeight}
                        onChange={(e) => setNewProdHeight(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-[#E5E1D8] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#252525] mb-1">Depth (cm)</label>
                      <input
                        type="number"
                        value={newProdDepth}
                        onChange={(e) => setNewProdDepth(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-[#E5E1D8] text-xs"
                      />
                    </div>
                  </div>

                  {/* Image Upload Area */}
                  <div>
                    <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1">
                      Product Photograph (Supabase Storage)
                    </label>
                    <div className="border-2 border-dashed border-[#E5E1D8] rounded-2xl p-4 text-center hover:border-[#354B3A] transition-colors">
                      {newProdImageUrl ? (
                        <div className="flex items-center gap-3">
                          <img src={newProdImageUrl} alt="Uploaded" className="w-16 h-16 object-cover rounded-xl" />
                          <span className="text-xs text-emerald-700 font-medium truncate flex-1">{newProdImageUrl}</span>
                          <button
                            type="button"
                            onClick={() => setNewProdImageUrl('')}
                            className="text-xs text-red-600 hover:underline"
                          >
                            Change
                          </button>
                        </div>
                      ) : (
                        <label className="cursor-pointer block">
                          <Upload className="w-6 h-6 text-[#777777] mx-auto mb-1" />
                          <span className="text-xs text-[#354B3A] font-semibold">Click to upload image</span>
                          <span className="block text-[10px] text-[#777777]">JPG, PNG, WEBP up to 5MB</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleFileChange}
                            className="hidden"
                          />
                        </label>
                      )}
                      {uploadingImage && (
                        <div className="mt-2 text-xs text-[#354B3A] flex items-center justify-center gap-1.5">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Uploading to product-images bucket...</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1">
                      Artisan Description
                    </label>
                    <textarea
                      rows={3}
                      value={newProdDesc}
                      onChange={(e) => setNewProdDesc(e.target.value)}
                      placeholder="Describe the craftsmanship, wood seasoning, and unique design features..."
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingProduct || uploadingImage}
                    className="w-full py-3.5 rounded-xl bg-[#354B3A] text-white font-semibold text-xs hover:bg-[#2B3D2F] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {savingProduct ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Publishing to Catalog...</span>
                      </>
                    ) : (
                      <span>Publish Furniture Piece</span>
                    )}
                  </button>
                </form>
              </div>
            </div>
          )}

        </div>
      </div>
    );
  }

  // Fallback: If not logged in as a manufacturer, render onboarding & registration
  return (
    <div className="py-10 bg-[#F7F5F0] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="mb-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#777777] hover:text-[#354B3A] mb-4 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>

          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-widest text-[#C47C58] mb-2 block">
              Direct-to-Customer Artisan Collective
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#252525]">
              For Furniture Manufacturers & Craftsmen
            </h1>
            <p className="text-base text-[#777777] mt-2">
              Empower your workshop with cutting-edge 3D room visualization, AI recommendations, and direct customer relationships without predatory middleman commissions.
            </p>
          </div>
        </div>

        {/* Benefits Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white p-6 rounded-2xl border border-[#E5E1D8] shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-[#354B3A]/10 text-[#354B3A] flex items-center justify-center mb-4">
              <Boxes className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg font-bold text-[#252525] mb-2">
              Automated 3D Models & AR
            </h3>
            <p className="text-xs text-[#777777] leading-relaxed">
              We convert your standard product photographs into spatial 3D visualization models so customers can preview your pieces in their exact room layout.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-[#E5E1D8] shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-[#354B3A]/10 text-[#354B3A] flex items-center justify-center mb-4">
              <TrendingUp className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg font-bold text-[#252525] mb-2">
              Fair Artisan Margins
            </h3>
            <p className="text-xs text-[#777777] leading-relaxed">
              Eliminate deep retailer cuts. Keep up to 92% of your true manufacturing retail value while offering competitive prices directly to home designers.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-[#E5E1D8] shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-[#354B3A]/10 text-[#354B3A] flex items-center justify-center mb-4">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg font-bold text-[#252525] mb-2">
              Verified Client Inquiries
            </h3>
            <p className="text-xs text-[#777777] leading-relaxed">
              Receive high-intent, dimension-verified custom inquiries directly to your workshop with transparent order tracking and guaranteed escrow payments.
            </p>
          </div>
        </div>

        {/* Onboarding Form & Showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-12">
          {/* Application Form (7 cols) */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-8 border border-[#E5E1D8] shadow-xs">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#E5E1D8]">
              <h3 className="font-serif text-2xl font-bold text-[#252525]">
                {formMode === 'register' ? 'Register Your Workshop' : 'Manufacturer Log In'}
              </h3>
              <div className="flex items-center gap-1 bg-[#F7F5F0] p-1 rounded-xl text-xs">
                <button
                  type="button"
                  onClick={() => setFormMode('register')}
                  className={`px-3 py-1 rounded-lg font-medium transition-all ${
                    formMode === 'register' ? 'bg-[#354B3A] text-white' : 'text-[#777777]'
                  }`}
                >
                  Register
                </button>
                <button
                  type="button"
                  onClick={() => setFormMode('login')}
                  className={`px-3 py-1 rounded-lg font-medium transition-all ${
                    formMode === 'login' ? 'bg-[#354B3A] text-white' : 'text-[#777777]'
                  }`}
                >
                  Log In
                </button>
              </div>
            </div>

            {authMsg && (
              <div className={`p-4 rounded-xl text-xs mb-4 ${
                authMsg.isError ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}>
                {authMsg.text}
              </div>
            )}

            {setupError && (
              <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{setupError}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={retryManufacturerSetup}
                    className="px-3 py-1.5 rounded-lg bg-[#354B3A] text-white font-semibold hover:bg-[#2B3D2F] transition-colors cursor-pointer"
                  >
                    Retry setup
                  </button>
                  <button
                    type="button"
                    onClick={clearSetupError}
                    className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 font-semibold hover:bg-red-100 transition-colors cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-4">
              {formMode === 'register' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#252525] uppercase tracking-wider mb-1.5">
                        Workshop / Brand Name
                      </label>
                      <input
                        type="text"
                        required
                        value={workshopName}
                        onChange={(e) => setWorkshopName(e.target.value)}
                        placeholder="e.g. Malabar Teak Crafts"
                        className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#252525] uppercase tracking-wider mb-1.5">
                        City & State
                      </label>
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Saharanpur, UP"
                        className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#252525] uppercase tracking-wider mb-1.5">
                      Master Artisan / Owner Name
                    </label>
                    <input
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="e.g. Master Mohd. Tariq"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#252525] uppercase tracking-wider mb-1.5">
                      Primary Craft Specialty
                    </label>
                    <select
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                    >
                      <option>Solid Wood & Heritage Furniture</option>
                      <option>Custom Upholstery & Couches</option>
                      <option>Contemporary Scandinavian Oak</option>
                      <option>Orthopedic Mattresses & Sleep Tech</option>
                      <option>Brass, Metal & Stone Fusion</option>
                    </select>
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#252525] uppercase tracking-wider mb-1.5">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="maker@workshop.in"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#252525] uppercase tracking-wider mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={contactPassword}
                    onChange={(e) => setContactPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingAuth}
                className="w-full py-3.5 rounded-xl bg-[#354B3A] text-white font-semibold text-xs hover:bg-[#2B3D2F] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {submittingAuth ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing with Supabase...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>{formMode === 'register' ? 'Register & Enter Workshop Console' : 'Sign In to Console'}</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Current Partner Showcase (5 cols) */}
          <div className="lg:col-span-5 bg-white rounded-3xl p-8 border border-[#E5E1D8] shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#354B3A] uppercase tracking-wider mb-3">
                <ShieldCheck className="w-4 h-4 text-[#C47C58]" />
                <span>Featured Partner Guilds</span>
              </div>
              <h4 className="font-serif text-xl font-bold text-[#252525] mb-4">
                Already Powering Local Makers
              </h4>

              <div className="space-y-4">
                {partnersError && (
                  <p className="text-[11px] text-red-600">{partnersError}</p>
                )}
                {!partnersError && partnerManufacturers.length === 0 && (
                  <p className="text-[11px] text-[#777777]">
                    Verified workshops will be showcased here once they are listed.
                  </p>
                )}
                {partnerManufacturers.map((m) => (
                  <div key={m.id} className="flex items-center gap-3 p-3 rounded-xl bg-[#F7F5F0]">
                    <img src={m.image} alt={m.name} onError={(e) => applyImageFallback(e.currentTarget)} className="w-12 h-12 rounded-lg object-cover" />
                    <div>
                      <h5 className="font-serif text-xs font-bold text-[#252525]">{m.name}</h5>
                      <p className="text-[11px] text-[#777777]">{m.city}, {m.state}</p>
                      <span className="text-[10px] font-semibold text-[#354B3A]">{m.specialization}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-[#E5E1D8] text-xs text-[#777777] text-center">
              Questions? Reach out to our Guild Relations team at <strong className="text-[#252525]">guild@furnivision.ai</strong>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
