
import React, { useState, useEffect, useRef } from 'react';
import { Transaction, StoreSettings, PaperSize, InvoiceType } from '../types';
import PrintInvoice from './PrintInvoice';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { Save, Loader2, FileText, Printer, Globe, ZoomIn, ZoomOut, Maximize2, Image as ImageIcon, AlertCircle, Palette } from 'lucide-react';
import { formatPrinterError, getActivePrinterLabel, printTransactionDirect } from '../utils/printer';
import { DEFAULT_MODERN_COLORS, INVOICE_THEMES, normalizeInvoiceTheme } from '../utils/invoiceThemes';
import { InvoiceTheme } from '../types';

interface InvoicePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (mode?: 'print' | 'pdf' | 'jpg' | 'direct') => void;
  transaction: Transaction;
  settings: StoreSettings;
  setSettings: React.Dispatch<React.SetStateAction<StoreSettings>>;
  paperSize: PaperSize;
  onPaperSizeChange: (size: PaperSize) => void;
  invoiceType: InvoiceType;
  onInvoiceTypeChange: (type: InvoiceType) => void;
  t: any;
}

const InvoicePreviewModal: React.FC<InvoicePreviewModalProps> = ({ 
  isOpen, onClose, onConfirm, transaction, settings, setSettings, paperSize, onPaperSizeChange, 
  invoiceType, onInvoiceTypeChange, t
}) => {
  const effectiveInvoiceType = settings.enableDelivery === false ? 'main' : invoiceType;
  const [customWidth, setCustomWidth] = useState(settings.savedCustomSize?.width || 100);
  const [customHeight, setCustomHeight] = useState(settings.savedCustomSize?.height || 150);
  const [scale, setScale] = useState(1);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [isAutoFit, setIsAutoFit] = useState<boolean>(true);
  const [autoScale, setAutoScale] = useState<number>(1);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [isGeneratingJPG, setIsGeneratingJPG] = useState(false);
  const [isDirectPrinting, setIsDirectPrinting] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);
  const isExporting = isGeneratingPDF || isGeneratingJPG || isDirectPrinting;
  
  const containerRef = useRef<HTMLDivElement>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);
  const pdfAreaRef = useRef<HTMLDivElement>(null);

  const captureInvoiceCanvas = async () => {
    if (!pdfAreaRef.current) return null;
    const element = pdfAreaRef.current;
    return await html2canvas(element, {
      scale: 4, // lebih tajam
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      scrollX: 0,
      scrollY: 0,
      windowWidth: element.scrollWidth,
      windowHeight: element.scrollHeight,
      imageTimeout: 0,
      logging: false,
    });
  };

  const getInvoiceFilenameBase = () => {
    const formattedDate = new Date(transaction.date)
      .toISOString()
      .slice(0, 10)
      .replace(/-/g, '');
    const safeName = transaction.customerName
      ? transaction.customerName.replace(/[^a-zA-Z0-9]/g, '_')
      : 'Pelanggan';
    return `Nota_${safeName}_${formattedDate}_${transaction.id.substring(0, 6)}`;
  };

  const handleDownloadPDF = async () => {
    if (!pdfAreaRef.current) return;
    setIsGeneratingPDF(true);
    try {
      const canvas = await captureInvoiceCanvas();
      if (!canvas) return;

      const imgData = canvas.toDataURL('image/png');
      
      let widthMm = 210;
      let defaultHeightMm = 297;
      let isDynamicHeight = false;
      
      switch(paperSize) {
        case 'A4': 
          widthMm = 210; 
          defaultHeightMm = 297; 
          break;
        case 'A5': 
          widthMm = 148; 
          defaultHeightMm = 210; 
          break;
        case 'Thermal': 
          widthMm = 80; 
          isDynamicHeight = true;
          break;
        case 'Thermal50': 
          widthMm = 50; 
          isDynamicHeight = true;
          break;
        case 'Custom': 
          widthMm = customWidth; 
          defaultHeightMm = customHeight; 
          break;
      }
      
      // Calculate height in mm preserving the exact aspect ratio of the rendered content
      const imgHeightMm = (canvas.height * widthMm) / canvas.width;
      
      // For thermal or long receipts, the page height matches the content.
      // For standard sheets (like A4/A5), we keep the standard page height unless the content overflows.
      const finalHeightMm = (isDynamicHeight || imgHeightMm > defaultHeightMm) ? imgHeightMm : defaultHeightMm;
      
      const orientation = widthMm > finalHeightMm ? 'l' : 'p';
      
      const pdf = new jsPDF({
        orientation: orientation,
        unit: 'mm',
        format: [widthMm, finalHeightMm],
      });
      
      pdf.addImage(imgData, 'PNG', 0, 0, widthMm, imgHeightMm);
      
      const filename = `${getInvoiceFilenameBase()}.pdf`;
      
      pdf.save(filename);
      onConfirm('pdf');
    } catch (error) {
      console.error('Gagal membuat PDF:', error);
      alert('Gagal membuat PDF. Silakan coba lagi.');
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const handleDownloadJPG = async () => {
    if (!pdfAreaRef.current) return;
    setIsGeneratingJPG(true);
    try {
      const canvas = await captureInvoiceCanvas();
      if (!canvas) return;

      const jpgData = canvas.toDataURL('image/jpeg', 0.95);
      const filename = `${getInvoiceFilenameBase()}.jpg`;

      const link = document.createElement('a');
      link.href = jpgData;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      onConfirm('jpg');
    } catch (error) {
      console.error('Gagal membuat JPG:', error);
      alert('Gagal membuat JPG. Silakan coba lagi.');
    } finally {
      setIsGeneratingJPG(false);
    }
  };

  const handlePrintAction = async () => {
    setPrintError(null);
    if (paperSize === 'Custom') {
      setSettings(prev => ({
        ...prev,
        savedCustomSize: { width: customWidth, height: customHeight }
      }));
    }

    const cfg = settings.printerConfig;
    const useDirect = cfg && cfg.mode !== 'browser' && cfg.autoPrintDirect !== false;

    if (!useDirect) {
      onConfirm('print');
      return;
    }

    setIsDirectPrinting(true);
    try {
      await printTransactionDirect(
        transaction,
        settings,
        paperSize,
        effectiveInvoiceType,
        async () => {
          const canvas = await captureInvoiceCanvas();
          return canvas ? canvas.toDataURL('image/png') : null;
        },
        customWidth,
        customHeight
      );
      onConfirm('direct');
    } catch (err) {
      setPrintError(formatPrinterError(err, cfg.mode));
    } finally {
      setIsDirectPrinting(false);
    }
  };

  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        const offsetWidth = containerRef.current.offsetWidth;
        if (!offsetWidth || offsetWidth <= 100) return;

        const containerWidth = offsetWidth - 48; // padding offset
        
        // Konversi mm ke pixel (asumsi standar 96 DPI: 1mm = 3.78px)
        let paperWidthPx = 794;
        switch(paperSize) {
          case 'A4': paperWidthPx = 210 * 3.78; break;
          case 'A5': paperWidthPx = 148 * 3.78; break;
          case 'Thermal': paperWidthPx = 80 * 3.78; break;
          case 'Thermal50': paperWidthPx = 50 * 3.78; break;
          case 'Custom': paperWidthPx = customWidth * 3.78; break;
        }

        const calculated = containerWidth < paperWidthPx 
          ? Math.max(0.35, Math.min(1, containerWidth / paperWidthPx)) 
          : 1;
        setAutoScale(calculated);
        if (isAutoFit) {
          setScale(calculated);
          setZoomPercent(Math.round(calculated * 100));
        }
      }
    };

    if (isOpen) {
      setPrintError(null);
      handleResize();
      const timer = setTimeout(handleResize, 120);
      window.addEventListener('resize', handleResize);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('resize', handleResize);
      };
    }
  }, [isOpen, paperSize, customWidth, isAutoFit]);

  const handleZoomChange = (newZoom: number) => {
    const clamped = Math.max(35, Math.min(220, Math.round(newZoom)));
    setIsAutoFit(false);
    setZoomPercent(clamped);
    setScale(clamped / 100);
  };

  const handleZoomIn = () => {
    handleZoomChange(zoomPercent + 15);
  };

  const handleZoomOut = () => {
    handleZoomChange(zoomPercent - 15);
  };

  const handleResetAutoFit = () => {
    setIsAutoFit(true);
    setScale(autoScale);
    setZoomPercent(Math.round(autoScale * 100));
  };

  if (!isOpen) return null;

  const saveCustomSize = () => {
    setSettings(prev => ({
      ...prev,
      savedCustomSize: { width: customWidth, height: customHeight }
    }));
    alert(t.size_saved);
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-100 w-full max-w-6xl max-h-[98vh] sm:max-h-[95vh] rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
        
        {/* Header Responsif */}
        <header className="px-3 py-2.5 sm:px-6 sm:py-3.5 bg-white border-b border-slate-200 flex flex-wrap justify-between items-center gap-2 sm:gap-3">
          <div className="text-center sm:text-left">
            <h3 className="text-sm sm:text-base font-bold text-slate-800 leading-tight">{t.preview_note}</h3>
            <p className="hidden sm:block text-[10px] text-slate-500">{t.preview_desc}</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Tipe Nota */}
            {settings.enableDelivery !== false && (
              <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-0.5 sm:gap-1">
                {[
                  { id: 'main', label: t.main_invoice },
                  { id: 'delivery', label: t.delivery_note }
                ].map((type) => (
                  <button 
                    key={type.id}
                    onClick={() => onInvoiceTypeChange(type.id as InvoiceType)}
                    className={`px-2.5 py-1 sm:px-3 sm:py-1.5 text-[9px] sm:text-[10px] font-black rounded-lg transition-all whitespace-nowrap ${invoiceType === type.id ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            )}

            {/* Pilihan Ukuran Kertas */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-0.5 sm:gap-1">
              {[
                { id: 'A4', label: 'A4' },
                { id: 'A5', label: 'A5' },
                { id: 'Thermal', label: '80mm' },
                { id: 'Thermal50', label: '50mm' },
                { id: 'Custom', label: 'Custom' }
              ].map((s) => (
                <button 
                  key={s.id}
                  onClick={() => onPaperSizeChange(s.id as PaperSize)}
                  className={`px-2 py-1 sm:px-2.5 sm:py-1.5 text-[9px] sm:text-[10px] font-black rounded-lg transition-all whitespace-nowrap ${paperSize === s.id ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Pilihan Tema Nota & Warna Kustom */}
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
              <Palette className="w-3.5 h-3.5 text-blue-600 ml-1 shrink-0" />
              <select
                value={normalizeInvoiceTheme(settings.invoiceTheme)}
                onChange={(e) => setSettings(prev => ({ ...prev, invoiceTheme: e.target.value as InvoiceTheme }))}
                aria-label="Pilih Tema Nota"
                className="bg-white text-slate-700 text-[9px] sm:text-[10px] font-black rounded-lg px-2 py-1 border border-slate-200 outline-none cursor-pointer"
              >
                {INVOICE_THEMES.map((theme) => (
                  <option key={theme.id} value={theme.id}>
                    {theme.name}
                  </option>
                ))}
              </select>

              {normalizeInvoiceTheme(settings.invoiceTheme) === 'modern' && (() => {
                const colors = settings.invoiceThemeColors || DEFAULT_MODERN_COLORS;
                const updateColors = (patch: Partial<typeof colors>) => {
                  setSettings(prev => ({
                    ...prev,
                    invoiceThemeColors: {
                      ...DEFAULT_MODERN_COLORS,
                      ...(prev.invoiceThemeColors || {}),
                      ...patch,
                    },
                  }));
                };
                return (
                  <div className="flex items-center gap-1 pl-1 border-l border-slate-200">
                    <input
                      type="color"
                      value={colors.primary}
                      onChange={(e) => updateColors({ primary: e.target.value })}
                      title="Warna Utama"
                      aria-label="Warna Utama"
                      className="w-5 h-5 rounded border border-slate-200 cursor-pointer p-0 bg-white shrink-0"
                    />
                    <button
                      type="button"
                      onClick={() => updateColors({ useDualColor: !colors.useDualColor })}
                      title={colors.useDualColor ? 'Mode 2 Warna aktif (klik untuk 1 Warna)' : 'Mode 1 Warna aktif (klik untuk 2 Warna)'}
                      className={`px-1.5 py-0.5 rounded text-[8px] font-black transition-all whitespace-nowrap ${
                        colors.useDualColor
                          ? 'bg-blue-600 text-white'
                          : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      {colors.useDualColor ? '2W' : '1W'}
                    </button>
                    {colors.useDualColor && (
                      <input
                        type="color"
                        value={colors.secondary}
                        onChange={(e) => updateColors({ secondary: e.target.value })}
                        title="Warna Kedua (Aksen)"
                        aria-label="Warna Kedua"
                        className="w-5 h-5 rounded border border-slate-200 cursor-pointer p-0 bg-white shrink-0"
                      />
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Bahasa Nota Switch ID / EN */}
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
              <Globe className="w-3.5 h-3.5 text-blue-600 ml-1 shrink-0" />
              <button
                type="button"
                onClick={() => {
                  const currentLang = settings.invoiceLanguage || 'id';
                  const nextLang = currentLang === 'id' ? 'en' : 'id';
                  setSettings(prev => ({ ...prev, invoiceLanguage: nextLang }));
                }}
                className={`relative w-14 h-6 rounded-full p-0.5 transition-colors duration-200 focus:outline-none cursor-pointer flex items-center border select-none ${
                  (settings.invoiceLanguage || 'id') === 'en'
                    ? 'bg-blue-600 border-blue-600'
                    : 'bg-slate-200 border-slate-300'
                }`}
                title={`Bahasa Nota: ${(settings.invoiceLanguage || 'id') === 'en' ? 'English (EN)' : 'Indonesia (ID)'}. Klik untuk beralih.`}
              >
                <div className="w-full flex justify-between items-center px-1.5 text-[8px] font-black pointer-events-none">
                  <span className={(settings.invoiceLanguage || 'id') === 'id' ? 'opacity-0' : 'text-blue-100'}>ID</span>
                  <span className={(settings.invoiceLanguage || 'id') === 'en' ? 'opacity-0' : 'text-slate-400'}>EN</span>
                </div>
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-md flex items-center justify-center text-[9px] font-black transition-transform duration-200 ease-out ${
                    (settings.invoiceLanguage || 'id') === 'en'
                      ? 'translate-x-[30px] text-blue-600'
                      : 'translate-x-0 text-slate-800'
                  }`}
                >
                  {(settings.invoiceLanguage || 'id') === 'en' ? 'EN' : 'ID'}
                </span>
              </button>
            </div>

            <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors">✕</button>
          </div>
        </header>

        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* Controls Panel (Custom Size Only) */}
          {paperSize === 'Custom' && (
            <div className="w-full md:w-64 bg-white border-r border-slate-100 p-4 sm:p-6 space-y-4 animate-in slide-in-from-left-4 shrink-0">
              <h4 className="font-bold text-[10px] text-slate-400 uppercase tracking-widest">{t.size_settings}</h4>
              <div className="grid grid-cols-2 md:grid-cols-1 gap-3">
                <div>
                  <label className="block text-[10px] font-bold mb-1">{t.width}</label>
                  <input 
                    type="number" 
                    value={customWidth} 
                    onChange={e => setCustomWidth(Number(e.target.value))}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold mb-1">{t.height}</label>
                  <input 
                    type="number" 
                    value={customHeight} 
                    onChange={e => setCustomHeight(Number(e.target.value))}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
              </div>
              <button 
                onClick={saveCustomSize}
                className="w-full bg-slate-800 text-white py-2 rounded-lg text-xs font-bold hover:bg-black transition-colors flex items-center justify-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" /> {t.save_size}
              </button>
            </div>
          )}

          {/* Preview Area dengan Logic Auto-Scale & Zoom Kontrol */}
          <div ref={containerRef} className="relative flex-1 overflow-auto p-4 sm:p-8 md:p-12 flex justify-center items-start bg-slate-300/30">
            <div 
              className="origin-top transition-all duration-150 ease-out shadow-2xl my-auto"
              style={{ 
                zoom: scale,
                width: 'fit-content',
                height: 'fit-content',
              }}
            >
              <div ref={printAreaRef}>
                <PrintInvoice transaction={transaction} settings={settings} paperSize={paperSize} invoiceType={effectiveInvoiceType} customWidth={customWidth} customHeight={customHeight} t={t} />
              </div>
            </div>
          </div>
        </div>

        {/* Footer Responsif */}
        <footer className="px-4 py-3 sm:px-8 sm:py-4 bg-white border-t border-slate-200 flex flex-col gap-4">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status:</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-black ${transaction.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                {transaction.status === 'Completed' ? t.settle : t.pending}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                <Printer className="w-3 h-3 text-blue-600 shrink-0" />
                {getActivePrinterLabel(settings.printerConfig)}
              </span>
            </div>

            {/* Pindahan Kotak Merah ke Posisi Kotak Biru: Kontrol Ukuran Tampilan (Zoom & Scale) */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
              <span className="text-[9px] sm:text-[10px] font-black uppercase text-slate-500 pl-1.5 pr-0.5 hidden sm:inline whitespace-nowrap">
                {t.display_size || 'Ukuran Tampilan'}:
              </span>
              <button
                type="button"
                onClick={handleZoomOut}
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-white shadow-2xs hover:bg-slate-50 text-slate-700 flex items-center justify-center transition-all active:scale-95 disabled:opacity-40 shrink-0"
                title={`${t.zoom_out || 'Perkecil'} (-)`}
                disabled={zoomPercent <= 35}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              
              {/* Presets Ukuran */}
              <div className="flex items-center gap-0.5">
                {[50, 75, 100, 125, 150].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleZoomChange(preset)}
                    className={`px-1.5 sm:px-2 py-1 text-[9px] sm:text-[10px] font-black rounded-md transition-all whitespace-nowrap ${
                      !isAutoFit && Math.abs(zoomPercent - preset) < 5
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'bg-white text-slate-600 hover:text-slate-900 shadow-2xs'
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleZoomIn}
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-white shadow-2xs hover:bg-slate-50 text-slate-700 flex items-center justify-center transition-all active:scale-95 disabled:opacity-40 shrink-0"
                title={`${t.zoom_in || 'Perbesar'} (+)`}
                disabled={zoomPercent >= 240}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleResetAutoFit}
                className={`px-2 sm:px-2.5 py-1 text-[9px] sm:text-[10px] font-black rounded-lg transition-all flex items-center gap-1 shrink-0 ${
                  isAutoFit 
                    ? 'bg-blue-600 text-white shadow-2xs' 
                    : 'bg-white text-slate-600 hover:text-slate-900 shadow-2xs'
                }`}
                title="Sesuaikan Pas dengan Layar"
              >
                <Maximize2 className="w-3 h-3" />
                <span className="whitespace-nowrap">{t.fit_screen || 'Pas Layar'}</span>
              </button>
            </div>
          </div>
          
          {printError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-[11px] text-red-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{printError}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPrintError(null);
                  onConfirm('print');
                }}
                className="px-3 py-1.5 bg-white border border-red-200 hover:bg-red-100 text-red-700 font-bold rounded-lg text-[10px] whitespace-nowrap shrink-0"
              >
                Cetak via Dialog Browser
              </button>
            </div>
          )}

          <div className="grid grid-cols-3 sm:flex sm:flex-row gap-2 sm:gap-3">
            <button 
              onClick={onClose}
              disabled={isExporting}
              className="px-4 py-3 font-bold text-slate-600 hover:bg-slate-50 rounded-xl transition-colors text-xs sm:text-sm border border-transparent disabled:opacity-50"
            >
              {t.cancel}
            </button>
            <button 
              onClick={handleDownloadJPG}
              disabled={isExporting}
              className="bg-emerald-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 text-xs sm:text-sm disabled:opacity-50"
            >
              {isGeneratingJPG ? (
                <>
                  <Loader2 className="animate-spin w-4 h-4 mr-1" /> {t.loading || 'Mengekspor...'}
                </>
              ) : (
                <>
                  <ImageIcon className="w-4 h-4" /> JPG
                </>
              )}
            </button>
            <button 
              onClick={handleDownloadPDF}
              disabled={isExporting}
              className="bg-slate-800 text-white px-4 py-3 rounded-xl font-bold hover:bg-black transition-all flex items-center justify-center gap-2 text-xs sm:text-sm disabled:opacity-50"
            >
              {isGeneratingPDF ? (
                <>
                  <Loader2 className="animate-spin w-4 h-4 mr-1" /> {t.loading || 'Mengekspor...'}
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4" /> PDF
                </>
              )}
            </button>
            <button 
              onClick={handlePrintAction}
              disabled={isExporting}
              className="col-span-3 sm:col-auto bg-blue-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 flex items-center justify-center gap-2 text-xs sm:text-sm active:scale-95 disabled:opacity-50"
            >
              {isDirectPrinting ? (
                <>
                  <Loader2 className="animate-spin w-4 h-4" /> Mencetak...
                </>
              ) : (
                <>
                  <Printer className="w-4 h-4" /> {t.print}
                </>
              )}
            </button>
          </div>
        </footer>
      </div>

      {/* Hidden container specifically for high-quality PDF generation */}
      <div 
        style={{ 
          position: 'absolute', 
          left: '100vw', 
          top: '0px', 
          zIndex: -1000,
          pointerEvents: 'none',
          backgroundColor: '#ffffff',
        }}
      >
        <div ref={pdfAreaRef}>
          <PrintInvoice 
            transaction={transaction} 
            settings={settings} 
            paperSize={paperSize} 
            invoiceType={effectiveInvoiceType} 
            customWidth={customWidth}
            customHeight={customHeight}
            t={t} 
          />
        </div>
      </div>
    </div>
  );
};

export default InvoicePreviewModal;
