/// <reference types="vite/client" />

// Importações de fontes como URL (Vite trata o `.woff` como asset estático).
declare module "*.woff?url" {
  const src: string;
  export default src;
}
