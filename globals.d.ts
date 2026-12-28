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

interface DesktopDatabasePayload {
  app?: string;
  version?: string;
  timestamp?: string;
  products: any[];
  transactions: any[];
  settings?: any;
  activityLogs?: any[];
}

interface DesktopDatabaseStatus {
  ok: boolean;
  exists?: boolean;
  canceled?: boolean;
  action?: 'loaded' | 'created' | 'saved';
  mode: 'app_dir' | 'custom';
  filePath: string;
  folderPath: string;
  exeDir: string;
  isFallbackUserData?: boolean;
  data?: DesktopDatabasePayload;
  error?: string;
}

interface DesktopDatabaseBridge {
  isDesktop: boolean;
  getStatus(): Promise<DesktopDatabaseStatus>;
  read(): Promise<DesktopDatabaseStatus>;
  write(payload: DesktopDatabasePayload): Promise<DesktopDatabaseStatus>;
  chooseFolder(currentPayload: DesktopDatabasePayload): Promise<DesktopDatabaseStatus>;
  chooseFile(): Promise<DesktopDatabaseStatus>;
  useAppDir(currentPayload: DesktopDatabasePayload): Promise<DesktopDatabaseStatus>;
  openFolder(): Promise<{ ok: boolean; error?: string }>;
}

interface Window {
  desktopPrinter?: DesktopPrinterBridge;
  desktopDatabase?: DesktopDatabaseBridge;
}
