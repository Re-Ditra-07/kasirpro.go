import { PaperOrientation, PaperSize } from '../types';

export interface PaperDimensions {
  widthMm: number;
  heightMm: number;
  minCssHeight: string;
  isDynamicHeight: boolean;
  orientation: PaperOrientation;
}

export function resolvePaperDimensions(
  paperSize: PaperSize = 'A4',
  orientation: PaperOrientation = 'portrait',
  customWidth?: number,
  customHeight?: number,
  paperFullPage: boolean = false
): PaperDimensions {
  const isLandscape = orientation === 'landscape';

  switch (paperSize) {
    case 'A4':
      if (isLandscape) {
        return {
          widthMm: 297,
          heightMm: 210,
          minCssHeight: '210mm',
          isDynamicHeight: false,
          orientation: 'landscape',
        };
      }
      return {
        widthMm: 210,
        heightMm: 297,
        minCssHeight: paperFullPage ? '297mm' : 'auto',
        isDynamicHeight: !paperFullPage,
        orientation: 'portrait',
      };

    case 'A5':
      if (isLandscape) {
        return {
          widthMm: 210,
          heightMm: 148,
          minCssHeight: '148mm',
          isDynamicHeight: false,
          orientation: 'landscape',
        };
      }
      return {
        widthMm: 148,
        heightMm: 210,
        minCssHeight: paperFullPage ? '210mm' : 'auto',
        isDynamicHeight: !paperFullPage,
        orientation: 'portrait',
      };

    case 'Thermal':
      return {
        widthMm: 80,
        heightMm: 297,
        minCssHeight: 'auto',
        isDynamicHeight: true,
        orientation: 'portrait',
      };

    case 'Thermal50':
      return {
        widthMm: 50,
        heightMm: 297,
        minCssHeight: 'auto',
        isDynamicHeight: true,
        orientation: 'portrait',
      };

    case 'Custom': {
      const baseW = customWidth || 100;
      const baseH = customHeight || 150;
      const widthMm = isLandscape ? baseH : baseW;
      const heightMm = isLandscape ? baseW : baseH;
      return {
        widthMm,
        heightMm,
        minCssHeight: `${heightMm}mm`,
        isDynamicHeight: false,
        orientation: isLandscape ? 'landscape' : 'portrait',
      };
    }

    default:
      return {
        widthMm: 210,
        heightMm: 297,
        minCssHeight: paperFullPage ? '297mm' : 'auto',
        isDynamicHeight: !paperFullPage,
        orientation: 'portrait',
      };
  }
}
