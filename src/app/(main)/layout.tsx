import "@/resources/catalogo.css";
import { ServiceWorker } from "@/components/ServiceWorker";

export default function MainLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body><ServiceWorker />{children}</body></html>;
}
