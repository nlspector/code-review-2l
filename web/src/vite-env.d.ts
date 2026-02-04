/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_REVIEW_PATH: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
