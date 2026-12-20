import { BookOpen, Wand2 } from "lucide-react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Header } from "@/components/Header";
import { RagChat } from "@/components/rag/RagChat";
import { Studio } from "@/components/studio/Studio";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">
        Pular para o conteúdo
      </a>
      <Header />
      <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Tabs defaultValue="studio">
          <TabsList aria-label="Seções">
            <TabsTrigger value="studio">
              <Wand2 aria-hidden /> Estúdio multimodal
            </TabsTrigger>
            <TabsTrigger value="rag">
              <BookOpen aria-hidden /> Base de conhecimento
            </TabsTrigger>
          </TabsList>
          {/* forceMount mantém o estado de cada aba ao alternar */}
          <TabsContent value="studio" forceMount className="data-[state=inactive]:hidden">
            <ErrorBoundary label="Estúdio multimodal">
              <Studio />
            </ErrorBoundary>
          </TabsContent>
          <TabsContent value="rag" forceMount className="data-[state=inactive]:hidden">
            <ErrorBoundary label="Base de conhecimento">
              <RagChat />
            </ErrorBoundary>
          </TabsContent>
        </Tabs>
      </main>
      <footer className="border-t py-4 text-center text-xs text-muted-foreground">
        Multimodal AI Studio · UniFECAF · IA Generativa Avançada · modelos públicos do Hugging Face
      </footer>
    </div>
  );
}
