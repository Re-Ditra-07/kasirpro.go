
import React, { useState, useEffect, useRef } from 'react';
import { Transaction, StoreSettings, PaperSize, InvoiceType } from '../types';
import PrintInvoice from './PrintInvoice';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { Save, Search, Loader2, FileText, Printer } from 'lucide-react';

interface InvoicePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (mode?: 'print' | 'pdf') => void;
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
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);
  const pdfAreaRef = useRef<HTMLDivElement>(null);

  const handleDownloadPDF = async () => {
    if (!pdfAreaRef.current) return;
    setIsGeneratingPDF(true);
    try {
      const element = pdfAreaRef.current;
      
      const canvas = await html2canvas(element, {
        scale: 4, // lebih tajam
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#ffffff",
        scrollX: 0,
        scrollY: 0,
        windowWidth: element.scrollWidth,
        windowHeight: element.scrollHeight,
        imageTimeout: 0,
        logging: false,
      });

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
      
      const formattedDate = new Date(transaction.date)
        .toISOString()
        .slice(0, 10)
        .replace(/-/g, '');
      const filename = `Nota_${transaction.customerName ? transaction.customerName.replace(/[^a-zA-Z0-9]/g, '_') : 'Pelanggan'}_${formattedDate}_${transaction.id.substring(0, 6)}.pdf`;
      
      pdf.save(filename);
      onConfirm('pdf');
    } catch (error) {
      console.error('Gagal membuat PDF:', error);
      alert('Gagal membuat PDF. Silakan coba lagi.');
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        const containerWidth = containerRef.current.offsetWidth - 32; // padding offset
        
        // Konversi mm ke pixel (asumsi standar 96 DPI: 1mm = 3.78px)
        let paperWidthPx = 0;
        switch(paperSize) {
          case 'A4': paperWidthPx = 210 * 3.78; break;
          case 'A5': paperWidthPx = 148 * 3.78; break;
          case 'Thermal': paperWidthPx = 80 * 3.78; break;
          case 'Thermal50': paperWidthPx = 50 * 3.78; break;
          case 'Custom': paperWidthPx = customWidth * 3.78; break;
        }

        if (containerWidth < paperWidthPx) {
          setScale(containerWidth / paperWidthPx);
        } else {
          setScale(1);
        }
      }
    };

    if (isOpen) {
      handleResize();
      window.addEventListener('resize', handleResize);
    }
    return () => window.removeEventListener('resize', handleResize);
  }, [isOpen, paperSize, customWidth]);

  if (!isOpen) return null;

  const saveCustomSize = () => {
    setSettings(prev => ({
      ...prev,
      savedCustomSize: { width: customWidth, height: customHeight }
    }));
    alert(t.size_saved);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-100 w-full max-w-6xl max-h-[98vh] sm:max-h-[95vh] rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
        
        {/* Header Responsif */}
        <header className="px-4 py-3 sm:px-6 sm:py-4 bg-white border-b border-slate-200 flex flex-col sm:flex-row justify-between items-center gap-3">
          <div className="text-center sm:text-left">
            <h3 className="text-base sm:text-lg font-bold text-slate-800 leading-tight">{t.preview_note}</h3>
            <p className="hidden sm:block text-[10px] text-slate-500">{t.preview_desc}</p>
          </div>
          
          {settings.enableDelivery !== false && (
            <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-0.5 sm:gap-1 overflow-x-auto max-w-full">
              {[
                { id: 'main', label: t.main_invoice },
                { id: 'delivery', label: t.delivery_note }
              ].map((type) => (
                <button 
                  key={type.id}
                  onClick={() => onInvoiceTypeChange(type.id as InvoiceType)}
                  className={`px-3 py-1.5 text-[10px] font-black rounded-lg transition-all whitespace-nowrap ${invoiceType === type.id ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-0.5 sm:gap-1 overflow-x-auto max-w-full">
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
                className={`px-2 py-1 sm:px-3 sm:py-1.5 text-[9px] sm:text-[10px] font-black rounded-lg transition-all whitespace-nowrap ${paperSize === s.id ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button onClick={onClose} className="absolute top-3 right-4 sm:static w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400">✕</button>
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

          {/* Preview Area dengan Logic Auto-Scale */}
          <div ref={containerRef} className="flex-1 overflow-auto p-2 sm:p-6 md:p-12 flex justify-center bg-slate-300/30">
            <div 
              className="origin-top transition-transform duration-300 ease-out shadow-2xl"
              style={{ 
                transform: `scale(${scale})`,
                width: 'fit-content',
                height: 'fit-content'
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
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status:</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-black ${transaction.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                {transaction.status === 'Completed' ? t.settle : t.pending}
              </span>
            </div>
            {scale < 1 && (
              <span className="text-[9px] font-bold text-blue-500 bg-blue-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Search className="w-3 h-3" /> Auto-scaled to {Math.round(scale * 100)}%
              </span>
            )}
          </div>
          
          <div className="flex grid grid-cols-2 sm:flex sm:flex-row gap-2 sm:gap-3">
            <button 
              onClick={onClose}
              disabled={isGeneratingPDF}
              className="px-4 py-3 font-bold text-slate-600 hover:bg-slate-50 rounded-xl transition-colors text-xs sm:text-sm border border-transparent disabled:opacity-50"
            >
              {t.cancel}
            </button>
            <button 
              onClick={handleDownloadPDF}
              disabled={isGeneratingPDF}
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
              onClick={() => {
                if (paperSize === 'Custom') {
                  setSettings(prev => ({
                    ...prev,
                    savedCustomSize: { width: customWidth, height: customHeight }
                  }));
                }
                onConfirm('print');
              }}
              disabled={isGeneratingPDF}
              className="col-span-2 sm:col-auto bg-blue-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 flex items-center justify-center gap-2 text-xs sm:text-sm active:scale-95 disabled:opacity-50"
            >
              <Printer className="w-4 h-4" /> {t.print}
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
