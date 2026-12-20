interface ImportMetaEnv {
  /**
   * "true" only for the public release build. Any other value keeps every page
   * on noindex while the repo is private (Requirement 11.4).
   */
  readonly PUBLIC_INDEXING?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
