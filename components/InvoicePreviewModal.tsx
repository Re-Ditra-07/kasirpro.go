
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Transaction, StoreSettings, PaperSize, InvoiceType } from '../types';
import PrintInvoice from './PrintInvoice';
import { toCanvas } from 'html-to-image';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { Loader2, FileText, Printer, Globe, Minus, Plus, Maximize2, Image as ImageIcon, AlertCircle } from 'lucide-react';
import { formatPrinterError, getActivePrinterLabel, printTransactionDirect } from '../utils/printer';
import { resolvePaperDimensions } from '../utils/paper';
import { cleanCustomerName } from '../utils/deposit';

interface InvoicePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (mode?: 'print' | 'pdf' | 'jpg' | 'direct') => void;
  transaction: Transaction;
  settings: StoreSettings;
  setSettings: React.Dispatch<React.SetStateAction<StoreSettings>>;
  paperSize: PaperSize;
  invoiceType: InvoiceType;
  onInvoiceTypeChange: (type: InvoiceType) => void;
  t: any;
}

const PAPER_LABELS: Record<PaperSize, string> = {
  A4: 'A4 (210×297mm)',
  A5: 'A5 (148×210mm)',
  Thermal: '80mm',
  Thermal50: '50mm',
  Custom: 'Custom',
};

const InvoicePreviewModal: React.FC<InvoicePreviewModalProps> = ({ 
  isOpen, onClose, onConfirm, transaction, settings, setSettings, paperSize, 
  invoiceType, onInvoiceTypeChange, t
}) => {
  const effectiveInvoiceType = settings.enableDelivery === false ? 'main' : invoiceType;
  const customWidth = settings.savedCustomSize?.width || 100;
  const customHeight = settings.savedCustomSize?.height || 150;
  const hasSavedZoom = typeof settings.previewZoom === 'number' && settings.previewZoom >= 1 && settings.previewZoom <= 150;
  const initialZoom = hasSavedZoom ? Math.round(settings.previewZoom!) : 100;
  const [scale, setScale] = useState(initialZoom / 100);
  const [zoomPercent, setZoomPercent] = useState<number>(initialZoom);
  const [isAutoFit, setIsAutoFit] = useState<boolean>(!hasSavedZoom);
  const [autoScale, setAutoScale] = useState<number>(1);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [isGeneratingJPG, setIsGeneratingJPG] = useState(false);
  const [isDirectPrinting, setIsDirectPrinting] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);
  const isExporting = isGeneratingPDF || isGeneratingJPG || isDirectPrinting;
  
  const containerRef = useRef<HTMLDivElement>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);
  const pdfAreaRef = useRef<HTMLDivElement>(null);

  const captureSingleElementCanvas = async (element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || element.offsetWidth || element.scrollWidth));
    const height = Math.max(1, Math.round(rect.height || element.offsetHeight || element.scrollHeight));

    try {
      const nativeCanvas = await toCanvas(element, {
        pixelRatio: 3,
        backgroundColor: '#ffffff',
        width,
        height,
        skipFonts: true,
        style: {
          margin: '0',
          transform: 'none',
        },
      });
      if (nativeCanvas && nativeCanvas.width > 0 && nativeCanvas.height > 0) {
        return nativeCanvas;
      }
    } catch (err) {
      console.warn('toCanvas fallback ke html2canvas:', err);
    }

    return await html2canvas(element, {
      scale: 3,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      x: 0,
      y: 0,
      scrollX: 0,
      scrollY: 0,
      width,
      height,
      windowWidth: width,
      windowHeight: height,
      imageTimeout: 0,
      logging: false,
      onclone: (clonedDoc) => {
        const fontMetricsFix = clonedDoc.createElement('style');
        fontMetricsFix.textContent = `
          img {
            display: inline !important;
          }
          .invoice-paper img {
            display: block !important;
          }
        `;
        clonedDoc.head.appendChild(fontMetricsFix);

        clonedDoc.documentElement.style.zoom = '1';
        clonedDoc.documentElement.scrollTop = 0;
        clonedDoc.documentElement.scrollLeft = 0;
        clonedDoc.body.style.zoom = '1';
        clonedDoc.body.style.margin = '0';
        clonedDoc.body.style.padding = '0';
        clonedDoc.body.scrollTop = 0;
        clonedDoc.body.scrollLeft = 0;

        const clonedRoot = clonedDoc.getElementById('root');
        if (clonedRoot) {
          clonedRoot.style.display = 'none';
        }
        const host = clonedDoc.getElementById('invoice-pdf-capture-host');
        if (host) {
          host.style.position = 'fixed';
          host.style.left = '0px';
          host.style.top = '0px';
          host.style.margin = '0';
          host.style.padding = '0';
          host.style.zIndex = '99999';
          (host.style as any).zoom = '1';
        }
      },
    });
  };

  const captureInvoicePageCanvases = async (): Promise<HTMLCanvasElement[]> => {
    if (!pdfAreaRef.current) return [];
    if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
      try {
        await (document as any).fonts.ready;
      } catch {
        // ignore font loading errors
      }
    }
    const pageEls = Array.from(
      pdfAreaRef.current.querySelectorAll('.invoice-paper')
    ) as HTMLElement[];
    const targets = pageEls.length > 0 ? pageEls : [pdfAreaRef.current];
    const canvases: HTMLCanvasElement[] = [];
    for (const el of targets) {
      const c = await captureSingleElementCanvas(el);
      if (c && c.width > 0 && c.height > 0) {
        canvases.push(c);
      }
    }
    return canvases;
  };

  const getInvoiceFilenameBase = () => {
    const formattedDate = new Date(transaction.date)
      .toISOString()
      .slice(0, 10)
      .replace(/-/g, '');
    const cleaned = cleanCustomerName(transaction.customerName);
    const safeName = cleaned
      ? cleaned.replace(/[^a-zA-Z0-9]/g, '_')
      : 'Pelanggan';
    return `Nota_${safeName}_${formattedDate}_${transaction.id.substring(0, 6)}`;
  };

  const handleDownloadPDF = async () => {
    if (!pdfAreaRef.current) return;
    setIsGeneratingPDF(true);
    try {
      const canvases = await captureInvoicePageCanvases();
      if (canvases.length === 0) return;

      const dims = resolvePaperDimensions(
        paperSize,
        settings.paperOrientation || 'portrait',
        customWidth,
        customHeight,
        Boolean(settings.paperFullPage)
      );
      const widthMm = dims.widthMm;
      const defaultHeightMm = dims.heightMm;
      const isDynamicHeight = dims.isDynamicHeight;

      let pdf: jsPDF | null = null;

      canvases.forEach((canvas, idx) => {
        const isLast = idx === canvases.length - 1;
        const imgData = canvas.toDataURL('image/png');
        const imgHeightMm = (canvas.height * widthMm) / canvas.width;
        const pageHeightMm = !isLast
          ? Math.max(defaultHeightMm, imgHeightMm)
          : isDynamicHeight || imgHeightMm > defaultHeightMm
          ? imgHeightMm
          : defaultHeightMm;
        const orientation = widthMm > pageHeightMm ? 'l' : 'p';

        if (!pdf) {
          pdf = new jsPDF({
            orientation,
            unit: 'mm',
            format: [widthMm, pageHeightMm],
          });
        } else {
          pdf.addPage([widthMm, pageHeightMm], orientation);
        }

        pdf.addImage(imgData, 'PNG', 0, 0, widthMm, imgHeightMm);
      });

      if (pdf) {
        const filename = `${getInvoiceFilenameBase()}.pdf`;
        (pdf as jsPDF).save(filename);
        onConfirm('pdf');
      }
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
      const canvases = await captureInvoicePageCanvases();
      if (canvases.length === 0) return;

      let outputCanvas: HTMLCanvasElement;
      if (canvases.length === 1) {
        outputCanvas = canvases[0];
      } else {
        const gapPx = 28;
        const maxWidth = Math.max(...canvases.map((c) => c.width));
        const totalHeight =
          canvases.reduce((sum, c) => sum + c.height, 0) +
          gapPx * (canvases.length - 1);
        outputCanvas = document.createElement('canvas');
        outputCanvas.width = maxWidth;
        outputCanvas.height = totalHeight;
        const ctx = outputCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(0, 0, maxWidth, totalHeight);
          let y = 0;
          canvases.forEach((c) => {
            const offsetX = Math.max(0, Math.round((maxWidth - c.width) / 2));
            ctx.drawImage(c, offsetX, y);
            y += c.height + gapPx;
          });
        } else {
          outputCanvas = canvases[0];
        }
      }

      const jpgData = outputCanvas.toDataURL('image/jpeg', 0.95);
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
          const canvases = await captureInvoicePageCanvases();
          return canvases.map((c) => c.toDataURL('image/png'));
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
        const dims = resolvePaperDimensions(
          paperSize,
          settings.paperOrientation || 'portrait',
          customWidth,
          customHeight,
          Boolean(settings.paperFullPage)
        );
        const paperWidthPx = dims.widthMm * 3.78;

        const calculated = containerWidth < paperWidthPx 
          ? Math.max(0.01, Math.min(1, containerWidth / paperWidthPx)) 
          : 1;
        setAutoScale(calculated);
        if (isAutoFit) {
          const pct = Math.max(1, Math.min(150, Math.round(calculated * 100)));
          setScale(pct / 100);
          setZoomPercent(pct);
        }
      }
    };

    if (isOpen) {
      setPrintError(null);
      if (typeof settings.previewZoom === 'number' && settings.previewZoom >= 1 && settings.previewZoom <= 150) {
        const savedPct = Math.round(settings.previewZoom);
        setIsAutoFit(false);
        setZoomPercent(savedPct);
        setScale(savedPct / 100);
      } else {
        setIsAutoFit(true);
      }
      handleResize();
      const timer = setTimeout(handleResize, 120);
      window.addEventListener('resize', handleResize);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('resize', handleResize);
      };
    }
  }, [isOpen, paperSize, settings.paperOrientation, settings.paperFullPage, customWidth, customHeight, isAutoFit, settings.previewZoom]);

  const handleZoomChange = (newZoom: number) => {
    const clamped = Math.max(1, Math.min(150, Math.round(newZoom)));
    setIsAutoFit(false);
    setZoomPercent(clamped);
    setScale(clamped / 100);
    setSettings(prev => ({ ...prev, previewZoom: clamped }));
  };

  const handleZoomIn = () => {
    const step = zoomPercent < 10 ? 1 : 5;
    handleZoomChange(zoomPercent + step);
  };

  const handleZoomOut = () => {
    const step = zoomPercent <= 10 ? 1 : 5;
    handleZoomChange(zoomPercent - step);
  };

  const handleResetAutoFit = () => {
    const pct = Math.max(1, Math.min(150, Math.round(autoScale * 100)));
    setIsAutoFit(true);
    setScale(pct / 100);
    setZoomPercent(pct);
    setSettings(prev => ({ ...prev, previewZoom: undefined }));
  };

  if (!isOpen) return null;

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
              <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                {(() => {
                  const dims = resolvePaperDimensions(
                    paperSize,
                    settings.paperOrientation || 'portrait',
                    customWidth,
                    customHeight,
                    Boolean(settings.paperFullPage)
                  );
                  const isPortraitStandard =
                    (paperSize === 'A4' || paperSize === 'A5') &&
                    (settings.paperOrientation || 'portrait') === 'portrait';
                  const oriLabel =
                    paperSize === 'Thermal' || paperSize === 'Thermal50'
                      ? ''
                      : (settings.paperOrientation || 'portrait') === 'landscape'
                      ? ' • Landscape'
                      : isPortraitStandard
                      ? ` • Portrait (${settings.paperFullPage ? 'Full' : 'Ikuti Isi'})`
                      : ' • Portrait';
                  return paperSize === 'Custom'
                    ? `${dims.widthMm}×${dims.heightMm}mm${oriLabel}`
                    : `${PAPER_LABELS[paperSize]}${oriLabel}`;
                })()}
              </span>
            </div>

            {/* Kontrol Ukuran Tampilan Nota (1% - 150% dengan - dan +) */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-1 max-w-full">
              <span className="text-[9px] sm:text-[10px] font-black uppercase text-slate-500 pl-1.5 pr-0.5 hidden sm:inline whitespace-nowrap">
                {t.display_size || 'Ukuran Tampilan'}:
              </span>
              <button
                type="button"
                onClick={handleZoomOut}
                className="w-7 h-7 rounded-lg bg-white shadow-2xs hover:bg-slate-50 text-slate-700 flex items-center justify-center transition-all active:scale-95 disabled:opacity-40 shrink-0"
                title={`${t.zoom_out || 'Perkecil'} (-)`}
                disabled={zoomPercent <= 1}
                aria-label="Perkecil tampilan nota"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-center bg-white rounded-lg border border-slate-200 px-1.5 py-0.5 shadow-2xs">
                <input
                  type="number"
                  min={1}
                  max={150}
                  value={zoomPercent}
                  onChange={(e) => {
                    const raw = parseInt(e.target.value, 10);
                    if (!Number.isNaN(raw)) handleZoomChange(raw);
                  }}
                  aria-label="Persentase tampilan nota"
                  className="w-10 text-center text-[10px] sm:text-xs font-black text-slate-800 bg-transparent outline-none"
                />
                <span className="text-[10px] font-black text-slate-400 select-none">%</span>
              </div>

              <button
                type="button"
                onClick={handleZoomIn}
                className="w-7 h-7 rounded-lg bg-white shadow-2xs hover:bg-slate-50 text-slate-700 flex items-center justify-center transition-all active:scale-95 disabled:opacity-40 shrink-0"
                title={`${t.zoom_in || 'Perbesar'} (+)`}
                disabled={zoomPercent >= 150}
                aria-label="Perbesar tampilan nota"
              >
                <Plus className="w-3.5 h-3.5" />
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

      {/* Hidden container in document.body portal (zoom-isolated) for pixel-exact PDF/JPG/Direct Print capture */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            id="invoice-pdf-capture-host"
            className="no-print"
            style={{
              position: 'fixed',
              left: '-10000px',
              top: '0px',
              width: 'max-content',
              zIndex: -1,
              pointerEvents: 'none',
              backgroundColor: '#ffffff',
            }}
          >
            <div id="invoice-pdf-capture-target" ref={pdfAreaRef}>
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
          </div>,
          document.body
        )}
    </div>
  );
};

export default InvoicePreviewModal;
