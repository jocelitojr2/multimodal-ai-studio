import { ImagePlus, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp"];
const MAX_BYTES = 10 * 1024 * 1024;

interface Props {
  preview: string | null;
  onSelect: (file: File) => void;
  onClear: () => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

export function ImageUpload({ preview, onSelect, onClear, onError, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = useCallback(
    (file?: File | null) => {
      if (!file) return;
      if (!ACCEPTED.includes(file.type)) return onError("Formato não suportado. Use JPG, PNG, WebP, GIF ou BMP.");
      if (file.size > MAX_BYTES) return onError("Imagem maior que 10 MB.");
      onSelect(file);
    },
    [onSelect, onError],
  );

  if (preview) {
    return (
      <div className="relative overflow-hidden rounded-lg border bg-background/40">
        <img src={preview} alt="Imagem enviada para gerar a legenda" className="mx-auto max-h-80 w-full object-contain" />
        <Button
          type="button"
          size="icon"
          variant="secondary"
          className="absolute top-2 right-2"
          onClick={onClear}
          disabled={disabled}
          aria-label="Remover imagem"
        >
          <X />
        </Button>
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFile(e.dataTransfer.files?.[0]);
      }}
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed px-6 py-12 text-center transition-colors",
        dragging ? "border-primary bg-primary/5" : "border-input",
      )}
    >
      <ImagePlus className="size-10 text-muted-foreground" aria-hidden />
      <div>
        <p className="font-medium">Arraste uma imagem aqui</p>
        <p className="text-sm text-muted-foreground">JPG, PNG, WebP, GIF ou BMP, até 10 MB</p>
      </div>
      <Button type="button" variant="outline" onClick={() => inputRef.current?.click()} disabled={disabled}>
        Escolher arquivo
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(",")}
        className="sr-only"
        aria-label="Escolher imagem"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
