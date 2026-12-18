declare module "foliate-js/epub.js" {
  export class EPUB {
    constructor(loader: {
      loadText: (key: string) => Promise<string | undefined>;
      loadBlob: (key: string) => Promise<Blob | null>;
      getSize: (key: string) => number;
    });
    init(): Promise<EPUB>;
    metadata: { title: unknown; author: unknown; description?: string };
    sections: { id: string }[];
    toc?: { label: string; href: string; subitems?: EPUB["toc"] }[];
    getCover(): Promise<Blob | null>;
    destroy(): void;
  }
}
declare module "foliate-js/view.js";
declare module "foliate-js/overlayer.js" {
  export class Overlayer {
    static highlight: unknown;
  }
}
