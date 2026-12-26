declare module "*.png" {
  const value: string;
  export default value;
}

declare module "qz-tray" {
  interface QzWebsocket {
    isActive(): boolean;
    connect(options?: { retries?: number; delay?: number; usingSecure?: boolean }): Promise<void>;
    disconnect(): Promise<void>;
  }
  interface QzPrinters {
    find(query?: string): Promise<string | string[]>;
    getDefault(): Promise<string>;
  }
  interface QzConfigs {
    create(printer: string | { name?: string }, options?: Record<string, any>): any;
  }
  interface QzApi {
    websocket: QzWebsocket;
    printers: QzPrinters;
    configs: QzConfigs;
    print(config: any, data: any[]): Promise<void>;
    security: {
      setCertificatePromise(fn: (resolve: (cert: string) => void, reject: (err: any) => void) => void): void;
      setSignaturePromise(fn: (toSign: string) => (resolve: (sig: string) => void, reject: (err: any) => void) => void): void;
    };
  }
  const qz: QzApi;
  export default qz;
}

interface DesktopPrinterInfo {
  name: string;
  displayName: string;
  isDefault: boolean;
  status: number;
}

interface DesktopPrinterBridge {
  isDesktop: boolean;
  getPrinters(): Promise<DesktopPrinterInfo[]>;
  printHtml(options: {
    html: string;
    deviceName?: string;
    silent?: boolean;
    widthMm?: number;
    heightMm?: number;
  }): Promise<{ ok: boolean; error?: string }>;
}

interface Window {
  desktopPrinter?: DesktopPrinterBridge;
}
